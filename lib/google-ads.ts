/** Google Ads account and conversion ids for dealpilot.co.in. Public values: they appear in every page's HTML. */
export const GOOGLE_ADS_ID = "AW-18567228638";

/** "Submit lead forms" conversion action in Google Ads, counted once per new account. */
export const SIGNUP_CONVERSION_SEND_TO = `${GOOGLE_ADS_ID}/gKskCK7u2bUdEN7ZxZVF`;

type GtagWindow = { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };

/**
 * Reports one sign-up conversion to Google Ads. If gtag.js hasn't loaded yet, the call is
 * queued on window.dataLayer and sent once it loads. Never throws.
 */
export function reportSignupConversion(): void {
  try {
    const w = window as unknown as GtagWindow;
    w.dataLayer = w.dataLayer || [];
    if (typeof w.gtag !== "function") {
      const layer = w.dataLayer;
      w.gtag = function gtag() {
        // gtag.js only accepts the `arguments` object, not a plain array.
        // eslint-disable-next-line prefer-rest-params
        layer.push(arguments);
      };
    }
    w.gtag("event", "conversion", {
      send_to: SIGNUP_CONVERSION_SEND_TO,
      value: 1.0,
      currency: "USD",
    });
  } catch {
    // Tracking must never break the page
  }
}
