import { describe, it, expect } from "vitest";
import {
  REGION_PRICES,
  currencySymbol,
  effectiveRegion,
  formatMoney,
  isRegionBillable,
  priceFor,
  regionForCountry,
  regionalPlanEnvKey,
  regionalPricingPayload,
  resolveRegionalPlanId,
} from "../lib/regional-pricing";
import { getPlan } from "../lib/plans";

const ALL_IN_IDS = {
  CHARGEBEE_PRO_MONTHLY_PLAN_ID_IN: "pro-monthly-inr",
  CHARGEBEE_PRO_YEARLY_PLAN_ID_IN: "pro-yearly-inr",
  CHARGEBEE_BUSINESS_MONTHLY_PLAN_ID_IN: "business-monthly-inr",
  CHARGEBEE_BUSINESS_YEARLY_PLAN_ID_IN: "business-yearly-inr",
};

describe("regionForCountry", () => {
  it("maps India to its own region, ignoring case and spaces", () => {
    expect(regionForCountry("IN")).toBe("IN");
    expect(regionForCountry(" in ")).toBe("IN");
  });
  it("keeps the US, UAE, UK and everything else on the USD default", () => {
    for (const c of ["US", "AE", "GB", "DE", "BR"]) expect(regionForCountry(c)).toBe("default");
  });
  it("falls back to the default for a missing or malformed country", () => {
    for (const c of [null, undefined, "", "X", "USA", "1N", "<script>"]) expect(regionForCountry(c)).toBe("default");
  });
});

describe("priceFor", () => {
  it("uses the base USD prices from plans.ts for the default region", () => {
    const pro = getPlan("pro");
    expect(priceFor("pro", "default")).toEqual({
      monthly: pro.monthlyPrice, yearly: pro.yearlyPrice, yearlyTotal: pro.yearlyTotal, currency: "USD", locale: "en-US",
    });
  });
  it("returns the regional table for India", () => {
    expect(priceFor("pro", "IN")).toMatchObject({ monthly: 599, yearly: 449, yearlyTotal: 5388, currency: "INR" });
    expect(priceFor("business", "IN")).toMatchObject({ monthly: 1499, yearly: 1099, yearlyTotal: 13188, currency: "INR" });
  });
  it("keeps the free plan at zero in every region, in that region's currency", () => {
    expect(priceFor("free", "default")).toMatchObject({ monthly: 0, yearly: 0, yearlyTotal: 0, currency: "USD" });
    expect(priceFor("free", "IN")).toMatchObject({ monthly: 0, yearly: 0, yearlyTotal: 0, currency: "INR" });
  });
  it("keeps every regional price internally consistent", () => {
    for (const region of Object.values(REGION_PRICES)) {
      for (const plan of ["pro", "business"] as const) {
        const p = region.prices[plan];
        expect(p.yearlyTotal).toBe(p.yearly * 12);
        expect(p.yearly).toBeLessThan(p.monthly);
      }
      expect(region.prices.business.monthly).toBeGreaterThan(region.prices.pro.monthly);
    }
  });
});

describe("formatMoney and currencySymbol", () => {
  it("formats whole amounts with no decimals", () => {
    expect(formatMoney(12, "USD", "en-US")).toBe("$12");
    expect(formatMoney(0, "USD", "en-US")).toBe("$0");
    expect(formatMoney(599, "INR", "en-IN")).toBe("₹599");
  });
  it("uses Indian digit grouping for large rupee amounts", () => {
    expect(formatMoney(13188, "INR", "en-IN")).toBe("₹13,188");
    expect(formatMoney(135000, "INR", "en-IN")).toBe("₹1,35,000");
  });
  it("returns the bare symbol", () => {
    expect(currencySymbol("USD", "en-US")).toBe("$");
    expect(currencySymbol("INR", "en-IN")).toBe("₹");
  });
});

describe("regionalPlanEnvKey and resolveRegionalPlanId", () => {
  it("builds the env var name from plan, period and region", () => {
    expect(regionalPlanEnvKey("pro", "monthly", "IN")).toBe("CHARGEBEE_PRO_MONTHLY_PLAN_ID_IN");
    expect(regionalPlanEnvKey("business", "yearly", "IN")).toBe("CHARGEBEE_BUSINESS_YEARLY_PLAN_ID_IN");
  });
  it("returns the configured id, trimmed", () => {
    expect(resolveRegionalPlanId("pro", "monthly", "IN", { CHARGEBEE_PRO_MONTHLY_PLAN_ID_IN: " pro-monthly-inr " })).toBe("pro-monthly-inr");
  });
  it("returns undefined, never a USD id, when the regional id is missing or blank", () => {
    expect(resolveRegionalPlanId("pro", "monthly", "IN", {})).toBeUndefined();
    expect(resolveRegionalPlanId("pro", "monthly", "IN", { CHARGEBEE_PRO_MONTHLY_PLAN_ID_IN: "  " })).toBeUndefined();
  });
  it("has no regional id for the free plan or the default region", () => {
    expect(resolveRegionalPlanId("free", "monthly", "IN", ALL_IN_IDS)).toBeUndefined();
    expect(resolveRegionalPlanId("pro", "monthly", "default", ALL_IN_IDS)).toBeUndefined();
  });
});

describe("isRegionBillable and effectiveRegion", () => {
  it("always bills the default region", () => {
    expect(isRegionBillable("default", {}, "production")).toBe(true);
  });
  it("needs all four price points in production", () => {
    expect(isRegionBillable("IN", {}, "production")).toBe(false);
    const { CHARGEBEE_BUSINESS_YEARLY_PLAN_ID_IN: _omit, ...three } = ALL_IN_IDS;
    expect(isRegionBillable("IN", three, "production")).toBe(false);
    expect(isRegionBillable("IN", ALL_IN_IDS, "production")).toBe(true);
  });
  it("lets every region be tried in development and test", () => {
    expect(isRegionBillable("IN", {}, "development")).toBe(true);
    expect(isRegionBillable("IN", {}, "test")).toBe(true);
  });
  it("shows USD to an Indian visitor in production until the price points exist", () => {
    expect(effectiveRegion({ country: "IN", env: {}, nodeEnv: "production" })).toBe("default");
    expect(effectiveRegion({ country: "IN", env: ALL_IN_IDS, nodeEnv: "production" })).toBe("IN");
  });
  it("keeps US and UAE visitors on USD in every environment", () => {
    for (const nodeEnv of ["production", "development"]) {
      expect(effectiveRegion({ country: "US", env: ALL_IN_IDS, nodeEnv })).toBe("default");
      expect(effectiveRegion({ country: "AE", env: ALL_IN_IDS, nodeEnv })).toBe("default");
    }
  });
});

describe("regionalPricingPayload", () => {
  it("returns every plan's prices plus the currency", () => {
    const usd = regionalPricingPayload("US", "default");
    expect(usd).toMatchObject({ country: "US", region: "default", currency: "USD", locale: "en-US" });
    expect(usd.prices.pro.monthly).toBe(getPlan("pro").monthlyPrice);
    expect(Object.keys(usd.prices).sort()).toEqual(["business", "free", "pro"]);

    const inr = regionalPricingPayload("IN", "IN");
    expect(inr).toMatchObject({ region: "IN", currency: "INR", locale: "en-IN" });
    expect(inr.prices.pro).toEqual({ monthly: 599, yearly: 449, yearlyTotal: 5388 });
    expect(inr.prices.free).toEqual({ monthly: 0, yearly: 0, yearlyTotal: 0 });
  });
});
