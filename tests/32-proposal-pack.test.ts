/**
 * Unit tests for lib/proposal-pack.ts: the pack must contain exactly what the
 * home page lead magnet promises (5 templates, 12 checks, a pricing worksheet,
 * 5 follow-ups) and must not quote invented market prices.
 */
import { describe, expect, it } from "vitest";
import {
  PACK_PATH, PACK_TEMPLATES, PACK_CHECKLIST, PACK_PRICING_STEPS, PACK_FOLLOW_UPS,
} from "../lib/proposal-pack";

describe("client proposal pack", () => {
  it("matches the counts promised on the home page", () => {
    expect(PACK_TEMPLATES).toHaveLength(5);
    expect(PACK_CHECKLIST).toHaveLength(12);
    expect(PACK_FOLLOW_UPS).toHaveLength(5);
    expect(PACK_PRICING_STEPS.length).toBeGreaterThanOrEqual(3);
  });

  it("gives every template a unique id and real sections", () => {
    const ids = new Set(PACK_TEMPLATES.map(t => t.id));
    expect(ids.size).toBe(PACK_TEMPLATES.length);
    for (const t of PACK_TEMPLATES) {
      expect(t.sections.length).toBeGreaterThanOrEqual(4);
      for (const s of t.sections) expect(s.body.trim().length).toBeGreaterThan(20);
    }
  });

  it("never states a currency amount, so no invented market rates", () => {
    const text = JSON.stringify([PACK_TEMPLATES, PACK_CHECKLIST, PACK_PRICING_STEPS, PACK_FOLLOW_UPS]);
    expect(text).not.toMatch(/[$£€₹]\s?\d/);
  });

  it("lives at a public path outside the signed-in app", () => {
    expect(PACK_PATH).toBe("/resources/proposal-pack");
  });
});
