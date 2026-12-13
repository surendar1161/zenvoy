import Script from "next/script";

import { GOOGLE_ADS_ID } from "@/lib/google-ads";

/**
 * Loads the Google Ads tag (gtag.js) on every page so Google Ads can measure visits and conversions.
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
