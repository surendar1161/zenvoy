import type { Metadata } from "next";
import { AntdRegistry } from "@ant-design/nextjs-registry";
import { Analytics } from "@vercel/analytics/react";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { organizationJsonLd, softwareApplicationJsonLd } from "@/lib/json-ld";
import { SAME_AS } from "@/lib/directory-listings";
import { GoogleTagManagerNoscript, GoogleTagManagerScript } from "@/components/seo/GoogleTagManager";
import { GoogleAdsTag } from "@/components/seo/GoogleAdsTag";
import SignupConversion from "@/components/analytics/SignupConversion";
import RefCapture from "@/components/analytics/RefCapture";
import { Suspense } from "react";

// Brand type system: Plus Jakarta Sans for display, Inter for UI/body.
const fontDisplay = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-display", weight: ["500", "600", "700", "800"], display: "swap" });
const fontBody = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://dealpilot.co.in";
const APP_NAME = "SignToShip";
const TAGLINE = "Run Client Work from Signed to Shipped";
const DESCRIPTION =
  "Generate professional freelance proposals with AI. Includes e-signatures, Stripe payment links, client portals, AI contracts, milestone billing, and analytics. Free to start.";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: `${APP_NAME} — ${TAGLINE}`,
    template: `%s | ${APP_NAME}`,
  },
  description: DESCRIPTION,
  keywords: [
    "freelance proposal software", "AI proposal generator", "proposal tool for freelancers",
    "freelance contract generator", "client portal software", "freelance invoicing tool",
    "e-signature for freelancers", "proposal with payment link", "Stripe proposal tool",
    "better proposals alternative", "proposify alternative", "freelance CRM",
    "AI contract writer", "freelance project management", "white label proposals",
    "signtoship", "sign to ship", "dealpilot", "freelance deal closing software",
  ],
  authors: [{ name: APP_NAME, url: APP_URL }],
  creator: APP_NAME,
  publisher: APP_NAME,
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-video-preview": -1, "max-image-preview": "large", "max-snippet": -1 },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: APP_URL,
    siteName: APP_NAME,
    title: `${APP_NAME} — ${TAGLINE}`,
    description: DESCRIPTION,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: `${APP_NAME}: AI proposal software for freelancers` }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${APP_NAME} — ${TAGLINE}`,
    description: DESCRIPTION,
    creator: "@dealpilot",
    images: ["/opengraph-image"],
  },
  alternates: { canonical: APP_URL },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION ?? "",
  },
};

const softwareLd = softwareApplicationJsonLd();
const organizationLd = organizationJsonLd(SAME_AS);

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fontDisplay.variable} ${fontBody.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationLd) }}
        />
      </head>
      <body>
        <GoogleTagManagerNoscript />
        <AntdRegistry>{children}</AntdRegistry>
        <GoogleTagManagerScript />
        <GoogleAdsTag />
        <SignupConversion />
        <Suspense fallback={null}><RefCapture /></Suspense>
        <Analytics />
      </body>
    </html>
  );
}
