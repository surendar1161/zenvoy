import { NextRequest, NextResponse } from "next/server";
import { getPortalAdminClient } from "@/lib/portal-server";
import { MAX_SUBMIT_BYTES } from "@/lib/forms";
import { submitFormResponse } from "@/lib/forms-server";

// POST /api/forms/submit  { token, answers, name?, email?, website? }  (PRD 38)
// Public: anyone with the link can submit. Validation, spam limits, client linking,
// the owner email and automations live in lib/forms-server.ts.

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: NextRequest) {
  const length = Number(req.headers.get("content-length") ?? "0");
  if (length > MAX_SUBMIT_BYTES) {
    return NextResponse.json({ error: "Your response is too large." }, { status: 413, headers: NO_STORE });
  }
  const raw = await req.text();
  if (raw.length > MAX_SUBMIT_BYTES) {
    return NextResponse.json({ error: "Your response is too large." }, { status: 413, headers: NO_STORE });
  }
  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE });
  }

  const db = getPortalAdminClient();
  if (!db) {
    console.error("[forms] SUPABASE_SERVICE_ROLE_KEY is not set; form submissions are disabled");
    return NextResponse.json({ error: "Forms are not available right now." }, { status: 503, headers: NO_STORE });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  const result = await submitFormResponse(db, {
    token: body.token, answers: body.answers, name: body.name, email: body.email, website: body.website, ip,
  });
  return NextResponse.json(result.body, { status: result.status, headers: NO_STORE });
}
