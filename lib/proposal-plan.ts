/**
 * Visual project plan for proposals: turns a proposal's payment milestones into an Archify
 * workflow diagram (vendor/archify, Apache-2.0) that clients see above the payment schedule.
 *
 * This module is pure (no I/O) so it can be unit tested and shared by the API route and the
 * client. Rendering lives in lib/proposal-plan-render.ts (server only).
 *
 * Layout: one "Project" lane with a start step, one step per milestone and a finish step,
 * and a "Payments" lane with the payment due at each milestone. Each milestone gets its own
 * column and a phase label taken from its due label ("Week 3").
 */

import type { Milestone } from "@/lib/types";

/** Milestone limits match the editor (components/MilestoneBuilder.tsx). */
export const PLAN_MIN_MILESTONES = 1;
export const PLAN_MAX_MILESTONES = 4;

/** Text limits keep node boxes readable and bound the work the renderer does. */
export const PLAN_LIMITS = {
  title: 70,
  name: 26,
  description: 34,
  dueLabel: 24,
  currency: 5,
  maxBudget: 1_000_000_000,
} as const;

/** The subset of a milestone the plan needs. */
export interface PlanMilestone {
  name: string;
  description: string;
  percentage: number;
  dueLabel: string;
}

/** Validated, trimmed input for one plan. */
export interface PlanInput {
  title: string;
  milestones: PlanMilestone[];
  totalBudget: number;
  currency: string;
}

export type PlanInputResult = { ok: true; value: PlanInput } | { ok: false; error: string };

