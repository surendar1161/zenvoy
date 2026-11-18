/**
 * Job Fit: pure, unit-tested logic for scoring a pasted job posting against a
 * freelancer's or agency's skills, and for tailoring output to the platform
 * the posting came from.
 *
 * No network and no AI calls live here. The AI only *extracts* requirements
 * from the post (see app/api/job-fit); the score and verdict are computed in
 * this file so they are explainable and repeatable.
 */
import { hasProAccess } from "./trial";

// ── Limits ───────────────────────────────────────────────────
export const FREE_JOB_FIT_LIMIT = 5;
export const MAX_JOB_TEXT = 20000;
export const MAX_SKILLS = 40;
export const MAX_SKILL_LENGTH = 50;

/** Scores computed per month this user may run. */
export function jobFitLimitFor(plan: string, trialEndsAt: string | null | undefined): number | "unlimited" {
  return hasProAccess(plan, trialEndsAt) ? "unlimited" : FREE_JOB_FIT_LIMIT;
}

export function isAtJobFitLimit(used: number, limit: number | "unlimited"): boolean {
  return limit !== "unlimited" && used >= limit;
}

// ── Platforms ────────────────────────────────────────────────
export const PLATFORM_IDS = [
  "upwork", "linkedin", "fiverr", "freelancer", "toptal", "contra", "email", "direct", "other",
] as const;
export type PlatformId = (typeof PLATFORM_IDS)[number];

export function isPlatformId(value: unknown): value is PlatformId {
  return typeof value === "string" && (PLATFORM_IDS as readonly string[]).includes(value);
}

export interface PlatformProfile {
  label: string;
  /** Guidance appended to the proposal-writing prompt. */
  proposalStyle: string;
  /** Editable clause suggested for a contract for work found here. */
  contractClause: string;
}

const CHECK_TERMS = "Check the platform's current terms before relying on this clause.";
const marketplaceStyle =
  "This job was posted on a marketplace where the client compares many bids. Open with one or two sentences that answer what the client asked for, in their own words. Keep the proposal tight and scannable, lead with relevant past results, state a clear price and timeline, and end with one specific question that shows you read the post.";

function marketplaceClause(name: string): string {
  return `This work was arranged through ${name}. Payment handling and disputes follow ${name}'s terms. This agreement sets out scope, deliverables, revisions, intellectual property and confidentiality between the parties. ${CHECK_TERMS}`;
}

export const PLATFORM_PROFILES: Record<PlatformId, PlatformProfile> = {
  upwork: { label: "Upwork", proposalStyle: marketplaceStyle, contractClause: marketplaceClause("Upwork") },
  linkedin: {
    label: "LinkedIn",
    proposalStyle:
      "This opportunity came from LinkedIn, so the client may judge credibility from your profile. Keep a professional, relationship-first tone, reference a shared interest or the client's recent work where the post supports it, and keep the scope and price clear and concise.",
    contractClause: marketplaceClause("LinkedIn"),
  },
  fiverr: { label: "Fiverr", proposalStyle: marketplaceStyle, contractClause: marketplaceClause("Fiverr") },
  freelancer: { label: "Freelancer.com", proposalStyle: marketplaceStyle, contractClause: marketplaceClause("Freelancer.com") },
  toptal: {
    label: "Toptal",
    proposalStyle:
      "This opportunity came through a vetted network. Lead with depth of expertise and outcomes, and keep a consultative, senior tone. Be specific about approach and risks.",
    contractClause: marketplaceClause("Toptal"),
  },
  contra: { label: "Contra", proposalStyle: marketplaceStyle, contractClause: marketplaceClause("Contra") },
  email: {
    label: "Email or message",
    proposalStyle:
      "The client wrote to you directly. Be warm and responsive: acknowledge their message, restate their goal, then give a clear scope, price and next step.",
    contractClause:
      "This agreement is made directly between the parties and sets out scope, deliverables, payment terms, revisions, intellectual property and confidentiality.",
  },
  direct: {
    label: "Direct client",
    proposalStyle:
      "This is a direct client relationship. Write a fuller proposal: understanding of the problem, approach, deliverables, timeline, investment and terms.",
    contractClause:
      "This agreement is made directly between the parties and sets out scope, deliverables, payment terms, revisions, intellectual property and confidentiality.",
  },
  other: {
    label: "Other",
    proposalStyle: "Write a clear, specific proposal that answers the client's own words.",
    contractClause:
      "This agreement sets out scope, deliverables, payment terms, revisions, intellectual property and confidentiality between the parties.",
  },
};

