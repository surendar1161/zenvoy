/**
 * POST /api/affiliates/apply — the signed-in user applies to the paid affiliate program.
 *
 * Creates or refreshes their application as "pending" for the owner to review on
 * /admin/affiliates. An approved affiliate cannot re-apply (409); a rejected one may apply again.
 * Also makes sure the user has a referral code, so their link works the moment they are approved.
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-auth";
import { validateApplication } from "@/lib/affiliates";
import { getServiceDb, NOT_READY } from "@/lib/affiliates-server";
import { getOrCreateReferralCode } from "@/lib/referrals";

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth(req);
  if (error) return error;

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Send the application as JSON." }, { status: 400 }); }
  const parsed = validateApplication(body);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const db = getServiceDb();
  if (!db) return NextResponse.json(NOT_READY, { status: 503 });

  const current = await db.from("affiliates").select("status").eq("user_id", user.id).maybeSingle();
  if (current.error) return NextResponse.json(NOT_READY, { status: 503 });
  if (current.data?.status === "approved") {
    return NextResponse.json({ error: "You are already an approved affiliate." }, { status: 409 });
  }

  const { error: saveError } = await db.from("affiliates").upsert({
    user_id: user.id,
    ...parsed.value,
    status: "pending",
    applied_at: new Date().toISOString(),
    decided_at: null,
    decision_note: null,
  }, { onConflict: "user_id" });
  if (saveError) return NextResponse.json({ error: "Could not save your application. Please try again." }, { status: 500 });

  await getOrCreateReferralCode(db, user.id);
  return NextResponse.json({ status: "pending" });
}
