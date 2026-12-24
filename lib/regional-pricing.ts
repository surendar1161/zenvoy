/**
 * Region-based pricing.
 *
 * USD stays the base price (lib/plans.ts). A visitor in a region listed in REGION_PRICES sees
 * that region's local price instead, but only when it can actually be billed:
 *   - in production, every Chargebee price point for the region must be configured
 *     (CHARGEBEE_<PLAN>_<PERIOD>_PLAN_ID_<REGION>, for example CHARGEBEE_PRO_MONTHLY_PLAN_ID_IN);
 *   - otherwise the visitor sees USD. We never show a price we cannot charge.
 *
 * The country comes from the server (x-vercel-ip-country) at both display time and checkout.
 * The browser never tells the server which region to use, so a client cannot pick a cheaper tier.
 *
 * The local amounts below are a starting proposal and need the owner's sign-off before launch.
 */

import { getPlan } from "./plans";
import type { BillingPeriod, Plan } from "./plans";

export type PaidPlan = Exclude<Plan, "free">;
export type RegionCode = "default" | "IN";

export interface RegionalPlanPrice {
  /** Price per month when billed monthly, in the region's currency. */
  monthly: number;
  /** Price per month when billed yearly. */
  yearly: number;
  /** Total charged once a year. */
  yearlyTotal: number;
}

export interface RegionConfig {
  id: RegionCode;
  currency: string;
  /** Locale used to format amounts, for example en-IN groups digits as 1,00,000. */
  locale: string;
  /** ISO 3166-1 alpha-2 country codes served by this region. */
  countries: string[];
  prices: Record<PaidPlan, RegionalPlanPrice>;
}

/** Regions that differ from the USD default. Add a region by adding one entry. */
export const REGION_PRICES: Record<Exclude<RegionCode, "default">, RegionConfig> = {
  IN: {
    id: "IN",
    currency: "INR",
    locale: "en-IN",
    countries: ["IN"],
    prices: {
      pro: { monthly: 599, yearly: 449, yearlyTotal: 5388 },
      business: { monthly: 1499, yearly: 1099, yearlyTotal: 13188 },
    },
  },
};

const PLAN_PERIODS: Array<[PaidPlan, BillingPeriod]> = [
  ["pro", "monthly"],
  ["pro", "yearly"],
  ["business", "monthly"],
  ["business", "yearly"],
];

type Env = Record<string, string | undefined>;

/** Maps an ISO country code to a pricing region. Unknown or missing countries get the USD default. */
export function regionForCountry(country: string | null | undefined): RegionCode {
  const code = (country ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return "default";
  for (const region of Object.values(REGION_PRICES)) {
    if (region.countries.includes(code)) return region.id;
  }
  return "default";
}

/** Name of the env var that holds the Chargebee price point id for a plan, period and region. */
export function regionalPlanEnvKey(plan: PaidPlan, period: BillingPeriod, region: Exclude<RegionCode, "default">): string {
  return `CHARGEBEE_${plan.toUpperCase()}_${period.toUpperCase()}_PLAN_ID_${region}`;
}

/** The region's Chargebee price point id, or undefined when it is not configured. */
export function resolveRegionalPlanId(
  plan: Plan,
  period: BillingPeriod,
  region: RegionCode,
  env: Env,
): string | undefined {
  if (plan === "free" || region === "default") return undefined;
  const value = env[regionalPlanEnvKey(plan, period, region)];
  return value && value.trim() !== "" ? value.trim() : undefined;
}

/**
 * Whether a region's prices can be shown and charged. Production needs all four price points;
 * development and test treat every region as billable so the display can be tried locally.
 */
export function isRegionBillable(region: RegionCode, env: Env, nodeEnv: string | undefined): boolean {
  if (region === "default") return true;
  if (nodeEnv !== "production") return true;
  return PLAN_PERIODS.every(([plan, period]) => !!resolveRegionalPlanId(plan, period, region, env));
}

export interface ResolveRegionInput {
  country: string | null | undefined;
  env: Env;
  nodeEnv: string | undefined;
}

/** The region whose prices to use: the country's region when billable, otherwise the USD default. */
export function effectiveRegion({ country, env, nodeEnv }: ResolveRegionInput): RegionCode {
  const region = regionForCountry(country);
  return isRegionBillable(region, env, nodeEnv) ? region : "default";
}

export interface PlanPrice extends RegionalPlanPrice {
  currency: string;
  locale: string;
}

/** Prices for a plan in a region. The free plan is always zero. */
export function priceFor(plan: Plan, region: RegionCode): PlanPrice {
  const config = region === "default" ? null : REGION_PRICES[region];
  const currency = config?.currency ?? "USD";
  const locale = config?.locale ?? "en-US";
  if (plan === "free") return { monthly: 0, yearly: 0, yearlyTotal: 0, currency, locale };
  if (config) return { ...config.prices[plan], currency, locale };
  const base = getPlan(plan);
  return { monthly: base.monthlyPrice, yearly: base.yearlyPrice, yearlyTotal: base.yearlyTotal, currency, locale };
}

/** Formats a whole-number amount in the given currency, for example $12 or ₹599. */
export function formatMoney(amount: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

/** The currency's symbol in the given locale, for example $ or ₹. */
export function currencySymbol(currency: string, locale: string): string {
  const parts = new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).formatToParts(0);
  return parts.find((p) => p.type === "currency")?.value ?? currency;
}

export interface RegionalPricingPayload {
  country: string | null;
  region: RegionCode;
  currency: string;
  locale: string;
  prices: Record<Plan, RegionalPlanPrice>;
}

/** The JSON the /api/region route returns and the client hook consumes. */
export function regionalPricingPayload(country: string | null, region: RegionCode): RegionalPricingPayload {
  const plans: Plan[] = ["free", "pro", "business"];
  const { currency, locale } = priceFor("free", region);
  const prices = Object.fromEntries(
    plans.map((plan) => {
      const { monthly, yearly, yearlyTotal } = priceFor(plan, region);
      return [plan, { monthly, yearly, yearlyTotal }];
    }),
  ) as Record<Plan, RegionalPlanPrice>;
  return { country, region, currency, locale, prices };
}
