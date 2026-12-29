import { getTemplateById } from "@/lib/templates";
import { FREELANCER_TEMPLATES } from "@/lib/templates-by-type";
import { matchProjectType } from "@/lib/preview-handoff";
import type { ProposalFormData } from "@/lib/types";

/**
 * Reads the proposal details carried by a /generate link:
 *   ?client=&company=   from a client's "New Proposal" button
 *   ?template= / ?ftype= from the Templates page
 *   ?ext_data=          base64 JSON from a browser extension (untrusted input)
 */

export type GeneratePrefill = Partial<Pick<ProposalFormData,
  "clientName" | "clientCompany" | "projectType" | "projectDescription" | "deliverables" |
  "timeline" | "totalBudget" | "depositPercent" | "tone">>;

const MAX_EXT_DATA = 20_000;
const TEXT_LIMITS = { clientName: 120, clientCompany: 120, projectType: 120, projectDescription: 2000, deliverables: 2000, timeline: 120 } as const;

/** Decodes base64 as UTF-8, falling back to Latin-1 for senders that used plain btoa(). */
function decodeBase64(raw: string): string {
  // "+" arrives as a space when the sender did not URL-encode it.
  const binary = atob(raw.trim().replace(/ /g, "+").replace(/-/g, "+").replace(/_/g, "/"));
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, c => c.charCodeAt(0)));
  } catch {
    return binary;
  }
}

/** Parses ext_data. Returns {} for anything malformed; keeps only known fields of the right type. */
export function parseExtData(raw: string | null, projectTypes: readonly string[]): GeneratePrefill {
  if (!raw || raw.length > MAX_EXT_DATA) return {};
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(decodeBase64(raw));
  } catch {
    return {};
  }
  if (!data || typeof data !== "object") return {};

  const out: GeneratePrefill = {};
  for (const key of Object.keys(TEXT_LIMITS) as (keyof typeof TEXT_LIMITS)[]) {
    const value = data[key];
    if (typeof value === "string" && value.trim()) out[key] = value.trim().slice(0, TEXT_LIMITS[key]);
  }
  if (out.projectType && !projectTypes.includes(out.projectType)) {
    const match = matchProjectType(out.projectType, projectTypes);
    if (match) out.projectType = match;
    else delete out.projectType;
  }
  const budget = typeof data.budget === "string" ? Number(data.budget.replace(/,/g, "")) : data.budget;
  if (typeof budget === "number" && Number.isFinite(budget) && budget > 0) out.totalBudget = Math.round(budget);
  return out;
}

/** All details carried by the link, or null when it carries none. */
export function readGeneratePrefill(params: { get(name: string): string | null }, projectTypes: readonly string[]): GeneratePrefill | null {
  const client = params.get("client")?.trim();
  const merged: GeneratePrefill = {
    ...getTemplateById(params.get("template") ?? "")?.defaults,
    ...FREELANCER_TEMPLATES.find(t => t.id === params.get("ftype"))?.defaults,
    ...(client ? { clientName: client, clientCompany: params.get("company")?.trim() ?? "" } : {}),
    ...parseExtData(params.get("ext_data"), projectTypes),
  };
  return Object.keys(merged).length > 0 ? merged : null;
}

/** Reads a plain duration such as "6 weeks". Anything less exact returns null, so the user picks the dates. */
export function parseDuration(text: string | undefined): { amount: number; unit: "day" | "week" | "month" } | null {
  const m = /^(\d{1,3})\s*(day|week|month)s?$/i.exec(text?.trim() ?? "");
  if (!m || Number(m[1]) === 0) return null;
  return { amount: Number(m[1]), unit: m[2].toLowerCase() as "day" | "week" | "month" };
}