/**
 * Collapses whitespace, strips control characters and cuts `value` to `max` characters,
 * ending with an ellipsis when cut. Non-strings become "".
 */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  // eslint-disable-next-line no-control-regex
  const flat = value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  return `${flat.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

/**
 * Validates untrusted input (an API body) into a PlanInput. Rejects anything that is not an
 * object with 1–4 milestones; clamps numbers and cuts text rather than failing on them.
 */
export function normalizePlanInput(raw: unknown): PlanInputResult {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Body must be a JSON object." };
  const body = raw as Record<string, unknown>;
  if (!Array.isArray(body.milestones)) return { ok: false, error: "milestones must be an array." };
  if (body.milestones.length < PLAN_MIN_MILESTONES || body.milestones.length > PLAN_MAX_MILESTONES) {
    return { ok: false, error: `A plan needs ${PLAN_MIN_MILESTONES} to ${PLAN_MAX_MILESTONES} milestones.` };
  }

  const milestones: PlanMilestone[] = [];
  for (const item of body.milestones) {
    if (!item || typeof item !== "object") return { ok: false, error: "Each milestone must be an object." };
    const m = item as Record<string, unknown>;
    const pct = Number(m.percentage);
    milestones.push({
      name: cleanText(m.name, PLAN_LIMITS.name),
      description: cleanText(m.description, PLAN_LIMITS.description),
      percentage: Number.isFinite(pct) ? Math.min(100, Math.max(0, Math.round(pct))) : 0,
      dueLabel: cleanText(m.dueLabel, PLAN_LIMITS.dueLabel),
    });
  }

  const budget = Number(body.totalBudget);
  const currency = cleanText(body.currency, PLAN_LIMITS.currency).replace(/[^A-Za-z$€£₹¥]/g, "") || "USD";
  return {
    ok: true,
    value: {
      title: cleanText(body.title, PLAN_LIMITS.title) || "Project plan",
      milestones,
      totalBudget: Number.isFinite(budget) ? Math.min(PLAN_LIMITS.maxBudget, Math.max(0, budget)) : 0,
      currency,
    },
  };
}

/** Builds plan input from the app's own Milestone objects (editor and proposal views). */
export function planInputFromMilestones(
  milestones: Milestone[],
  totalBudget: number,
  currency: string,
  title?: string,
): PlanInputResult {
  return normalizePlanInput({
    title,
    totalBudget,
    currency,
    milestones: milestones.map(({ name, description, percentage, dueLabel }) => ({ name, description, percentage, dueLabel })),
  });
}

/** "USD 2,400", matching how MilestonesView prints amounts. Whole units, en-US grouping. */
export function formatPlanAmount(currency: string, totalBudget: number, percentage: number): string {
  const amount = Math.round((totalBudget * percentage) / 100);
  return `${currency} ${amount.toLocaleString("en-US")}`;
}

/** Archify workflow IR (schema_version 2). Only the fields this feature uses are typed. */
export interface PlanWorkflow {
  schema_version: 2;
  diagram_type: "workflow";
  meta: {
    title: string;
    output: string;
    visual_preset: "classic";
    quality_profile: "standard";
    legend: { mode: "hidden" };
  };
  lanes: { id: string; label: string }[];
  phases: { id: string; label: string; fromCol: number; toCol: number }[];
  mainPath: string[];
  nodes: {
    id: string;
    lane: string;
    col: number;
    type: "external" | "backend" | "database";
    icon: "flag" | "briefcase" | "calendar" | "success";
    label: string;
    sublabel?: string;
    width: number;
  }[];
  edges: { id: string; from: string; to: string }[];
}

const NODE_MIN_WIDTH = 150;

/**
 * Width units the way Archify counts them, rounded up: characters above U+2000 (CJK, emoji,
 * symbols) count as 2, everything else as 1. Overcounting only makes a box a little wider.
 */
export function textWidthUnits(text: string): number {
  let units = 0;
  for (const ch of Array.from(text)) units += (ch.codePointAt(0) ?? 0) > 0x2000 ? 2 : 1;
  return units;
}

/**
 * Smallest box width that passes Archify's overflow checks for this label and sublabel
 * (vendor/archify/renderers/workflow/workflow-layout.mjs, measureWorkflowNodeText):
 * label units × 6.8 ≤ width + 6, and sublabel units × 6 px × 0.6 ≤ width − 8.
 */
export function nodeWidthFor(label: string, sublabel?: string): number {
  const forLabel = Math.ceil(textWidthUnits(label) * 6.8 - 6) + 4;
  const forSublabel = sublabel ? Math.ceil(textWidthUnits(sublabel) * 3.6 + 8) + 4 : 0;
  return Math.max(NODE_MIN_WIDTH, forLabel, forSublabel);
}

/**
 * Turns validated input into the Archify workflow. Deterministic: the same input always gives
 * the same JSON, so it can be hashed for caching.
 */
export function buildPlanWorkflow(input: PlanInput): PlanWorkflow {
  const n = input.milestones.length;
  const showAmounts = input.totalBudget > 0;

  const nodes: PlanWorkflow["nodes"] = [
    { id: "start", lane: "work", col: 0, type: "external", icon: "flag", label: "Proposal signed", sublabel: "work begins", width: nodeWidthFor("Proposal signed", "work begins") },
  ];
  const phases: PlanWorkflow["phases"] = [];
  const edges: PlanWorkflow["edges"] = [];
  const mainPath = ["start"];

  input.milestones.forEach((m, i) => {
    const col = i + 1;
    const stepId = `m${col}`;
    const payId = `pay${col}`;
    phases.push({ id: `phase${col}`, label: m.dueLabel || `Stage ${col}`, fromCol: col, toCol: col });
    const stepLabel = m.name || `Milestone ${col}`;
    nodes.push({
      id: stepId,
      lane: "work",
      col,
      type: "backend",
      icon: "briefcase",
      label: stepLabel,
      ...(m.description ? { sublabel: m.description } : {}),
      width: nodeWidthFor(stepLabel, m.description || undefined),
    });
    const payLabel = showAmounts ? formatPlanAmount(input.currency, input.totalBudget, m.percentage) : `${m.percentage}% payment`;
    const paySublabel = showAmounts ? `${m.percentage}% of total` : "of the project total";
    nodes.push({
      id: payId,
      lane: "pay",
      col,
      type: "database",
      icon: "calendar",
      label: payLabel,
      sublabel: paySublabel,
      width: nodeWidthFor(payLabel, paySublabel),
    });
    edges.push({ id: `e_${mainPath[mainPath.length - 1]}_${stepId}`, from: mainPath[mainPath.length - 1], to: stepId });
    edges.push({ id: `e_${stepId}_${payId}`, from: stepId, to: payId });
    mainPath.push(stepId);
  });

  nodes.push({ id: "done", lane: "work", col: n + 1, type: "external", icon: "success", label: "Project delivered", sublabel: "handover", width: nodeWidthFor("Project delivered", "handover") });
  edges.push({ id: `e_${mainPath[mainPath.length - 1]}_done`, from: mainPath[mainPath.length - 1], to: "done" });
  mainPath.push("done");

  return {
    schema_version: 2,
    diagram_type: "workflow",
    meta: {
      title: input.title,
      output: "proposal-plan.html",
      visual_preset: "classic",
      quality_profile: "standard",
      legend: { mode: "hidden" },
    },
    lanes: [
      { id: "work", label: "Project" },
      { id: "pay", label: "Payments" },
    ],
    phases,
    mainPath,
    nodes,
    edges,
  };
}

/** Longest `d` query value the plan route accepts (4 milestones at the text limits fit well under it). */
export const PLAN_PARAM_MAX_LENGTH = 4000;

/** Encodes plan input as base64url JSON for `/api/proposal-plan?d=`. Works in the browser and Node. */
export function encodePlanParam(input: PlanInput): string {
  const bytes = new TextEncoder().encode(JSON.stringify(input));
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Reverses encodePlanParam and validates the result. Never throws. */
export function decodePlanParam(param: string | null): PlanInputResult {
  if (!param) return { ok: false, error: "Missing plan data." };
  if (param.length > PLAN_PARAM_MAX_LENGTH) return { ok: false, error: "Plan data is too long." };
  if (!/^[A-Za-z0-9_-]+$/.test(param)) return { ok: false, error: "Plan data is not valid base64url." };
  try {
    const binary = atob(param.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    return normalizePlanInput(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
  } catch {
    return { ok: false, error: "Plan data could not be read." };
  }
}

/** Image URL for a plan, or null when the milestones cannot make one. */
export function planImageUrl(milestones: Milestone[], totalBudget: number, currency: string, title?: string): string | null {
  const r = planInputFromMilestones(milestones, totalBudget, currency, title);
  return r.ok ? `/api/proposal-plan?d=${encodePlanParam(r.value)}` : null;
}

/** One-sentence text version of the plan, for the image's alt text and screen readers. */
export function planAltText(input: PlanInput): string {
  const steps = input.milestones.map((m, i) => {
    const name = m.name || `Milestone ${i + 1}`;
    const when = m.dueLabel ? ` (${m.dueLabel})` : "";
    const pay = input.totalBudget > 0 ? formatPlanAmount(input.currency, input.totalBudget, m.percentage) : `${m.percentage}%`;
    return `${name}${when}, ${pay}`;
  });
  return `Project plan: proposal signed, then ${steps.join("; ")}; then project delivered.`;
}
