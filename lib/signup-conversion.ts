/**
 * Helpers for firing one `signup_completed` conversion event per new account.
 *
 * The auth callback runs on the server, so it cannot push to the browser's dataLayer.
 * It marks the redirect with SIGNUP_FLAG_PARAM, and <SignupConversion /> (client) fires the
 * event once and removes the flag from the URL.
 */

export const SIGNUP_FLAG_PARAM = "signup";

/** A confirmation in the last 2 minutes means the account was just activated. */
export const NEW_ACCOUNT_WINDOW_MS = 2 * 60 * 1000;

export type SignupMethod = "email" | "google";

/**
 * True when the user confirmed their email within the last NEW_ACCOUNT_WINDOW_MS.
 * Covers both paths through /auth/callback: the email confirmation link, and a first
 * Google sign-in (Google accounts are confirmed at creation). A returning user has an old
 * confirmation time, so a plain sign-in is not counted.
 */
export function isNewlyConfirmed(
  emailConfirmedAt: string | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!emailConfirmedAt) return false;
  const confirmed = Date.parse(emailConfirmedAt);
  if (Number.isNaN(confirmed)) return false;
  const age = now - confirmed;
  return age >= -NEW_ACCOUNT_WINDOW_MS && age <= NEW_ACCOUNT_WINDOW_MS;
}

/** Reads the sign-in provider from the Supabase user's app_metadata. */
export function signupMethodOf(provider: unknown): SignupMethod {
  return provider === "google" ? "google" : "email";
}

/** Returns a redirect path with the signup flag added, keeping any existing query string. */
export function withSignupFlag(path: string, method: SignupMethod): string {
  const url = new URL(path, "http://local.invalid");
  url.searchParams.set(SIGNUP_FLAG_PARAM, method);
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Parses the flag value from the URL; anything unexpected is ignored. */
export function parseSignupFlag(value: string | null | undefined): SignupMethod | null {
  return value === "email" || value === "google" ? value : null;
}
