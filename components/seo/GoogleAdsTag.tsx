import Script from "next/script";

/** Google Ads account tag for dealpilot.co.in (gtag.js). */
export const GOOGLE_ADS_ID = "AW-18567228638";

/**
 * Loads the Google Ads tag on every page so Google Ads can measure visits and conversions.
 * It shares window.dataLayer with Google Tag Manager. Renders nothing in development.
 */
export function GoogleAdsTag() {
  if (process.env.NODE_ENV === "development") return null;
  return (
    <>
      <Script
        id="google-ads-gtag-src"
        src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-ads-gtag-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GOOGLE_ADS_ID}');`}
      </Script>
    </>
  );
}
