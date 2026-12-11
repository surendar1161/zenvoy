/**
 * GET /api/proposal-plan?d=<base64url JSON>
 *
 * Draws a proposal's visual project plan (milestones and payments) as an SVG image with the
 * vendored Archify renderer. Public on purpose: clients view proposals without signing in.
 * It reads nothing from the database and only draws the data in the URL, so it reveals
 * nothing a caller did not already send.
 *
 * Pages show the result through <img>, where SVG scripts never run; the CSP and sandbox
 * headers below also cover someone opening the URL directly.
 */

import { NextResponse, type NextRequest } from "next/server";
import { buildPlanWorkflow, decodePlanParam } from "@/lib/proposal-plan";
import { PlanRenderError, renderPlanSvg } from "@/lib/proposal-plan-render";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SVG_HEADERS = {
  "Content-Type": "image/svg+xml; charset=utf-8",
  // The URL holds the full input, so one URL always draws the same image.
  "Cache-Control": "public, max-age=86400, s-maxage=31536000, immutable",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
  "X-Content-Type-Options": "nosniff",
};

export async function GET(req: NextRequest) {
  const parsed = decodePlanParam(req.nextUrl.searchParams.get("d"));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  try {
    const svg = await renderPlanSvg(buildPlanWorkflow(parsed.value));
    return new NextResponse(svg, { status: 200, headers: SVG_HEADERS });
  } catch (err) {
    const message = err instanceof PlanRenderError ? err.message : "Unexpected render failure";
    console.error("[proposal-plan] render failed:", message);
    return NextResponse.json({ error: "The plan diagram could not be drawn." }, { status: 500 });
  }
}
