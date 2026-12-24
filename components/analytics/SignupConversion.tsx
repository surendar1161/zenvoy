"use client";

import { useEffect } from "react";
import { trackEvent } from "@/lib/analytics";
import { reportSignupConversion } from "@/lib/google-ads";
import { SIGNUP_FLAG_PARAM, parseSignupFlag } from "@/lib/signup-conversion";

const SESSION_KEY = "dealpilot_signup_tracked";

/**
 * Fires `signup_completed` (and the Google Ads sign-up conversion) once after a new account is activated, then removes the flag
 * from the URL so a refresh or a shared link cannot fire it again.
 */
export default function SignupConversion() {
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      const method = parseSignupFlag(url.searchParams.get(SIGNUP_FLAG_PARAM));
      if (!method) return;

      url.searchParams.delete(SIGNUP_FLAG_PARAM);
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);

      let alreadyTracked = false;
      try {
        alreadyTracked = window.sessionStorage.getItem(SESSION_KEY) === "1";
        if (!alreadyTracked) window.sessionStorage.setItem(SESSION_KEY, "1");
      } catch {
        // sessionStorage blocked: the URL flag was already removed, so a double fire is unlikely
      }
      if (alreadyTracked) return;

      trackEvent("signup_completed", { method });
      reportSignupConversion();
    } catch {
      // Tracking must never break the page
    }
  }, []);

  return null;
}
