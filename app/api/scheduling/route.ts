import { NextRequest, NextResponse } from "next/server";
import { getPortalAdminClient } from "@/lib/portal-server";
import { findSchedulingSource } from "@/lib/scheduling-server";

// GET /api/scheduling?proposal=<id>: the freelancer's booking link, once the proposal is signed or
// accepted. Returns only the link. (Portals get theirs from /api/portal/data.)

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  const db = getPortalAdminClient();
  if (!db) {
    console.error("[scheduling] SUPABASE_SERVICE_ROLE_KEY is not set; booking links cannot load");
    return NextResponse.json({ error: "Scheduling is not configured" }, { status: 503, headers: NO_STORE });
  }
  const source = await findSchedulingSource(db, { proposalId: req.nextUrl.searchParams.get("proposal") });
  return NextResponse.json({ link: source?.link ?? null }, { headers: NO_STORE });
}
