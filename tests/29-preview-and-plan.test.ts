import { describe, it, expect } from "vitest";
import { removePlaceholders, hasPlaceholder } from "../lib/preview-text";
import { parsePlanSelection, describePlanSelection, subscriptionPathFor } from "../lib/plan-selection";

describe("removePlaceholders", () => {
  it("turns the placeholders the testing agent saw into plain wording", () => {
    const raw = "I will plan delivery within the [timeline] and align with your allocated budget of [fee].";
    expect(removePlaceholders(raw)).toBe("I will plan delivery within the agreed timeline and align with your allocated budget of the agreed amount.");
  });

  it("does not double the article", () => {
    expect(removePlaceholders("within the [timeline]")).toBe("within the agreed timeline");
    expect(removePlaceholders("The [fee] applies")).toBe("The agreed amount applies");
    expect(removePlaceholders("within [timeline]")).toBe("within the agreed timeline");
  });

  it("is case and spacing tolerant", () => {
    expect(removePlaceholders("Total: [Fee] by [ Deadline ]")).toBe("Total: the agreed amount by the agreed timeline");
    expect(removePlaceholders("Hi [Client Name]")).toBe("Hi your team");
  });

  it("drops the brackets from unknown short placeholders", () => {
    expect(removePlaceholders("Using [Stripe Checkout] for payment")).toBe("Using stripe checkout for payment");
  });

  it("leaves real text, longer brackets and numbers alone", () => {
    const t = "Budget 1500 USD in 3 weeks [see attached brief for the full list of requirements and constraints] done.";
    expect(removePlaceholders(t)).toBe(t);
    expect(removePlaceholders("Items [1] and [2]")).toBe("Items [1] and [2]");
  });

  it("handles several placeholders and empty input", () => {
    expect(removePlaceholders("[fee] [fee] [timeline]")).toBe("the agreed amount the agreed amount the agreed timeline");
    expect(removePlaceholders("")).toBe("");
  });

  it("hasPlaceholder detects what removePlaceholders would change", () => {
    expect(hasPlaceholder("within the [timeline]")).toBe(true);
    expect(hasPlaceholder("within 3 weeks")).toBe(false);
    expect(hasPlaceholder(removePlaceholders("within the [timeline]"))).toBe(false);
  });

  it("never leaves a bracket placeholder behind", () => {
    const out = removePlaceholders("A [fee], B [timeline], C [client name], D [scope], E [x].");
    expect(hasPlaceholder(out)).toBe(false);
  });
});

describe("plan selection from the pricing page link", () => {
  it("reads a paid plan and billing period", () => {
    expect(parsePlanSelection("?plan=business&period=yearly")).toEqual({ plan: "business", period: "yearly" });
    expect(parsePlanSelection("?plan=pro&period=monthly")).toEqual({ plan: "pro", period: "monthly" });
  });

  it("defaults the period to monthly when it is missing or unknown", () => {
    expect(parsePlanSelection("?plan=pro")).toEqual({ plan: "pro", period: "monthly" });
    expect(parsePlanSelection("?plan=pro&period=weekly")).toEqual({ plan: "pro", period: "monthly" });
  });

  it("ignores free, unknown or missing plans", () => {
    expect(parsePlanSelection("?plan=free&period=yearly")).toBeNull();
    expect(parsePlanSelection("?plan=enterprise")).toBeNull();
    expect(parsePlanSelection("?plan=")).toBeNull();
    expect(parsePlanSelection("")).toBeNull();
    expect(parsePlanSelection("?plan=<script>")).toBeNull();
  });

  it("describes the plan with the real prices", () => {
    expect(describePlanSelection({ plan: "business", period: "yearly" })).toEqual({ name: "Business", price: "$22/mo", billed: "billed $264 a year" });
    expect(describePlanSelection({ plan: "business", period: "monthly" })).toEqual({ name: "Business", price: "$29/mo", billed: "billed monthly" });
    expect(describePlanSelection({ plan: "pro", period: "yearly" })).toEqual({ name: "Pro", price: "$9/mo", billed: "billed $108 a year" });
  });

  it("builds the post-sign-up destination", () => {
    expect(subscriptionPathFor({ plan: "business", period: "yearly" })).toBe("/subscription?plan=business&period=yearly");
  });
});
