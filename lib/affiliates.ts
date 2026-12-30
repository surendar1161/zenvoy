/**
 * In-house affiliate program: rules, Chargebee event parsing, commission recording and totals.
 *
 * Rules (shown to affiliates on /partners — keep both in step):
 * - only approved affiliates earn (manual approval on /admin/affiliates);
 * - 25% of each payment a referred customer makes, tax excluded, for 12 months from their first payment;
 * - commission becomes payable 30 days after the payment (refund and chargeback window);
 * - a refund reverses only the commission its own payment earned, never taking one customer's total below zero;
 * - payout once the payable balance reaches the minimum for its currency (USD 50 / INR 4,000).
 *
 * Amounts are integer minor units (cents, paise) per currency; currencies are never mixed.
 * Pure functions are unit tested in tests/30-affiliates.test.ts.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export const COMMISSION_RATE_PERCENT = 25;
export const COMMISSION_WINDOW_MONTHS = 12;
export const PAYOUT_HOLD_DAYS = 30;
/** Minimum payable balance before a payout, in minor units. Other currencies use DEFAULT. */
export const MIN_PAYOUT_MINOR: Record<string, number> = { USD: 5_000, INR: 400_000 };
export const DEFAULT_MIN_PAYOUT_MINOR = 5_000;

export const AFFILIATE_STATUSES = ["pending", "approved", "rejected"] as const;
export type AffiliateStatus = (typeof AFFILIATE_STATUSES)[number];
export const PAYOUT_METHODS = ["paypal", "wise"] as const;
export const CHANNEL_TYPES = ["youtube", "newsletter", "blog", "linkedin", "community", "other"] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

// ── Pure rules ──────────────────────────────────────────────────────────────

/** 25% of a (possibly negative) base, rounded half away from zero. */
export function commissionFor(baseMinor: number): number {
  const raw = (baseMinor * COMMISSION_RATE_PERCENT) / 100;
  return Math.sign(raw) * Math.round(Math.abs(raw));
}

/** End of the commission window: 12 calendar months after the first payment. */
export function windowEnd(firstPaymentAt: Date): Date {
  const end = new Date(firstPaymentAt.getTime());
  end.setUTCMonth(end.getUTCMonth() + COMMISSION_WINDOW_MONTHS);
  return end;
}

/** True when a payment at `at` still earns commission. */
export function isWithinWindow(firstPaymentAt: Date, at: Date): boolean {
  return at.getTime() >= firstPaymentAt.getTime() && at.getTime() < windowEnd(firstPaymentAt).getTime();
}

/** When a commission created for a payment at `at` can be paid out. */
export function payableAt(at: Date): Date {
  return new Date(at.getTime() + PAYOUT_HOLD_DAYS * DAY_MS);
}

export function minPayoutFor(currency: string): number {
  return MIN_PAYOUT_MINOR[currency.toUpperCase()] ?? DEFAULT_MIN_PAYOUT_MINOR;
}

/** Amount without tax: the payment's share of the document's tax is removed proportionally. */
export function netOfTax(amountMinor: number, docTotalMinor?: number, docTaxMinor?: number): number {
  if (!docTotalMinor || !docTaxMinor || docTotalMinor <= 0 || docTaxMinor <= 0) return amountMinor;
  const taxShare = Math.round((amountMinor * docTaxMinor) / docTotalMinor);
  return Math.max(0, amountMinor - taxShare);
}

export type CommissionRow = {
  currency: string;
  commission_minor: number;
  payable_at: string;
  payout_id: string | null;
};

export type CurrencyTotals = { currency: string; onHold: number; payable: number; paid: number; minPayout: number; canPayOut: boolean };

/** Per-currency totals: on hold (inside the 30 days), payable now, and already paid. */
export function summarizeCommissions(rows: CommissionRow[], now: Date = new Date()): CurrencyTotals[] {
  const by = new Map<string, { onHold: number; payable: number; paid: number }>();
  for (const r of rows) {
    const cur = r.currency.toUpperCase();
    const t = by.get(cur) ?? { onHold: 0, payable: 0, paid: 0 };
    if (r.payout_id) t.paid += r.commission_minor;
    else if (new Date(r.payable_at).getTime() <= now.getTime()) t.payable += r.commission_minor;
    else t.onHold += r.commission_minor;
    by.set(cur, t);
  }
  return [...by.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, t]) => {
      const minPayout = minPayoutFor(currency);
      return { currency, ...t, minPayout, canPayOut: t.payable >= minPayout };
    });
}

