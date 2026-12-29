import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { isNewlyConfirmed, signupMethodOf, withSignupFlag } from "@/lib/signup-conversion";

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
      const target = isNewlyConfirmed(user?.email_confirmed_at)
        ? withSignupFlag(next, signupMethodOf(user?.app_metadata?.provider))
        : next;
      return NextResponse.redirect(`${origin}${target}`);
    }
  }

  return NextResponse.redirect(`${origin}/sign-in?error=auth_callback_failed`);
}
