import { NextRequest, NextResponse } from "next/server";
import { createClient as createAdmin } from "@supabase/supabase-js";
import { requireAuth } from "@/lib/api-auth";
import { createClient } from "@/lib/supabase/server";
import { getOrCreateReferralCode, summarizeReferrals, type ReferralRow } from "@/lib/referrals";
import { summarizeCommissions, type CommissionRow } from "@/lib/affiliates";

/**
 * GET  /api/referrals  the signed-in user's code (if they have one), their referrals, and their
 *                      affiliate application and commission totals (null if update-33 is not applied).
 * POST /api/referrals  creates the user's code the first time and returns it.
 *
 * Reads go through the user's own session so row-level security applies. Creating the code uses the
 * service role because it writes to profiles; the caller is verified first and only their own row is touched.
 * Referred people are never exposed: only status and dates.
 */

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth(req);
  if (error) return error;

  const db = await createClient();
  const profile = await db.from("profiles").select("referral_code").eq("id", user.id).maybeSingle();
  if (profile.error) {
    return NextResponse.json({ error: "Referrals are not available yet." }, { status: 503 });
  }

  const { data } = await db.from("referrals")
    .select("id, status, created_at, converted_at, payout_status")
    .eq("referrer_id", user.id)
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = (data ?? []) as ReferralRow[];

  // Affiliate program (update-33). Missing tables mean the program is not switched on yet.
  type AffiliateApp = { status: string; applied_at: string; decision_note: string | null };
  const app = await db.from("affiliates").select("status, applied_at, decision_note").eq("user_id", user.id).maybeSingle();
  const affiliateReady = !app.error;
  const affiliate = affiliateReady ? ((app.data as AffiliateApp | null) ?? null) : null;

  type Commission = CommissionRow & { id: string; kind: string; occurred_at: string };
  let commissions: Commission[] = [];
  if (affiliateReady && affiliate?.status === "approved") {
    const c = await db.from("affiliate_commissions")
      .select("id, kind, currency, commission_minor, occurred_at, payable_at, payout_id")
      .eq("affiliate_user_id", user.id)
      .order("occurred_at", { ascending: false })
      .limit(500);
    commissions = (c.data ?? []) as Commission[];
  }

  return NextResponse.json({
    code: (profile.data?.referral_code as string | null) ?? null,
    counts: summarizeReferrals(rows),
    referrals: rows,
    affiliateReady,
    affiliate,
    totals: summarizeCommissions(commissions),
    commissions: commissions.slice(0, 100),
  });
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth(req);
  if (error) return error;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Referrals are not available yet." }, { status: 503 });

  const admin = createAdmin(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const code = await getOrCreateReferralCode(admin, user.id);
  if (!code) return NextResponse.json({ error: "Referrals are not available yet." }, { status: 503 });

  return NextResponse.json({ code });
}
