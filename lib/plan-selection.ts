import { getPlan } from "./plans";

/**
 * The plan a visitor picked on the pricing page, carried to sign-up as `?plan=...&period=...`.
 * Only paid plans are valid. Anything else is ignored, so a crafted link cannot show a made-up plan.
 */

export type PlanSelection = { plan: "pro" | "business"; period: "monthly" | "yearly" };

export function parsePlanSelection(search: string): PlanSelection | null {
  const params = new URLSearchParams(search);
  const plan = params.get("plan");
  if (plan !== "pro" && plan !== "business") return null;
  return { plan, period: params.get("period") === "yearly" ? "yearly" : "monthly" };
}

export function describePlanSelection(sel: PlanSelection): { name: string; price: string; billed: string } {
  const p = getPlan(sel.plan);
  return sel.period === "yearly"
    ? { name: p.name, price: `$${p.yearlyPrice}/mo`, billed: `billed $${p.yearlyTotal} a year` }
    : { name: p.name, price: `$${p.monthlyPrice}/mo`, billed: "billed monthly" };
}

/** Where a new account should land so the choice is not lost: the Subscription page, preselected. */
export function subscriptionPathFor(sel: PlanSelection): string {
  return `/subscription?plan=${sel.plan}&period=${sel.period}`;
}
