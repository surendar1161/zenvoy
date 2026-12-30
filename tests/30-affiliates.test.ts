/**
 * Affiliate program rules (lib/affiliates.ts): commission maths, window, hold, totals,
 * application validation, Chargebee event parsing, owner check, and commission recording
 * against an in-memory fake database. No live Supabase needed.
 */

import { describe, it, expect, beforeEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  commissionFor, windowEnd, isWithinWindow, payableAt, minPayoutFor, netOfTax, summarizeCommissions,
  formatMinor, validateApplication, parseMoneyEvent, capRefundCommission, recordAffiliateCommission,
  isOwnerEmail, type ParsedMoneyEvent,
} from "../lib/affiliates";

const DAY = 86_400_000;

describe("commission maths", () => {
  it("takes 25% and rounds to whole minor units", () => {
    expect(commissionFor(1200)).toBe(300);
    expect(commissionFor(999)).toBe(250); // 249.75
    expect(commissionFor(-1200)).toBe(-300);
    expect(commissionFor(0)).toBe(0);
  });

  it("removes the tax share proportionally", () => {
    expect(netOfTax(1180, 1180, 180)).toBe(1000);
    expect(netOfTax(590, 1180, 180)).toBe(500); // half paid, half the tax
    expect(netOfTax(1000)).toBe(1000);
    expect(netOfTax(1000, 0, 100)).toBe(1000);
  });

  it("caps a refund so a customer's commission never goes below zero", () => {
    expect(capRefundCommission(-300, 300)).toBe(-300);
    expect(capRefundCommission(-300, 100)).toBe(-100);
    expect(capRefundCommission(-300, 0)).toBe(-0);
    expect(capRefundCommission(250, 0)).toBe(250);
  });
});

describe("window and hold", () => {
  const first = new Date("2026-01-31T10:00:00Z");

  it("ends 12 calendar months after the first payment", () => {
    expect(windowEnd(new Date("2026-03-15T00:00:00Z")).toISOString()).toBe("2027-03-15T00:00:00.000Z");
  });

  it("counts payments inside the window only", () => {
    expect(isWithinWindow(first, first)).toBe(true);
    expect(isWithinWindow(first, new Date("2026-12-31T00:00:00Z"))).toBe(true);
    expect(isWithinWindow(first, windowEnd(first))).toBe(false);
    expect(isWithinWindow(first, new Date("2026-01-01T00:00:00Z"))).toBe(false);
  });

  it("holds commission for 30 days", () => {
    expect(payableAt(first).getTime() - first.getTime()).toBe(30 * DAY);
  });
});

describe("totals", () => {
  const now = new Date("2026-06-01T00:00:00Z");
  const row = (currency: string, minor: number, payableIso: string, payout: string | null = null) =>
    ({ currency, commission_minor: minor, payable_at: payableIso, payout_id: payout });

  it("splits on hold, payable and paid per currency, never mixing currencies", () => {
    const t = summarizeCommissions([
      row("USD", 3000, "2026-05-01T00:00:00Z"),
      row("USD", 3000, "2026-05-20T00:00:00Z"),
      row("USD", 1000, "2026-06-20T00:00:00Z"),
      row("USD", -500, "2026-05-25T00:00:00Z"),
      row("USD", 2000, "2026-04-01T00:00:00Z", "p1"),
      row("inr", 15000, "2026-05-01T00:00:00Z"),
    ], now);
    expect(t).toEqual([
      { currency: "INR", onHold: 0, payable: 15000, paid: 0, minPayout: 400000, canPayOut: false },
      { currency: "USD", onHold: 1000, payable: 5500, paid: 2000, minPayout: 5000, canPayOut: true },
    ]);
  });

  it("uses USD 50 / INR 4,000 minimums and formats amounts", () => {
    expect(minPayoutFor("usd")).toBe(5000);
    expect(minPayoutFor("EUR")).toBe(5000);
    expect(formatMinor("USD", 123456)).toBe("USD 1,234.56");
    expect(formatMinor("INR", -500)).toBe("INR -5.00");
  });
});

describe("application validation", () => {
  const good = {
    full_name: "  Asha  Rao ", channel_type: "youtube", channel_url: "https://youtube.com/@asha",
    country: "India", payout_method: "paypal", payout_email: "Asha@Example.com", audience_size: "12k", pitch: "",
  };

  it("accepts and cleans a complete application", () => {
    const r = validateApplication(good);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.full_name).toBe("Asha Rao");
      expect(r.value.payout_email).toBe("asha@example.com");
      expect(r.value.pitch).toBeNull();
    }
  });

  it.each([
    [{ full_name: "" }, "name"],
    [{ channel_type: "tiktok-ish" }, "promote"],
    [{ channel_url: "not a url" }, "https://"],
    [{ channel_url: "javascript:alert(1)" }, "https://"],
    [{ country: "" }, "country"],
    [{ payout_method: "bank" }, "PayPal or Wise"],
    [{ payout_email: "nope" }, "email"],
  ])("rejects %o", (patch, word) => {
    const r = validateApplication({ ...good, ...patch });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain(word);
  });

  it("rejects non-objects", () => {
    expect(validateApplication(null).ok).toBe(false);
  });
});

