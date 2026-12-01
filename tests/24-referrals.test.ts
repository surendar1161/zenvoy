import { describe, it, expect, beforeEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  isValidReferralCode, normalizeReferralCode, generateReferralCode, refCodeFromCookieHeader, referralLink,
  attributeReferral, markReferralConverted, getOrCreateReferralCode, summarizeReferrals, REF_COOKIE, REF_CODE_LENGTH,
} from "../lib/referrals";

// ── Tiny in-memory fake of the parts of the Supabase client the module uses ──────────────
type Row = Record<string, unknown>;
const tables: Record<string, Row[]> = { profiles: [], referrals: [] };
let failProfilesSelect = false;

function from(table: string) {
  const filters: { col: string; op: "eq" | "is"; val: unknown }[] = [];
  let action: "select" | "update" | "insert" = "select";
  let payload: Row = {};
  let returning = false;

  const match = (r: Row) => filters.every(f => (f.op === "is" ? (r[f.col] ?? null) === f.val : r[f.col] === f.val));

  const run = (): { data: Row[] | null; error: { code?: string } | null } => {
    const rows = tables[table];
    if (action === "insert") {
      if (table === "referrals" && rows.some(r => r.referred_id === payload.referred_id)) return { data: null, error: { code: "23505" } };
      rows.push({ id: `r${rows.length + 1}`, status: "signed_up", ...payload });
      return { data: null, error: null };
    }
    if (action === "update") {
      const hit = rows.filter(match);
      if (table === "profiles" && payload.referral_code && rows.some(r => r.referral_code === payload.referral_code)) {
        return { data: null, error: { code: "23505" } };
      }
      hit.forEach(r => Object.assign(r, payload));
      return { data: returning ? hit.map(r => ({ id: r.id })) : null, error: null };
    }
    if (table === "profiles" && failProfilesSelect) return { data: null, error: { code: "42703" } };
    return { data: rows.filter(match), error: null };
  };

  const api: Record<string, unknown> = {
    select: () => { if (action === "update") returning = true; return api; },
    eq: (col: string, val: unknown) => { filters.push({ col, op: "eq", val }); return api; },
    is: (col: string, val: unknown) => { filters.push({ col, op: "is", val }); return api; },
    update: (p: Row) => { action = "update"; payload = p; return api; },
    insert: (p: Row) => { action = "insert"; payload = p; return api; },
    maybeSingle: () => { const r = run(); return Promise.resolve({ data: r.data?.[0] ?? null, error: r.error }); },
    then: (resolve: (v: unknown) => void) => resolve(run()),
  };
  return api;
}
const db = { from } as unknown as SupabaseClient;

beforeEach(() => {
  tables.profiles = [{ id: "alice", referral_code: "ABCD2345" }, { id: "bob", referral_code: null }, { id: "carol", referral_code: null }];
  tables.referrals = [];
  failProfilesSelect = false;
});

// ── Pure helpers ─────────────────────────────────────────────────────────────────────────
describe("referral codes", () => {
  it("accepts only 8 characters from the safe alphabet", () => {
    expect(isValidReferralCode("ABCD2345")).toBe(true);
    expect(isValidReferralCode("abcd2345")).toBe(false);
    expect(isValidReferralCode("ABCD234")).toBe(false);
    expect(isValidReferralCode("ABCD23450")).toBe(false);
    expect(isValidReferralCode("ABCD0O1I")).toBe(false); // look-alike characters are not in the alphabet
    expect(isValidReferralCode("<script>")).toBe(false);
    expect(isValidReferralCode(undefined)).toBe(false);
  });

  it("normalizes case and whitespace", () => {
    expect(normalizeReferralCode(" abcd2345 ")).toBe("ABCD2345");
    expect(normalizeReferralCode("nope")).toBeNull();
    expect(normalizeReferralCode(42)).toBeNull();
  });

  it("generates valid codes, deterministic when random is injected", () => {
    const fixed = (n: number) => new Uint8Array(n).fill(0);
    expect(generateReferralCode(fixed)).toBe("A".repeat(REF_CODE_LENGTH));
    for (let i = 0; i < 50; i++) expect(isValidReferralCode(generateReferralCode())).toBe(true);
  });

  it("reads the code from a Cookie header and ignores bad values", () => {
    expect(refCodeFromCookieHeader(`a=1; ${REF_COOKIE}=ABCD2345; b=2`)).toBe("ABCD2345");
    expect(refCodeFromCookieHeader(`${REF_COOKIE}=bad`)).toBeNull();
    expect(refCodeFromCookieHeader("a=1")).toBeNull();
    expect(refCodeFromCookieHeader(null)).toBeNull();
  });

  it("builds the share link", () => {
    expect(referralLink("https://www.dealpilot.co.in/", "ABCD2345")).toBe("https://www.dealpilot.co.in/?ref=ABCD2345");
  });
});

