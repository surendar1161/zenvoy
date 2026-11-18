import { describe, it, expect } from "vitest";
import {
  BID_THRESHOLD, FREE_JOB_FIT_LIMIT, MAX_JOB_TEXT, MAYBE_THRESHOLD, PLATFORM_IDS, PLATFORM_PROFILES,
  clampJobText, detectPlatform, formatRate, isAtJobFitLimit, isPlatformId, jobFitLimitFor,
  normalizeSkills, parseExtraction, pickTeamMembers, scoreFit, skillKey, verdictFor,
  type SkillProfileInput,
} from "../lib/job-fit";

// Pure unit tests: no Supabase or network needed.
const profile = (over: Partial<SkillProfileInput> = {}): SkillProfileInput => ({
  skills: ["React", "TypeScript", "Node.js"], services: [], rate_min: null, rate_max: null,
  currency: "USD", min_budget: null, preferred_platforms: [], avoid_keywords: [], ...over,
});

describe("detectPlatform", () => {
  it("uses the URL host first", () => {
    expect(detectPlatform("anything", "https://www.upwork.com/jobs/~01abc")).toBe("upwork");
    expect(detectPlatform("anything", "https://www.linkedin.com/jobs/view/123")).toBe("linkedin");
    expect(detectPlatform("anything", "https://fr.fiverr.com/x")).toBe("fiverr");
  });
  it("does not trust look-alike hosts", () => {
    expect(detectPlatform("plain text", "https://notupwork.com/job")).toBe("other");
    expect(detectPlatform("plain text", "https://upwork.com.evil.com/job")).toBe("other");
  });
  it("falls back to platform names in the text when the URL is unknown or invalid", () => {
    expect(detectPlatform("Saw this on LinkedIn today", "https://example.com/job")).toBe("linkedin");
    expect(detectPlatform("Posted on Upwork: need a designer", "not a url")).toBe("upwork");
    expect(detectPlatform("Posted on Freelancer.com", null)).toBe("freelancer");
  });
  it("recognises an email-style message and defaults to other", () => {
    expect(detectPlatform("Subject: Website redesign\nHi, we need help")).toBe("email");
    expect(detectPlatform("Hi Sam,\nWe need a logo")).toBe("email");
    expect(detectPlatform("Looking for a React developer for 3 months")).toBe("other");
  });
  it("does not mistake the word contract for the Contra platform", () => {
    expect(detectPlatform("We need a contract developer")).toBe("other");
  });
});

describe("text and skill helpers", () => {
  it("clamps job text and strips null bytes", () => {
    expect(clampJobText("  hello\u0000 ")).toBe("hello");
    expect(clampJobText("x".repeat(MAX_JOB_TEXT + 500)).length).toBe(MAX_JOB_TEXT);
  });
  it("normalises skills: trims, de-duplicates ignoring case, drops junk, caps", () => {
    expect(normalizeSkills(["  React ", "react", "", "Node.js", 5, null, "Next   JS"])).toEqual(["React", "Node.js", "Next JS"]);
    expect(normalizeSkills("not an array")).toEqual([]);
    expect(normalizeSkills(Array.from({ length: 80 }, (_, i) => `s${i}`)).length).toBe(40);
    expect(normalizeSkills(["x".repeat(200)])[0].length).toBe(50);
  });
  it("folds common aliases to one key", () => {
    expect(skillKey("JS")).toBe(skillKey("JavaScript"));
    expect(skillKey("ReactJS")).toBe(skillKey("react"));
    expect(skillKey("Node.js")).toBe(skillKey("nodejs"));
    expect(skillKey("Postgres")).toBe(skillKey("PostgreSQL"));
    expect(skillKey("React Native")).not.toBe(skillKey("React"));
  });
});

