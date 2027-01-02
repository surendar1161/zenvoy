import type { SupabaseClient } from "@supabase/supabase-js";

/** Web Crypto, available in Node 18+ and browsers, so this file is safe to import from client components. */
const randomBytes = (n: number): Uint8Array => globalThis.crypto.getRandomValues(new Uint8Array(n));

/**
 * Referral program (tracking only; payouts are manual). Rules:
 * - a referral code is 8 characters from an alphabet without look-alike characters;
 * - the cookie only stores the code and is never trusted: it is checked against profiles;
 * - the cookie is last click wins (RefCapture); once an account is created it keeps one referrer
 *   for life (unique referred_id);
 * - a person cannot refer themselves, and only newly confirmed accounts can be attributed;
 * - a referral converts on the first paid (active) subscription, not on a trial.
 */

export const REF_COOKIE = "dp_ref";
export const REF_COOKIE_MAX_AGE_S = 60 * 24 * 60 * 60; // 60 days
export const REF_CODE_LENGTH = 8;
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0, O, 1, I

export function isValidReferralCode(code: unknown): code is string {
  return typeof code === "string" && new RegExp(`^[${ALPHABET}]{${REF_CODE_LENGTH}}$`).test(code);
}

/** Normalises what a visitor typed or a link carried: trims and upper-cases. Returns null if invalid. */
export function normalizeReferralCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const code = input.trim().toUpperCase();
  return isValidReferralCode(code) ? code : null;
}

/** Generates a code. `random` is injectable for tests. */
export function generateReferralCode(random: (n: number) => Uint8Array = randomBytes): string {
  const bytes = random(REF_CODE_LENGTH);
  let out = "";
  for (let i = 0; i < REF_CODE_LENGTH; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

/** Reads the referral code out of a raw Cookie header. */
export function refCodeFromCookieHeader(header: string | null | undefined): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === REF_COOKIE) return normalizeReferralCode(decodeURIComponent(rest.join("=")));
  }
  return null;
}

export function referralLink(origin: string, code: string): string {
  return `${origin.replace(/\/$/, "")}/?ref=${code}`;
}

export type AttributionResult =
  | { attributed: true }
  | { attributed: false; reason: "invalid_code" | "unknown_code" | "self_referral" | "already_attributed" | "error" };

/** Records that `referredId` came from the owner of `code`. Never throws. */
export async function attributeReferral(
  db: SupabaseClient,
  input: { referredId: string; code: unknown },
): Promise<AttributionResult> {
  const code = normalizeReferralCode(input.code);
  if (!code) return { attributed: false, reason: "invalid_code" };

  try {
    const { data: referrer } = await db.from("profiles").select("id").eq("referral_code", code).maybeSingle();
    if (!referrer) return { attributed: false, reason: "unknown_code" };
    if (referrer.id === input.referredId) return { attributed: false, reason: "self_referral" };

    const { error } = await db.from("referrals").insert({ referrer_id: referrer.id, referred_id: input.referredId, code });
    if (error) {
      // 23505 = unique violation: this person was already attributed (first touch wins).
      return { attributed: false, reason: error.code === "23505" ? "already_attributed" : "error" };
    }
    return { attributed: true };
  } catch {
    return { attributed: false, reason: "error" };
  }
}

/** Marks the user's referral as converted on their first paid subscription. Returns true if one changed. */
export async function markReferralConverted(db: SupabaseClient, userId: string): Promise<boolean> {
  try {
    const { data, error } = await db.from("referrals")
      .update({ status: "converted", converted_at: new Date().toISOString(), payout_status: "pending" })
      .eq("referred_id", userId)
      .eq("status", "signed_up")
      .select("id");
    return !error && (data?.length ?? 0) > 0;
  } catch {
    return false;
  }
}

/** Returns the user's code, creating one on first use. Null if the database is not ready. */
export async function getOrCreateReferralCode(
  db: SupabaseClient,
  userId: string,
  random: (n: number) => Uint8Array = randomBytes,
): Promise<string | null> {
  try {
    const existing = await db.from("profiles").select("referral_code").eq("id", userId).maybeSingle();
    if (existing.error) return null; // column missing: migration not applied
    if (existing.data?.referral_code) return existing.data.referral_code as string;
    if (!existing.data) return null;

    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateReferralCode(random);
      const { error } = await db.from("profiles").update({ referral_code: code }).eq("id", userId).is("referral_code", null);
      if (!error) {
        const after = await db.from("profiles").select("referral_code").eq("id", userId).maybeSingle();
        const saved = after.data?.referral_code as string | undefined;
        if (saved) return saved;
      } else if (error.code !== "23505") {
        return null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export type ReferralRow = { id: string; status: "signed_up" | "converted"; created_at: string; converted_at: string | null; payout_status: string };

export function summarizeReferrals(rows: ReferralRow[]): { total: number; signedUp: number; converted: number } {
  const converted = rows.filter(r => r.status === "converted").length;
  return { total: rows.length, signedUp: rows.length - converted, converted };
}
