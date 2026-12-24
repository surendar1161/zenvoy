import { NextRequest, NextResponse } from "next/server";
import { effectiveRegion, regionalPricingPayload } from "@/lib/regional-pricing";

// Depends on the requester's IP, so it must never be cached or prerendered.
export const dynamic = "force-dynamic";

/**
 * Returns the prices to show this visitor. The country comes from Vercel's x-vercel-ip-country
 * header. ?country=XX overrides it for local testing only and is ignored in production, so a
 * visitor cannot pick a cheaper region.
 */
export function GET(req: NextRequest) {
  const nodeEnv = process.env.NODE_ENV;
  const override = nodeEnv !== "production" ? req.nextUrl.searchParams.get("country") : null;
  const raw = (override ?? req.headers.get("x-vercel-ip-country"))?.trim().toUpperCase() ?? "";
  const country = /^[A-Z]{2}$/.test(raw) ? raw : null;
  const region = effectiveRegion({ country, env: process.env, nodeEnv });
  return NextResponse.json(regionalPricingPayload(country, region), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
