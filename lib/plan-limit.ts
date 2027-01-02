import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getPlan, type Plan } from "@/lib/plans";
import { getUserUsage, isAtLimit } from "@/lib/usage";

/** Reads the plan and trial end for one user. Throws when the database cannot be read. */
export async function getPlanAndTrial(db: SupabaseClient, userId: string) {
  const [sub, profile] = await Promise.all([
    db.from("subscriptions").select("plan").eq("user_id", userId).maybeSingle(),
    db.from("profiles").select("trial_ends_at").eq("id", userId).maybeSingle(),
  ]);
  const failed = sub.error ?? profile.error;
  if (failed) throw new Error(failed.message);
  return {
    plan: (sub.data?.plan ?? "free") as Plan,
    trialEndsAt: (profile.data?.trial_ends_at ?? null) as string | null,
  };
}

/**
 * Returns a 403 when the user has used this month's proposals or contracts, or null when they may continue.
 *
 * The message names no price and no link, because the mobile app shows it and the app stores
 * restrict both. The website adds its own upgrade hint (lib/generation-error.ts).
 * If the plan cannot be read the request is allowed and logged: stopping a paying customer is worse
 * than one extra draft.
 */
export async function planLimitResponse(db: SupabaseClient, userId: string, kind: "proposals" | "contracts") {
  try {
    const { plan, trialEndsAt } = await getPlanAndTrial(db, userId);
    const item = (await getUserUsage(db, userId, plan, trialEndsAt))[kind];
    if (!isAtLimit(item)) return null;
    return NextResponse.json(
      { error: `You have used all ${item.limit} ${kind} included in the ${getPlan(plan).name} plan this month.`, code: "plan_limit" },
      { status: 403 },
    );
  } catch (err) {
    console.error("[plan-limit] could not read the plan, allowing the request:", err instanceof Error ? err.message : err);
    return null;
  }
}