describe("Chargebee event parsing", () => {
  const tx = { id: "txn_1", amount: 1180, currency_code: "usd", date: 1_780_000_000, customer_id: "cus_1" };

  it("reads a payment net of tax", () => {
    const e = parseMoneyEvent("payment_succeeded", { transaction: tx, invoice: { total: 1180, tax: 180 } });
    expect(e).toEqual({ kind: "payment", transactionId: "txn_1", customerId: "cus_1", currency: "USD", baseMinor: 1000, occurredAt: new Date(1_780_000_000_000) });
  });

  it("reads a refund as a negative base", () => {
    const e = parseMoneyEvent("payment_refunded", { transaction: { ...tx, id: "txn_r" }, credit_note: { total: 1180, tax: 180 } });
    expect(e?.kind).toBe("refund");
    expect(e?.baseMinor).toBe(-1000);
  });

  it("reads which payment a refund belongs to", () => {
    const read = (extra: object) => parseMoneyEvent("payment_refunded", { transaction: { ...tx, id: "txn_r", ...extra } })?.refundedTransactionId;
    expect(read({ refunded_txn_id: "txn_1" })).toBe("txn_1");
    expect(read({ reference_transaction_id: "txn_offline" })).toBe("txn_offline");
    expect(read({})).toBeNull();
  });

  it("uses the invoice tax share when a refund has no credit note", () => {
    const e = parseMoneyEvent("payment_refunded", { transaction: { ...tx, id: "txn_r2" }, invoice: { total: 1180, tax: 180 } });
    expect(e?.baseMinor).toBe(-1000);
  });

  it("ignores other events and incomplete transactions", () => {
    expect(parseMoneyEvent("subscription_renewed", { transaction: tx })).toBeNull();
    expect(parseMoneyEvent("payment_succeeded", {})).toBeNull();
    expect(parseMoneyEvent("payment_succeeded", { transaction: { ...tx, amount: 0 } })).toBeNull();
    expect(parseMoneyEvent("payment_succeeded", undefined)).toBeNull();
  });
});

describe("owner check", () => {
  it("matches ADMIN_EMAILS case-insensitively and fails closed", () => {
    expect(isOwnerEmail("Owner@x.com", "a@b.com, owner@x.com")).toBe(true);
    expect(isOwnerEmail("other@x.com", "owner@x.com")).toBe(false);
    expect(isOwnerEmail("owner@x.com", undefined)).toBe(false);
    expect(isOwnerEmail(null, "owner@x.com")).toBe(false);
  });
});

// ── recordAffiliateCommission against a tiny in-memory fake ──────────────────────────────
type Row = Record<string, unknown>;
let tables: Record<string, Row[]>;

function from(table: string) {
  const filters: [string, unknown][] = [];
  let insertRow: Row | null = null;
  const run = () => {
    if (insertRow) {
      if (table === "affiliate_commissions" && tables[table].some(r => r.source_id === insertRow!.source_id)) return { data: null, error: { code: "23505" } };
      tables[table].push(insertRow);
      return { data: [insertRow], error: null };
    }
    return { data: tables[table].filter(r => filters.every(([c, v]) => r[c] === v)), error: null };
  };
  const q = {
    select: () => q,
    eq: (c: string, v: unknown) => { filters.push([c, v]); return q; },
    insert: (r: Row) => { insertRow = r; return q; },
    maybeSingle: async () => { const r = run(); return { data: r.data?.[0] ?? null, error: r.error }; },
    then: (res: (v: unknown) => unknown) => Promise.resolve(run()).then(res),
  };
  return q;
}
const db = { from } as unknown as SupabaseClient;

const pay = (id: string, iso: string, base = 1000): ParsedMoneyEvent =>
  ({ kind: "payment", transactionId: id, customerId: "cus", currency: "USD", baseMinor: base, occurredAt: new Date(iso) });
const refund = (id: string, iso: string, base = -1000): ParsedMoneyEvent =>
  ({ kind: "refund", transactionId: id, customerId: "cus", currency: "USD", baseMinor: base, occurredAt: new Date(iso) });