const HOST_PLATFORMS: Array<[RegExp, PlatformId]> = [
  [/(^|\.)upwork\.com$/i, "upwork"],
  [/(^|\.)linkedin\.com$/i, "linkedin"],
  [/(^|\.)fiverr\.com$/i, "fiverr"],
  [/(^|\.)freelancer\.com$/i, "freelancer"],
  [/(^|\.)toptal\.com$/i, "toptal"],
  [/(^|\.)contra\.com$/i, "contra"],
];

const TEXT_PLATFORMS: Array<[RegExp, PlatformId]> = [
  [/\bupwork\b/i, "upwork"],
  [/\blinkedin\b/i, "linkedin"],
  [/\bfiverr\b/i, "fiverr"],
  [/\bfreelancer\.com\b/i, "freelancer"],
  [/\btoptal\b/i, "toptal"],
  [/\bcontra\b/i, "contra"],
];

/**
 * Where did this posting come from? The URL host wins, then explicit platform
 * names in the text, then email-looking text, otherwise "other". The user can
 * always override the result.
 */
export function detectPlatform(text: string, url?: string | null): PlatformId {
  if (url) {
    try {
      const host = new URL(url).hostname;
      for (const [re, id] of HOST_PLATFORMS) if (re.test(host)) return id;
    } catch {
      /* not a valid URL: fall through to the text */
    }
  }
  for (const [re, id] of TEXT_PLATFORMS) if (re.test(text)) return id;
  if (/^\s*(subject|from|to)\s*:/im.test(text) || /^\s*(hi|hello|dear)\b[^\n]*,\s*$/im.test(text)) return "email";
  return "other";
}

// ── Text and skill helpers ───────────────────────────────────
export function clampJobText(text: string): string {
  return text.replace(/\u0000/g, "").trim().slice(0, MAX_JOB_TEXT);
}

/** Trim, drop empties, de-duplicate ignoring case, cap length and count. */
export function normalizeSkills(list: unknown, max = MAX_SKILLS): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    if (typeof item !== "string") continue;
    const clean = item.trim().replace(/\s+/g, " ").slice(0, MAX_SKILL_LENGTH);
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= max) break;
  }
  return out;
}

const SKILL_ALIASES: Record<string, string> = {
  js: "javascript", ecmascript: "javascript",
  ts: "typescript",
  reactjs: "react", "react.js": "react",
  nodejs: "node", "node.js": "node",
  nextjs: "next", "next.js": "next",
  vuejs: "vue", "vue.js": "vue",
  postgres: "postgresql", psql: "postgresql",
  k8s: "kubernetes",
  "ui/ux": "ui ux", "ux/ui": "ui ux", uiux: "ui ux", "ux design": "ui ux", "ui design": "ui ux",
  "wordpress": "wordpress", wp: "wordpress",
  seo: "seo", "search engine optimization": "seo",
  copywriting: "copywriting", "copy writing": "copywriting",
  ai: "artificial intelligence", ml: "machine learning",
};

/** A comparable form of a skill name: lowercase, tidy spacing, aliases folded. */
export function skillKey(skill: string): string {
  const base = skill.toLowerCase().trim().replace(/\s+/g, " ");
  return SKILL_ALIASES[base] ?? base;
}

// ── AI extraction (validated) ────────────────────────────────
export interface JobExtraction {
  title: string;
  clientCompany: string;
  projectType: string;
  summary: string;
  deliverables: string;
  timeline: string;
  requiredSkills: string[];
  /** Highest budget figure stated in the post, or null if none. */
  budget: number | null;
  redFlags: string[];
}

function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/**
 * Validate what the AI returned. Accepts a JSON string (with stray text
 * around it) or an object. Returns null if nothing usable is there.
 */
