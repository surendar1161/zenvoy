/**
 * Tests for the visual project plan in proposals: input validation and layout
 * (lib/proposal-plan.ts) and real rendering through the vendored Archify renderer
 * (lib/proposal-plan-render.ts). No network or database.
 */
import { describe, it, expect } from "vitest";
import {
  PLAN_LIMITS,
  buildPlanWorkflow,
  cleanText,
  formatPlanAmount,
  nodeWidthFor,
  normalizePlanInput,
  planInputFromMilestones,
  textWidthUnits,
  type PlanInput,
} from "../lib/proposal-plan";
import { PLAN_FONT_STACK, planCacheKey, renderPlanSvg, restyleSvg } from "../lib/proposal-plan-render";

const THREE: PlanInput = {
  title: "Shopify redesign for Sarah Chen",
  totalBudget: 8000,
  currency: "USD",
  milestones: [
    { name: "Kick-off", description: "Deposit to begin work", percentage: 30, dueLabel: "Day 1" },
    { name: "Design approved", description: "Wireframes and UI", percentage: 40, dueLabel: "Week 3" },
    { name: "Launch", description: "Go live and handover", percentage: 30, dueLabel: "Week 6" },
  ],
};

function ok(raw: unknown): PlanInput {
  const r = normalizePlanInput(raw);
  if (!r.ok) throw new Error(`expected ok, got: ${r.error}`);
  return r.value;
}

describe("cleanText", () => {
  it("trims, collapses whitespace and strips control characters", () => {
    expect(cleanText("  Kick\n\toff\u0000 ", 50)).toBe("Kick off");
  });

  it("cuts long text with an ellipsis at the limit", () => {
    const out = cleanText("a".repeat(40), 10);
    expect(out).toHaveLength(10);
    expect(out.endsWith("…")).toBe(true);
  });

  it("turns non-strings into an empty string", () => {
    expect(cleanText(42, 10)).toBe("");
    expect(cleanText(null, 10)).toBe("");
  });
});

describe("normalizePlanInput", () => {
  it("accepts a normal three-milestone plan", () => {
    const v = ok(THREE);
    expect(v.milestones).toHaveLength(3);
    expect(v.totalBudget).toBe(8000);
    expect(v.currency).toBe("USD");
  });

  it("rejects bodies that are not objects or have no milestones array", () => {
    expect(normalizePlanInput(null).ok).toBe(false);
    expect(normalizePlanInput("x").ok).toBe(false);
    expect(normalizePlanInput({ milestones: "nope" }).ok).toBe(false);
  });

  it("rejects zero or more than four milestones", () => {
    expect(normalizePlanInput({ milestones: [] }).ok).toBe(false);
    const five = Array.from({ length: 5 }, () => ({ name: "x", percentage: 20 }));
    expect(normalizePlanInput({ milestones: five }).ok).toBe(false);
  });

  it("rejects a milestone that is not an object", () => {
    expect(normalizePlanInput({ milestones: ["x"] }).ok).toBe(false);
  });

  it("clamps percentages to 0–100 and treats junk as 0", () => {
    const v = ok({ milestones: [{ percentage: 150 }, { percentage: -5 }, { percentage: "abc" }, { percentage: 33.6 }] });
    expect(v.milestones.map(m => m.percentage)).toEqual([100, 0, 0, 34]);
  });

  it("clamps the budget and defaults missing values", () => {
    expect(ok({ milestones: [{}], totalBudget: -10 }).totalBudget).toBe(0);
    expect(ok({ milestones: [{}], totalBudget: 1e15 }).totalBudget).toBe(PLAN_LIMITS.maxBudget);
    const v = ok({ milestones: [{}] });
    expect(v.title).toBe("Project plan");
    expect(v.currency).toBe("USD");
  });

  it("cuts long names and keeps only safe currency characters", () => {
    const v = ok({ currency: "<b>€", milestones: [{ name: "N".repeat(100) }] });
    expect(v.milestones[0].name.length).toBe(PLAN_LIMITS.name);
    expect(v.currency).toBe("b€");
  });
});

