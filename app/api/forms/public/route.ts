import { NextRequest, NextResponse } from "next/server";
import { getPortalAdminClient } from "@/lib/portal-server";
import { isValidFormToken } from "@/lib/forms";
import { loadPublicForm } from "@/lib/forms-server";

// GET /api/forms/public?token=  →  the public view of a form (PRD 38).
// Served with the service-role key because forms have no anonymous policies; fails
// closed (503) without it. Never returns user_id, mapping or other internal settings.

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (!isValidFormToken(token)) {
    return NextResponse.json({ error: "Form not found." }, { status: 404, headers: NO_STORE });
  }
  const db = getPortalAdminClient();
  if (!db) {
    console.error("[forms] SUPABASE_SERVICE_ROLE_KEY is not set; public forms cannot load");
    return NextResponse.json({ error: "Forms are not available right now." }, { status: 503, headers: NO_STORE });
  }
  const form = await loadPublicForm(db, token);
  if (!form) return NextResponse.json({ error: "Form not found." }, { status: 404, headers: NO_STORE });
  return NextResponse.json({ form }, { headers: NO_STORE });
}
