/**
 * Owner-only affiliate administration (the page is /admin/affiliates).
 *
 * GET  — every application with its referral counts and commission totals per currency.
 * POST — { action: "approve" | "reject", userId, note? }
 *        { action: "payout", userId, currency, reference? }: marks every payable, unpaid commission
 *        in that currency as paid in one payout record. Call it after you have sent the money.
 *
 * Access: the signed-in user's email must be listed in ADMIN_EMAILS. Unset means nobody (404,
 * so the route does not advertise itself).
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-auth";
import { isOwnerEmail, summarizeCommissions, type CommissionRow } from "@/lib/affiliates";
import { getServiceDb, NOT_READY } from "@/lib/affiliates-server";

type AffiliateRow = {
  user_id: string; status: string; full_name: string; channel_type: string; channel_url: string;
  audience_size: string | null; country: string; payout_method: string; payout_email: string;
  pitch: string | null; applied_at: string; decided_at: string | null; decision_note: string | null;
};

async function owner(req: NextRequest) {
  const { user, error } = await requireAuth(req);
  if (error) return { error };
  if (!isOwnerEmail(user.email)) return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  const db = getServiceDb();
  if (!db) return { error: NextResponse.json(NOT_READY, { status: 503 }) };
  return { db };
}

export async function GET(req: NextRequest) {
  const o = await owner(req);
  if (o.error) return o.error;
  const db = o.db!;

  const apps = await db.from("affiliates").select("*").order("applied_at", { ascending: false }).limit(500);
  if (apps.error) return NextResponse.json(NOT_READY, { status: 503 });
  const affiliates = (apps.data ?? []) as AffiliateRow[];
  const ids = affiliates.map(a => a.user_id);

  const [refs, comms] = ids.length
    ? await Promise.all([
        db.from("referrals").select("referrer_id, status").in("referrer_id", ids),
        db.from("affiliate_commissions").select("affiliate_user_id, currency, commission_minor, payable_at, payout_id").in("affiliate_user_id", ids),
      ])
    : [{ data: [] }, { data: [] }];

  const now = new Date();
  const result = affiliates.map(a => {
    const myRefs = ((refs.data ?? []) as { referrer_id: string; status: string }[]).filter(r => r.referrer_id === a.user_id);
    const myComms = ((comms.data ?? []) as (CommissionRow & { affiliate_user_id: string })[]).filter(c => c.affiliate_user_id === a.user_id);
    return {
      ...a,
      referred: myRefs.length,
      converted: myRefs.filter(r => r.status === "converted").length,
      totals: summarizeCommissions(myComms, now),
    };
  });
  return NextResponse.json({ affiliates: result });
}

export async function POST(req: NextRequest) {
  const o = await owner(req);
  if (o.error) return o.error;
  const db = o.db!;

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const action = body.action;
  const userId = typeof body.userId === "string" ? body.userId : "";
  if (!userId) return NextResponse.json({ error: "userId is required" }, { status: 400 });

  if (action === "approve" || action === "reject") {
    const note = typeof body.note === "string" ? body.note.slice(0, 500) : null;
    const { data, error } = await db.from("affiliates")
      .update({ status: action === "approve" ? "approved" : "rejected", decided_at: new Date().toISOString(), decision_note: note })
      .eq("user_id", userId)
      .select("user_id");
    if (error) return NextResponse.json({ error: "Could not update the application." }, { status: 500 });
    if (!data?.length) return NextResponse.json({ error: "Application not found" }, { status: 404 });

    await db.from("notifications").insert({
      user_id: userId,
      type: "affiliate_decision",
      title: action === "approve" ? "You're a SignToShip affiliate" : "Affiliate application update",
      message: action === "approve"
        ? "Your affiliate application was approved. Share your link from the Referrals page to start earning 25% for 12 months."
        : `Your affiliate application was not approved this time.${note ? ` ${note}` : ""}`,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "payout") {
    const currency = typeof body.currency === "string" ? body.currency.toUpperCase() : "";
    if (!currency) return NextResponse.json({ error: "currency is required" }, { status: 400 });
    const reference = typeof body.reference === "string" ? body.reference.slice(0, 200) : null;

    const aff = await db.from("affiliates").select("payout_method").eq("user_id", userId).maybeSingle();
    if (!aff.data) return NextResponse.json({ error: "Affiliate not found" }, { status: 404 });

    const due = await db.from("affiliate_commissions")
      .select("id, commission_minor")
      .eq("affiliate_user_id", userId)
      .eq("currency", currency)
      .is("payout_id", null)
      .lte("payable_at", new Date().toISOString());
    const rows = (due.data ?? []) as { id: string; commission_minor: number }[];
    const amount = rows.reduce((s, r) => s + r.commission_minor, 0);
    if (amount <= 0) return NextResponse.json({ error: "Nothing is payable in this currency." }, { status: 400 });

    const payout = await db.from("affiliate_payouts")
      .insert({ affiliate_user_id: userId, currency, amount_minor: amount, method: aff.data.payout_method, reference })
      .select("id")
      .single();
    if (payout.error) return NextResponse.json({ error: "Could not record the payout." }, { status: 500 });

    const { error } = await db.from("affiliate_commissions").update({ payout_id: payout.data.id }).in("id", rows.map(r => r.id));
    if (error) return NextResponse.json({ error: "Payout saved but commissions were not marked; contact support." }, { status: 500 });
    return NextResponse.json({ ok: true, amount_minor: amount, currency });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