describe("parseExtraction", () => {
  it("reads JSON with stray text around it", () => {
    const e = parseExtraction('Here you go:\n{"title":"Landing page","requiredSkills":["React","Figma"],"budget":1500,"redFlags":["Unpaid test"]}\nThanks');
    expect(e?.title).toBe("Landing page");
    expect(e?.requiredSkills).toEqual(["React", "Figma"]);
    expect(e?.budget).toBe(1500);
    expect(e?.redFlags).toEqual(["Unpaid test"]);
  });
  it("accepts an object and the projectDescription alias", () => {
    expect(parseExtraction({ projectDescription: "Build a store", requiredSkills: [] })?.summary).toBe("Build a store");
  });
  it("parses budgets written as text and rejects bad ones", () => {
    expect(parseExtraction({ title: "x", budget: "$1,500" })?.budget).toBe(1500);
    expect(parseExtraction({ title: "x", budget: "negotiable" })?.budget).toBeNull();
    expect(parseExtraction({ title: "x", budget: 0 })?.budget).toBeNull();
    expect(parseExtraction({ title: "x", budget: -50 })?.budget).toBeNull();
  });
  it("returns null for malformed or empty output", () => {
    expect(parseExtraction("no json here")).toBeNull();
    expect(parseExtraction("{broken")).toBeNull();
    expect(parseExtraction([1, 2])).toBeNull();
    expect(parseExtraction(null)).toBeNull();
    expect(parseExtraction({})).toBeNull();
  });
});

describe("verdictFor", () => {
  it("uses the documented thresholds at the boundaries", () => {
    expect(BID_THRESHOLD).toBe(70);
    expect(MAYBE_THRESHOLD).toBe(45);
    expect(verdictFor(100)).toBe("bid");
    expect(verdictFor(70)).toBe("bid");
    expect(verdictFor(69)).toBe("maybe");
    expect(verdictFor(45)).toBe("maybe");
    expect(verdictFor(44)).toBe("skip");
    expect(verdictFor(0)).toBe("skip");
  });
});

describe("scoreFit", () => {
  const ex = (over = {}) => ({ requiredSkills: ["react", "ts", "nodejs"], budget: 5000 as number | null, redFlags: [] as string[], ...over });

  it("scores a full match highly, matching through aliases", () => {
    const r = scoreFit(profile({ min_budget: 2000 }), ex(), "other", "text");
    expect(r.matched).toEqual(["react", "ts", "nodejs"]);
    expect(r.gaps).toEqual([]);
    expect(r.breakdown).toEqual({ coverage: 100, budget: 100, preference: 70 });
    expect(r.score).toBe(96);
    expect(r.verdict).toBe("bid");
  });
  it("scores no overlap as a skip and lists the gaps", () => {
    const r = scoreFit(profile(), ex({ requiredSkills: ["python", "django"], budget: null }), "other", "text");
    expect(r.gaps).toEqual(["python", "django"]);
    expect(r.score).toBe(26);
    expect(r.verdict).toBe("skip");
  });
  it("treats a post with no detectable skills as neutral, not a failure", () => {
    const r = scoreFit(profile(), ex({ requiredSkills: [], budget: null }), "other", "text");
    expect(r.breakdown.coverage).toBe(50);
    expect(r.score).toBe(56);
    expect(r.verdict).toBe("maybe");
  });
  it("matches against services as well as skills", () => {
    const r = scoreFit(profile({ skills: [], services: ["Web Design"] }), ex({ requiredSkills: ["web design"], budget: null }), "other", "");
    expect(r.matched).toEqual(["web design"]);
  });
  it("lowers the score and flags a budget below the minimum", () => {
    const r = scoreFit(profile({ min_budget: 2000 }), ex({ budget: 1000 }), "other", "text");
    expect(r.breakdown.budget).toBe(50);
    expect(r.score).toBe(83);
    expect(r.redFlags).toContain("Budget 1000 is below your minimum of 2000");
  });
  it("applies platform preference", () => {
    const p = profile({ preferred_platforms: ["upwork"] });
    const input = ex({ budget: null });
    expect(scoreFit(p, input, "upwork", "").score).toBe(90);
    expect(scoreFit(p, input, "fiverr", "").score).toBe(83);
  });
  it("penalises and flags words the user asked to avoid, ignoring case", () => {
    const r = scoreFit(profile({ avoid_keywords: ["unpaid"] }), ex({ budget: null }), "other", "Includes an UNPAID trial task");
    expect(r.breakdown.preference).toBe(30);
    expect(r.score).toBe(80);
    expect(r.redFlags).toContain('Mentions "unpaid", which you asked to avoid');
  });
  it("is deterministic and stays within 0-100", () => {
    const a = scoreFit(profile({ avoid_keywords: ["a", "e", "o"] }), ex({ budget: 1 }), "other", "a e o");
    const b = scoreFit(profile({ avoid_keywords: ["a", "e", "o"] }), ex({ budget: 1 }), "other", "a e o");
    expect(a).toEqual(b);
    expect(a.score).toBeGreaterThanOrEqual(0);
    expect(a.score).toBeLessThanOrEqual(100);
  });
  it("includes the suggested rate from the profile", () => {
    expect(scoreFit(profile({ rate_min: 50, rate_max: 80 }), ex(), "other", "").suggestedRate).toBe("USD 50-80/hr");
    expect(formatRate({ rate_min: 60, rate_max: 60, currency: "EUR" })).toBe("EUR 60/hr");
    expect(formatRate({ rate_min: null, rate_max: null, currency: "USD" })).toBeNull();
  });
});

