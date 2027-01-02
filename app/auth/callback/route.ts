import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { createClient as createAdmin } from "@supabase/supabase-js";
import type { User } from "@supabase/supabase-js";
import { isNewlyConfirmed, signupMethodOf, withSignupFlag } from "@/lib/signup-conversion";
import { attributeReferral, refCodeFromCookieHeader } from "@/lib/referrals";

/**
 * Credits the referrer for a brand-new account. The code comes from the account's own metadata
 * (saved at sign-up, so it survives opening the email in another browser) or, for Google sign-in,
 * from the cookie. Only newly confirmed accounts reach this, so an old account cannot be
 * attributed later. Never blocks or fails the sign-in.
 */
async function attributeReferralForNewUser(user: User, cookieHeader: string | null): Promise<void> {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return;
    const code = (user.user_metadata?.referred_by_code as string | undefined) ?? refCodeFromCookieHeader(cookieHeader);
    if (!code) return;
    const admin = createAdmin(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    await attributeReferral(admin, { referredId: user.id, code });
  } catch {
    // Attribution is best effort.
  }
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const source = searchParams.get("source") ?? "";
      if (/^[a-z0-9_-]{1,40}$/.test(source)) {
        await supabase.auth.updateUser({ data: { signup_source: source } });
      }
      // A just-confirmed account is a new sign-up: flag the redirect so the browser can
      // fire the `signup_completed` conversion event once (see SignupConversion).
      const user = data?.user;
      if (user && isNewlyConfirmed(user.email_confirmed_at)) {
        await attributeReferralForNewUser(user, request.headers.get("cookie"));
      }
      const target = isNewlyConfirmed(user?.email_confirmed_at)
        ? withSignupFlag(next, signupMethodOf(user?.app_metadata?.provider))
        : next;
      return NextResponse.redirect(`${origin}${target}`);
    }
  }

  return NextResponse.redirect(`${origin}/sign-in?error=auth_callback_failed`);
}
