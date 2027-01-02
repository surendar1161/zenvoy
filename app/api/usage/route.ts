import { requireAuth } from "@/lib/api-auth";
import { NextRequest, NextResponse } from "next/server";
import { getPlanAndTrial } from "@/lib/plan-limit";
import { getUserUsage } from "@/lib/usage";

export async function GET(req: NextRequest) {
  const { user, db, error } = await requireAuth(req);
  if (error) return error;

  try {
    const { plan, trialEndsAt } = await getPlanAndTrial(db, user.id);
    return NextResponse.json(await getUserUsage(db, user.id, plan, trialEndsAt));
  } catch (err) {
    console.error("[usage]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not load your usage. Please try again." }, { status: 503 });
  }
}