describe("planInputFromMilestones", () => {
  it("drops the app-only fields (id, paymentLink) and validates", () => {
    const r = planInputFromMilestones(
      [{ id: "m1", name: "Kick-off", description: "", percentage: 50, dueLabel: "Day 1", paymentLink: "https://pay" }, { id: "m2", name: "Final", description: "", percentage: 50, dueLabel: "" }],
      1000,
      "USD",
      "Site",
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(Object.keys(r.value.milestones[0]).sort()).toEqual(["description", "dueLabel", "name", "percentage"]);
  });
});

describe("formatPlanAmount", () => {
  it("rounds to whole units with grouping", () => {
    expect(formatPlanAmount("USD", 8000, 30)).toBe("USD 2,400");
    expect(formatPlanAmount("INR", 99999, 33)).toBe("INR 33,000");
  });
});

describe("buildPlanWorkflow", () => {
  const wf = buildPlanWorkflow(THREE);

  it("has a Project lane and a Payments lane and hides the legend", () => {
    expect(wf.lanes.map(l => l.label)).toEqual(["Project", "Payments"]);
    expect(wf.meta.legend.mode).toBe("hidden");
    expect(wf.meta.visual_preset).toBe("classic");
  });

  it("runs start → each milestone → delivered along the main path", () => {
    expect(wf.mainPath).toEqual(["start", "m1", "m2", "m3", "done"]);
    const done = wf.nodes.find(n => n.id === "done")!;
    expect(done.col).toBe(4);
  });

  it("puts each payment under its milestone with the amount and share", () => {
    const pay2 = wf.nodes.find(n => n.id === "pay2")!;
    expect(pay2.lane).toBe("pay");
    expect(pay2.col).toBe(2);
    expect(pay2.label).toBe("USD 3,200");
    expect(pay2.sublabel).toBe("40% of total");
    expect(wf.edges).toContainEqual({ id: "e_m2_pay2", from: "m2", to: "pay2" });
  });

  it("labels each phase with the due label, or a stage number when it is blank", () => {
    const wf2 = buildPlanWorkflow({ ...THREE, milestones: [{ ...THREE.milestones[0], dueLabel: "" }] });
    expect(wf.phases.map(p => p.label)).toEqual(["Day 1", "Week 3", "Week 6"]);
    expect(wf2.phases[0].label).toBe("Stage 1");
  });

  it("shows percentages instead of amounts when there is no budget", () => {
    const wf0 = buildPlanWorkflow({ ...THREE, totalBudget: 0 });
    expect(wf0.nodes.find(n => n.id === "pay1")!.label).toBe("30% payment");
  });

  it("names blank milestones and omits empty descriptions", () => {
    const wfb = buildPlanWorkflow({ ...THREE, milestones: [{ name: "", description: "", percentage: 100, dueLabel: "" }] });
    const m1 = wfb.nodes.find(n => n.id === "m1")!;
    expect(m1.label).toBe("Milestone 1");
    expect(m1).not.toHaveProperty("sublabel");
  });

  it("is deterministic, so equal input gives an equal cache key", () => {
    expect(planCacheKey(buildPlanWorkflow(THREE))).toBe(planCacheKey(buildPlanWorkflow(structuredClone(THREE))));
    expect(planCacheKey(buildPlanWorkflow(THREE))).not.toBe(planCacheKey(buildPlanWorkflow({ ...THREE, totalBudget: 9000 })));
  });
});

describe("nodeWidthFor", () => {
  it("keeps short text at the 150 px minimum", () => {
    expect(nodeWidthFor("Kick-off", "Deposit")).toBe(150);
  });

  it("widens the box for a long label or sublabel", () => {
    expect(nodeWidthFor("N".repeat(26))).toBeGreaterThanOrEqual(26 * 6.8 - 6);
    expect(nodeWidthFor("x", "y".repeat(60))).toBeGreaterThanOrEqual(60 * 3.6 + 8);
  });

  it("counts wide characters (CJK, emoji) as two units", () => {
    expect(textWidthUnits("ab")).toBe(2);
    expect(textWidthUnits("設計")).toBe(4);
  });
});

describe("restyleSvg", () => {
  it("replaces the monospace font with the sans-serif stack", () => {
    const out = restyleSvg(`<style>/*\nJetBrains Mono subsets\n*/@font-face{font-family:'JetBrains Mono';src:url(data:font/woff2;base64,AAA)}text{font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;}</style><text style="font-family:'JetBrains Mono'">x</text>`);
    expect(out).not.toContain("JetBrains Mono");
    expect(out).not.toContain("@font-face");
    expect(out).toContain(PLAN_FONT_STACK);
  });
});

// Real renders through vendor/archify (spawns Node; about 0.3 s each).
describe("renderPlanSvg (Archify)", () => {
  it("renders a valid SVG with every milestone, amount and phase", async () => {
    const svg = await renderPlanSvg(buildPlanWorkflow(THREE));
    expect(svg.startsWith("<svg") || svg.startsWith("<?xml")).toBe(true);
    for (const text of ["Proposal signed", "Kick-off", "Design approved", "Launch", "USD 2,400", "USD 3,200", "Week 3", "Project delivered"]) {
      expect(svg, text).toContain(text);
    }
    // The name survives only in the third-party licence notices, which must stay.
    expect(svg).not.toMatch(/font-family[^;"}]*JetBrains/);
    expect(svg).not.toContain("@font-face");
    expect(svg).not.toMatch(/<script/i);
    expect(svg.length).toBeLessThan(120_000);
  });

  it("renders the longest allowed names, including wide characters", async () => {
    const long = ok({
      totalBudget: 999_999_999,
      milestones: [
        { name: "W".repeat(40), description: "D".repeat(60), percentage: 50, dueLabel: "Q".repeat(40) },
        { name: "設計".repeat(20), description: "開発".repeat(30), percentage: 50, dueLabel: "第3週" },
      ],
    });
    const svg = await renderPlanSvg(buildPlanWorkflow(long));
    expect(svg).toContain("USD 500,000,000");
  });

  it("renders the smallest (1) and largest (4) plans", async () => {
    const one = await renderPlanSvg(buildPlanWorkflow(ok({ milestones: [{ name: "Whole project", percentage: 100, dueLabel: "On delivery" }], totalBudget: 500 })));
    expect(one).toContain("Whole project");
    const four = ok({
      totalBudget: 12000,
      currency: "EUR",
      milestones: [1, 2, 3, 4].map(i => ({ name: `Stage ${i} work`, description: "x".repeat(60), percentage: 25, dueLabel: `Week ${i * 2}` })),
    });
    const svg = await renderPlanSvg(buildPlanWorkflow(four));
    expect(svg).toContain("EUR 3,000");
    expect(svg).toContain("Week 8");
  });

  it("escapes markup in milestone text instead of injecting it", async () => {
    const evil = ok({ milestones: [{ name: `<script>alert(1)</script>`, description: `"><img src=x onerror=alert(1)>`, percentage: 100, dueLabel: "A & B" }] });
    const svg = await renderPlanSvg(buildPlanWorkflow(evil));
    // Markup arrives only as escaped text: no live tag, no attribute break-out.
    expect(svg).not.toMatch(/<script/i);
    expect(svg).not.toMatch(/<img/i);
    // With attribute values and text removed, only tag and attribute names remain.
    const markupOnly = svg.replace(/"[^"]*"/g, '""').replace(/>[^<]*</g, "><");
    expect(markupOnly).not.toMatch(/onerror/i);
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).toContain("&amp;");
  });

  it("returns the cached SVG for the same plan", async () => {
    const wf = buildPlanWorkflow(THREE);
    const t0 = Date.now();
    const a = await renderPlanSvg(wf);
    const b = await renderPlanSvg(structuredClone(wf));
    expect(b).toBe(a);
    expect(Date.now() - t0).toBeLessThan(100);
  });
});