/** "USD 12.50", "INR 1,499.00". */
export function formatMinor(currency: string, minor: number): string {
  const sign = minor < 0 ? "-" : "";
  return `${currency.toUpperCase()} ${sign}${(Math.abs(minor) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// ── Application form ────────────────────────────────────────────────────────

export type AffiliateApplication = {
  full_name: string;
  channel_type: (typeof CHANNEL_TYPES)[number];
  channel_url: string;
  audience_size: string | null;
  country: string;
  payout_method: (typeof PAYOUT_METHODS)[number];
  payout_email: string;
  pitch: string | null;
};

function text(v: unknown, max: number): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** Validates an application body. Returns the cleaned record or the first problem found. */
export function validateApplication(raw: unknown): { ok: true; value: AffiliateApplication } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Send the application as a JSON object." };
  const b = raw as Record<string, unknown>;
  const full_name = text(b.full_name, 100);
  const channel_url = text(b.channel_url, 300);
  const country = text(b.country, 60);
  const payout_email = text(b.payout_email, 200).toLowerCase();
  const channel_type = text(b.channel_type, 20) as AffiliateApplication["channel_type"];
  const payout_method = text(b.payout_method, 10) as AffiliateApplication["payout_method"];

  if (full_name.length < 2) return { ok: false, error: "Enter your name." };
  if (!CHANNEL_TYPES.includes(channel_type)) return { ok: false, error: "Choose where you will promote SignToShip." };
  let url: URL;
  try { url = new URL(channel_url); } catch { return { ok: false, error: "Enter the full link to your channel, starting with https://" }; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false, error: "The channel link must start with https://" };
  if (country.length < 2) return { ok: false, error: "Enter your country." };
  if (!PAYOUT_METHODS.includes(payout_method)) return { ok: false, error: "Choose PayPal or Wise for payouts." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payout_email)) return { ok: false, error: "Enter the email of your PayPal or Wise account." };

  return {
    ok: true,
    value: {
      full_name, channel_type, channel_url: url.toString(), country, payout_method, payout_email,
      audience_size: text(b.audience_size, 40) || null,
      pitch: text(b.pitch, 600) || null,
    },
  };
}

// ── Chargebee events ────────────────────────────────────────────────────────

export type ParsedMoneyEvent = {
  kind: "payment" | "refund";
  transactionId: string;
  customerId: string | null;
  currency: string;
  /** Tax-excluded amount in minor units; negative for refunds. */
  baseMinor: number;
  occurredAt: Date;
  /** Refunds only: the payment being refunded (Chargebee `refunded_txn_id`, or `reference_transaction_id` for offline refunds). */
  refundedTransactionId?: string | null;
};

function num(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

/**
 * Reads a Chargebee payment_succeeded or payment_refunded event. Returns null for anything else
 * or when the transaction is incomplete. Field names follow Chargebee's Transaction, Invoice and
 * Credit Note objects; confirm them with a test-site event before going live.
 */
export function parseMoneyEvent(eventType: string, content: Record<string, unknown> | undefined): ParsedMoneyEvent | null {
  if (!content || (eventType !== "payment_succeeded" && eventType !== "payment_refunded")) return null;
  const tx = content.transaction as Record<string, unknown> | undefined;
  if (!tx) return null;
  const id = typeof tx.id === "string" ? tx.id : null;
  const amount = num(tx.amount);
  const currency = typeof tx.currency_code === "string" ? tx.currency_code.toUpperCase() : null;
  if (!id || amount === undefined || amount <= 0 || !currency) return null;

  const kind = eventType === "payment_succeeded" ? "payment" : "refund";
  const doc = (kind === "payment" ? content.invoice : (content.credit_note ?? content.invoice)) as Record<string, unknown> | undefined;
  const net = netOfTax(amount, num(doc?.total), num(doc?.tax));
  const seconds = num(tx.date);
  const customer = content.customer as Record<string, unknown> | undefined;

  return {
    kind,
    transactionId: id,
    customerId: (typeof tx.customer_id === "string" ? tx.customer_id : null) ?? (typeof customer?.id === "string" ? customer.id : null),
    currency,
    baseMinor: kind === "payment" ? net : -net,
    occurredAt: seconds ? new Date(seconds * 1000) : new Date(),
    refundedTransactionId: kind === "refund"
      ? [tx.refunded_txn_id, tx.reference_transaction_id].find((v): v is string => typeof v === "string" && v !== "") ?? null
      : undefined,
  };
}

/** Caps a refund's (negative) commission so the customer's total commission never drops below zero. */
export function capRefundCommission(refundCommission: number, existingTotalForCustomer: number): number {
  if (refundCommission >= 0) return refundCommission;
  return Math.max(refundCommission, -Math.max(0, existingTotalForCustomer));
}

export type RecordResult =
  | { recorded: true; commissionMinor: number }
  | { recorded: false; reason: "not_money_event" | "no_user" | "not_referred" | "not_approved" | "outside_window" | "nothing_to_reverse" | "duplicate" | "error" };

/**
 * Records the commission for one Chargebee payment or refund. `userId` is the SignToShip user the
 * webhook resolved for the customer. Never throws; a failure here must never break billing.
 */
export async function recordAffiliateCommission(
  db: SupabaseClient,
  event: ParsedMoneyEvent | null,
  userId: string | null,
): Promise<RecordResult> {
  if (!event) return { recorded: false, reason: "not_money_event" };
  if (!userId) return { recorded: false, reason: "no_user" };
  try {
    const { data: referral } = await db.from("referrals")
      .select("referrer_id, converted_at")
      .eq("referred_id", userId)
      .maybeSingle();
    if (!referral) return { recorded: false, reason: "not_referred" };

    const { data: affiliate } = await db.from("affiliates")
      .select("status")
      .eq("user_id", referral.referrer_id)
      .maybeSingle();
    if (affiliate?.status !== "approved") return { recorded: false, reason: "not_approved" };

    const { data: existing } = await db.from("affiliate_commissions")
      .select("source_id, kind, occurred_at, commission_minor, currency")
      .eq("referred_user_id", userId);
    const rows = (existing ?? []) as { source_id: string; kind: string; occurred_at: string; commission_minor: number; currency: string }[];

    let commission = commissionFor(event.baseMinor);
    if (event.kind === "payment") {
      const firstTimes = [
        event.occurredAt.getTime(),
        ...rows.filter(r => r.kind === "payment").map(r => new Date(r.occurred_at).getTime()),
        ...(referral.converted_at ? [new Date(referral.converted_at as string).getTime()] : []),
      ];
      if (!isWithinWindow(new Date(Math.min(...firstTimes)), event.occurredAt)) return { recorded: false, reason: "outside_window" };
    } else {
      // A payment that earned nothing (outside the 12 months, or before approval) has nothing to take back.
      // Without a link to the payment, only the customer's total limits the refund.
      if (event.refundedTransactionId) {
        const refunded = rows.find(r => r.kind === "payment" && r.source_id === event.refundedTransactionId);
        if (!refunded) return { recorded: false, reason: "nothing_to_reverse" };
        commission = capRefundCommission(commission, refunded.commission_minor);
      }
      const total = rows.filter(r => r.currency === event.currency).reduce((s, r) => s + r.commission_minor, 0);
      commission = capRefundCommission(commission, total);
      if (commission === 0) return { recorded: false, reason: "nothing_to_reverse" };
    }
    if (commission === 0) return { recorded: false, reason: "nothing_to_reverse" };

    const { error } = await db.from("affiliate_commissions").insert({
      affiliate_user_id: referral.referrer_id,
      referred_user_id: userId,
      source_id: event.transactionId,
      kind: event.kind,
      currency: event.currency,
      base_minor: event.baseMinor,
      commission_minor: commission,
      occurred_at: event.occurredAt.toISOString(),
      payable_at: payableAt(event.occurredAt).toISOString(),
    });
    if (error) return { recorded: false, reason: error.code === "23505" ? "duplicate" : "error" };
    return { recorded: true, commissionMinor: commission };
  } catch {
    return { recorded: false, reason: "error" };
  }
}

// ── Owner access ────────────────────────────────────────────────────────────

/** True when `email` is listed in ADMIN_EMAILS (comma separated). Fails closed when unset. */
export function isOwnerEmail(email: string | null | undefined, adminEmails: string | undefined = process.env.ADMIN_EMAILS): boolean {
  if (!email || !adminEmails) return false;
  const list = adminEmails.split(",").map(e => e.trim().toLowerCase()).filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}