describe("recordAffiliateCommission", () => {
  beforeEach(() => {
    tables = {
      referrals: [{ referrer_id: "aff", referred_id: "cust", converted_at: null }],
      affiliates: [{ user_id: "aff", status: "approved" }],
      affiliate_commissions: [],
    };
  });

  it("records 25% with a 30-day hold for an approved affiliate's customer", async () => {
    const r = await recordAffiliateCommission(db, pay("t1", "2026-02-01T00:00:00Z"), "cust");
    expect(r).toEqual({ recorded: true, commissionMinor: 250 });
    expect(tables.affiliate_commissions[0]).toMatchObject({ affiliate_user_id: "aff", source_id: "t1", payable_at: "2026-03-03T00:00:00.000Z" });
  });

  it("is idempotent on the transaction id", async () => {
    await recordAffiliateCommission(db, pay("t1", "2026-02-01T00:00:00Z"), "cust");
    expect(await recordAffiliateCommission(db, pay("t1", "2026-02-01T00:00:00Z"), "cust")).toEqual({ recorded: false, reason: "duplicate" });
    expect(tables.affiliate_commissions).toHaveLength(1);
  });

  it("pays nothing for pending or rejected affiliates, unreferred users, or unknown users", async () => {
    tables.affiliates[0].status = "pending";
    expect((await recordAffiliateCommission(db, pay("t1", "2026-02-01T00:00:00Z"), "cust")).recorded).toBe(false);
    expect(await recordAffiliateCommission(db, pay("t2", "2026-02-01T00:00:00Z"), "someone")).toEqual({ recorded: false, reason: "not_referred" });
    expect(await recordAffiliateCommission(db, pay("t3", "2026-02-01T00:00:00Z"), null)).toEqual({ recorded: false, reason: "no_user" });
    expect(await recordAffiliateCommission(db, null, "cust")).toEqual({ recorded: false, reason: "not_money_event" });
  });

  it("stops after 12 months from the first payment", async () => {
    await recordAffiliateCommission(db, pay("t1", "2026-02-01T00:00:00Z"), "cust");
    expect((await recordAffiliateCommission(db, pay("t2", "2027-01-15T00:00:00Z"), "cust")).recorded).toBe(true);
    expect(await recordAffiliateCommission(db, pay("t3", "2027-02-01T00:00:00Z"), "cust")).toEqual({ recorded: false, reason: "outside_window" });
  });

  it("reverses commission on refund but never below zero", async () => {
    await recordAffiliateCommission(db, pay("t1", "2026-02-01T00:00:00Z"), "cust");
    expect(await recordAffiliateCommission(db, refund("r1", "2026-02-05T00:00:00Z", -600), "cust")).toEqual({ recorded: true, commissionMinor: -150 });
    expect(await recordAffiliateCommission(db, refund("r2", "2026-02-06T00:00:00Z", -1000), "cust")).toEqual({ recorded: true, commissionMinor: -100 });
    expect(await recordAffiliateCommission(db, refund("r3", "2026-02-07T00:00:00Z"), "cust")).toEqual({ recorded: false, reason: "nothing_to_reverse" });
    const total = tables.affiliate_commissions.reduce((s, r) => s + (r.commission_minor as number), 0);
    expect(total).toBe(0);
  });

  it("keeps earlier commission when the refunded payment was outside the 12 months", async () => {
    await recordAffiliateCommission(db, pay("t1", "2026-02-01T00:00:00Z"), "cust");
    expect(await recordAffiliateCommission(db, pay("t14", "2027-03-01T00:00:00Z"), "cust")).toEqual({ recorded: false, reason: "outside_window" });
    const r = await recordAffiliateCommission(db, { ...refund("r14", "2027-03-03T00:00:00Z"), refundedTransactionId: "t14" }, "cust");
    expect(r).toEqual({ recorded: false, reason: "nothing_to_reverse" });
    expect(tables.affiliate_commissions).toHaveLength(1);
  });

  it("keeps later commission when the refunded payment was made before approval", async () => {
    tables.affiliates[0].status = "pending";
    await recordAffiliateCommission(db, pay("t1", "2026-02-01T00:00:00Z"), "cust");
    tables.affiliates[0].status = "approved";
    await recordAffiliateCommission(db, pay("t2", "2026-03-01T00:00:00Z"), "cust");
    const r = await recordAffiliateCommission(db, { ...refund("r1", "2026-03-02T00:00:00Z"), refundedTransactionId: "t1" }, "cust");
    expect(r).toEqual({ recorded: false, reason: "nothing_to_reverse" });
  });

  it("reverses the commission of the payment being refunded", async () => {
    await recordAffiliateCommission(db, pay("t1", "2026-02-01T00:00:00Z"), "cust");
    await recordAffiliateCommission(db, pay("t2", "2026-03-01T00:00:00Z"), "cust");
    const r = await recordAffiliateCommission(db, { ...refund("r2", "2026-03-02T00:00:00Z"), refundedTransactionId: "t2" }, "cust");
    expect(r).toEqual({ recorded: true, commissionMinor: -250 });
  });
});