// ── Attribution ──────────────────────────────────────────────────────────────────────────
describe("attributeReferral", () => {
  it("attributes a new user to the owner of the code", async () => {
    expect(await attributeReferral(db, { referredId: "bob", code: "abcd2345" })).toEqual({ attributed: true });
    expect(tables.referrals).toHaveLength(1);
    expect(tables.referrals[0]).toMatchObject({ referrer_id: "alice", referred_id: "bob", code: "ABCD2345", status: "signed_up" });
  });

  it("ignores invalid and unknown codes", async () => {
    expect(await attributeReferral(db, { referredId: "bob", code: "x" })).toEqual({ attributed: false, reason: "invalid_code" });
    expect(await attributeReferral(db, { referredId: "bob", code: "ZZZZ2222" })).toEqual({ attributed: false, reason: "unknown_code" });
    expect(tables.referrals).toHaveLength(0);
  });

  it("does not let someone refer themselves", async () => {
    expect(await attributeReferral(db, { referredId: "alice", code: "ABCD2345" })).toEqual({ attributed: false, reason: "self_referral" });
    expect(tables.referrals).toHaveLength(0);
  });

  it("first touch wins: a second attribution is refused", async () => {
    tables.profiles.push({ id: "dave", referral_code: "WXYZ6789" });
    await attributeReferral(db, { referredId: "bob", code: "ABCD2345" });
    expect(await attributeReferral(db, { referredId: "bob", code: "WXYZ6789" })).toEqual({ attributed: false, reason: "already_attributed" });
    expect(tables.referrals).toHaveLength(1);
    expect(tables.referrals[0].referrer_id).toBe("alice");
  });
});

// ── Conversion ───────────────────────────────────────────────────────────────────────────
describe("markReferralConverted", () => {
  it("converts once and queues the payout for review", async () => {
    await attributeReferral(db, { referredId: "bob", code: "ABCD2345" });
    expect(await markReferralConverted(db, "bob")).toBe(true);
    expect(tables.referrals[0]).toMatchObject({ status: "converted", payout_status: "pending" });
    expect(tables.referrals[0].converted_at).toBeTruthy();
    expect(await markReferralConverted(db, "bob")).toBe(false); // already converted
  });

  it("does nothing for a user who was not referred", async () => {
    expect(await markReferralConverted(db, "carol")).toBe(false);
  });
});

// ── Code creation ────────────────────────────────────────────────────────────────────────
describe("getOrCreateReferralCode", () => {
  it("returns an existing code unchanged", async () => {
    expect(await getOrCreateReferralCode(db, "alice")).toBe("ABCD2345");
  });

  it("creates one on first use and keeps it", async () => {
    const code = await getOrCreateReferralCode(db, "bob");
    expect(isValidReferralCode(code)).toBe(true);
    expect(await getOrCreateReferralCode(db, "bob")).toBe(code);
  });

  it("retries when the generated code collides", async () => {
    let call = 0;
    const colliding = (n: number) => new Uint8Array(n).fill(call++ === 0 ? 0 : 5); // first AAAAAAAA is not taken; make it taken
    tables.profiles.push({ id: "erin", referral_code: "AAAAAAAA" });
    const code = await getOrCreateReferralCode(db, "carol", colliding);
    expect(code).toBe("FFFFFFFF");
  });

  it("returns null when the migration has not been applied", async () => {
    failProfilesSelect = true;
    expect(await getOrCreateReferralCode(db, "bob")).toBeNull();
  });

  it("returns null for an unknown user", async () => {
    expect(await getOrCreateReferralCode(db, "nobody")).toBeNull();
  });
});

describe("summarizeReferrals", () => {
  it("counts by status", () => {
    const rows = [
      { id: "1", status: "converted" as const, created_at: "", converted_at: "x", payout_status: "pending" },
      { id: "2", status: "signed_up" as const, created_at: "", converted_at: null, payout_status: "none" },
      { id: "3", status: "signed_up" as const, created_at: "", converted_at: null, payout_status: "none" },
    ];
    expect(summarizeReferrals(rows)).toEqual({ total: 3, signedUp: 2, converted: 1 });
    expect(summarizeReferrals([])).toEqual({ total: 0, signedUp: 0, converted: 0 });
  });
});