describe("pickTeamMembers", () => {
  const members = [
    { id: "a", name: "Asha", email: "a@x.com", skills: ["React", "TS"] },
    { id: "b", name: "Bo", email: "b@x.com", skills: ["Python"] },
    { id: "c", name: null, email: "c@x.com", skills: ["react"] },
  ];
  it("ranks by matched skills, skips members with none, falls back to email for the name", () => {
    const r = pickTeamMembers(members, ["react", "typescript"]);
    expect(r.map(m => m.memberId)).toEqual(["a", "c"]);
    expect(r[0].coverage).toBe(100);
    expect(r[1].name).toBe("c@x.com");
    expect(r[1].coverage).toBe(50);
  });
  it("returns nothing when no skills are required or nobody matches", () => {
    expect(pickTeamMembers(members, [])).toEqual([]);
    expect(pickTeamMembers(members, ["rust"])).toEqual([]);
  });
  it("breaks ties by name so the order is stable", () => {
    const tie = [
      { id: "z", name: "Zed", email: "z@x.com", skills: ["react"] },
      { id: "m", name: "Mia", email: "m@x.com", skills: ["react"] },
    ];
    expect(pickTeamMembers(tie, ["react"]).map(m => m.memberId)).toEqual(["m", "z"]);
  });
});

describe("plan limit", () => {
  const future = new Date(Date.now() + 5 * 86400000).toISOString();
  const past = new Date(Date.now() - 5 * 86400000).toISOString();
  it("free users get the free limit, paid and trial users are unlimited", () => {
    expect(FREE_JOB_FIT_LIMIT).toBe(5);
    expect(jobFitLimitFor("free", null)).toBe(5);
    expect(jobFitLimitFor("free", past)).toBe(5);
    expect(jobFitLimitFor("free", future)).toBe("unlimited");
    expect(jobFitLimitFor("pro", null)).toBe("unlimited");
    expect(jobFitLimitFor("business", null)).toBe("unlimited");
  });
  it("detects the limit", () => {
    expect(isAtJobFitLimit(4, 5)).toBe(false);
    expect(isAtJobFitLimit(5, 5)).toBe(true);
    expect(isAtJobFitLimit(999, "unlimited")).toBe(false);
  });
});

describe("platform profiles", () => {
  it("has a complete profile for every platform id", () => {
    for (const id of PLATFORM_IDS) {
      const p = PLATFORM_PROFILES[id];
      expect(p.label.length).toBeGreaterThan(0);
      expect(p.proposalStyle.length).toBeGreaterThan(20);
      expect(p.contractClause.length).toBeGreaterThan(20);
    }
  });
  it("makes no fee or percentage claims", () => {
    for (const id of PLATFORM_IDS) {
      expect(PLATFORM_PROFILES[id].contractClause).not.toMatch(/%|percent|fee/i);
      expect(PLATFORM_PROFILES[id].proposalStyle).not.toMatch(/%|percent|fee/i);
    }
  });
  it("tells users to check the platform's terms on every marketplace clause", () => {
    for (const id of ["upwork", "linkedin", "fiverr", "freelancer", "toptal", "contra"] as const) {
      expect(PLATFORM_PROFILES[id].contractClause).toContain("Check the platform's current terms");
    }
  });
  it("validates platform ids", () => {
    expect(isPlatformId("upwork")).toBe(true);
    expect(isPlatformId("monster")).toBe(false);
    expect(isPlatformId(42)).toBe(false);
  });
});
