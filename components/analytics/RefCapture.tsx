"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { REF_COOKIE, REF_COOKIE_MAX_AGE_S, normalizeReferralCode, refCodeFromCookieHeader } from "@/lib/referrals";

/**
 * Remembers a referral code from `?ref=CODE` for 60 days. Last click wins: a newer referral link
 * replaces an older code (the affiliate program's rule, see lib/affiliates.ts). The cookie only holds the code; the server
 * checks it against real referral codes before using it. Renders nothing.
 */
export default function RefCapture() {
  const params = useSearchParams();

  useEffect(() => {
    const code = normalizeReferralCode(params.get("ref"));
    if (!code) return;
    try {
      if (refCodeFromCookieHeader(document.cookie) === code) return;
      const secure = window.location.protocol === "https:" ? "; Secure" : "";
      document.cookie = `${REF_COOKIE}=${code}; Max-Age=${REF_COOKIE_MAX_AGE_S}; Path=/; SameSite=Lax${secure}`;
    } catch {
      // Cookies can be blocked: the referral is simply not recorded.
    }
  }, [params]);

  return null;
}