export function parseExtraction(raw: unknown): JobExtraction | null {
  let obj: unknown = raw;
  if (typeof raw === "string") {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      obj = JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
  const o = obj as Record<string, unknown>;

  const budgetNum = typeof o.budget === "number" ? o.budget : typeof o.budget === "string" ? Number(o.budget.replace(/[^0-9.]/g, "")) : NaN;
  const budget = Number.isFinite(budgetNum) && budgetNum > 0 ? Math.min(budgetNum, 100_000_000) : null;

  const extraction: JobExtraction = {
    title: str(o.title, 200),
    clientCompany: str(o.clientCompany, 120),
    projectType: str(o.projectType, 80),
    summary: str(o.summary ?? o.projectDescription, 1200),
    deliverables: str(o.deliverables, 1500),
    timeline: str(o.timeline, 120),
    requiredSkills: normalizeSkills(o.requiredSkills, 25),
    budget,
    redFlags: normalizeSkills(o.redFlags, 8),
  };
  const hasSignal = extraction.title || extraction.summary || extraction.requiredSkills.length > 0;
  return hasSignal ? extraction : null;
}

// ── Scoring ──────────────────────────────────────────────────
export const BID_THRESHOLD = 70;
export const MAYBE_THRESHOLD = 45;
export type Verdict = "bid" | "maybe" | "skip";

export const WEIGHT_COVERAGE = 0.6;
export const WEIGHT_BUDGET = 0.25;
export const WEIGHT_PREFERENCE = 0.15;

export function verdictFor(score: number): Verdict {
  if (score >= BID_THRESHOLD) return "bid";
  if (score >= MAYBE_THRESHOLD) return "maybe";
  return "skip";
}

export interface SkillProfileInput {
  skills: string[];
  services: string[];
  rate_min: number | null;
  rate_max: number | null;
  currency: string;
  min_budget: number | null;
  preferred_platforms: string[];
  avoid_keywords: string[];
}

export interface FitResult {
  score: number;
  verdict: Verdict;
  matched: string[];
  gaps: string[];
  redFlags: string[];
  suggestedRate: string | null;
  breakdown: { coverage: number; budget: number; preference: number };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

export function formatRate(profile: Pick<SkillProfileInput, "rate_min" | "rate_max" | "currency">): string | null {
  const { rate_min, rate_max, currency } = profile;
  if (rate_min == null && rate_max == null) return null;
  if (rate_min != null && rate_max != null) return rate_min === rate_max ? `${currency} ${rate_min}/hr` : `${currency} ${rate_min}-${rate_max}/hr`;
  return `${currency} ${rate_min ?? rate_max}/hr`;
}

/**
 * Score a posting against a profile. The number is deterministic: skill
 * coverage (60%), budget against the user's minimum (25%) and platform
 * preference or words to avoid (15%).
 */
export function scoreFit(
  profile: SkillProfileInput,
  extraction: Pick<JobExtraction, "requiredSkills" | "budget" | "redFlags">,
  platform: PlatformId,
  rawText: string,
): FitResult {
  const have = new Set([...profile.skills, ...profile.services].map(skillKey));
  const matched: string[] = [];
  const gaps: string[] = [];
  for (const skill of extraction.requiredSkills) (have.has(skillKey(skill)) ? matched : gaps).push(skill);

  // No required skills found: neutral, not a punishment.
  const coverage = extraction.requiredSkills.length === 0 ? 50 : Math.round((matched.length / extraction.requiredSkills.length) * 100);

  const redFlags = [...extraction.redFlags];

  let budget: number;
  if (extraction.budget == null) budget = 60;
  else if (profile.min_budget == null || profile.min_budget === 0) budget = 70;
  else if (extraction.budget >= profile.min_budget) budget = 100;
  else {
    budget = clamp(Math.round((extraction.budget / profile.min_budget) * 100), 0, 100);
    redFlags.push(`Budget ${extraction.budget} is below your minimum of ${profile.min_budget}`);
  }

  let preference = 70;
  if (profile.preferred_platforms.length > 0) {
    preference = profile.preferred_platforms.includes(platform) ? 100 : 50;
  }
  const lowerText = rawText.toLowerCase();
  for (const word of profile.avoid_keywords) {
    const w = word.trim().toLowerCase();
    if (w && lowerText.includes(w)) {
      preference = clamp(preference - 40, 0, 100);
      redFlags.push(`Mentions "${word.trim()}", which you asked to avoid`);
    }
  }

  const score = clamp(Math.round(WEIGHT_COVERAGE * coverage + WEIGHT_BUDGET * budget + WEIGHT_PREFERENCE * preference), 0, 100);
  return {
    score,
    verdict: verdictFor(score),
    matched,
    gaps,
    redFlags: normalizeSkills(redFlags, 12),
    suggestedRate: formatRate(profile),
    breakdown: { coverage, budget, preference },
  };
}

// ── Agencies: who on the team fits best ──────────────────────
export interface TeamMemberInput {
  id: string;
  name: string | null;
  email: string;
  skills: string[];
}

export interface TeamMatch {
  memberId: string;
  name: string;
  matched: string[];
  coverage: number;
}

/** Up to three members with at least one matching skill, best first. Stable order. */
export function pickTeamMembers(members: TeamMemberInput[], requiredSkills: string[], limit = 3): TeamMatch[] {
  if (requiredSkills.length === 0) return [];
  const matches: TeamMatch[] = [];
  for (const m of members) {
    const have = new Set((m.skills ?? []).map(skillKey));
    const matched = requiredSkills.filter(s => have.has(skillKey(s)));
    if (matched.length === 0) continue;
    matches.push({
      memberId: m.id,
      name: m.name?.trim() || m.email,
      matched,
      coverage: Math.round((matched.length / requiredSkills.length) * 100),
    });
  }
  return matches
    .sort((a, b) => b.matched.length - a.matched.length || a.name.localeCompare(b.name))
    .slice(0, limit);
}
