import { describe, expect, it } from "vitest";
import { parseDuration, parseExtData, readGeneratePrefill } from "@/lib/generate-prefill";
import { safeRedirectPath } from "@/lib/safe-redirect";

// Links that open the proposal form already filled in (client, template, extension),
// and the redirect that must survive sign-in. No database needed.

const TYPES = ["Web Design & Development", "Branding & Identity", "Other"];
const enc = (o: unknown) => Buffer.from(JSON.stringify(o), "utf8").toString("base64");
const read = (q: string) => readGeneratePrefill(new URLSearchParams(q), TYPES);

describe("link details", () => {
  it("reads a client link and a template link", () => {
    expect(read("client=Asha%20Rao&company=Test%20Foods")).toEqual({ clientName: "Asha Rao", clientCompany: "Test Foods" });
    expect(read("template=web-business")).toMatchObject({ projectType: TYPES[0], timeline: "6 weeks", totalBudget: 6500 });
    expect(read("ftype=designer")).toMatchObject({ projectType: TYPES[1], tone: "friendly" });
  });
  it("returns null for a plain visit, an unknown template or bad data", () => {
    for (const q of ["", "template=nope", "client=%20", "ext_data=%%%", "wizard=1"]) expect(read(q)).toBeNull();
  });
});

describe("extension data", () => {
  it("keeps symbols and accents", () => {
    expect(parseExtData(enc({ projectDescription: "₹5,000 – café" }), TYPES).projectDescription).toBe("₹5,000 – café");
  });
  it("still reads plain btoa() Latin-1 data, and + turned into a space", () => {
    expect(parseExtData(btoa(JSON.stringify({ clientName: "José" })), TYPES).clientName).toBe("José");
    const raw = enc({ clientName: "a>>>?~~~b>>" });
    expect(raw).toContain("+");
    expect(parseExtData(raw.replace(/\+/g, " "), TYPES).clientName).toBe("a>>>?~~~b>>");
  });
  it("maps the project type to a listed one, or leaves it out", () => {
    expect(parseExtData(enc({ projectType: "Web Development" }), TYPES).projectType).toBe(TYPES[0]);
    expect(parseExtData(enc({ projectType: "Plumbing" }), TYPES)).toEqual({});
  });
  it("drops wrong types and unknown keys, and limits length", () => {
    expect(parseExtData(enc({ clientName: { a: 1 }, budget: -5, tone: "x", evil: 1 }), TYPES)).toEqual({});
    expect(parseExtData(enc({ projectDescription: "x".repeat(5000) }), TYPES).projectDescription).toHaveLength(2000);
    expect(parseExtData(enc({ budget: "5,000" }), TYPES).totalBudget).toBe(5000);
    for (const v of [null, "", "a".repeat(20_001), enc(null), enc("text")]) expect(parseExtData(v, TYPES)).toEqual({});
  });
});

describe("durations", () => {
  it("accepts only plain durations", () => {
    expect(parseDuration("6 weeks")).toEqual({ amount: 6, unit: "week" });
    expect(parseDuration("1 month")).toEqual({ amount: 1, unit: "month" });
    for (const t of [undefined, "", "0 weeks", "Ongoing — first 3 months", "4 weeks (initial audit) + monthly retainer"]) expect(parseDuration(t)).toBeNull();
  });
});

describe("redirect after sign-in", () => {
  it("keeps paths on this site, with their query", () => {
    expect(safeRedirectPath("/generate?client=Asha%20Rao&company=A%26B")).toBe("/generate?client=Asha%20Rao&company=A%26B");
    expect(safeRedirectPath(null)).toBe("/dashboard");
  });
  it("refuses anything that could leave the site", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "@evil.example", ".evil.example", "javascript:alert(1)", "/.//evil.example", "/\t/evil.example"])
      expect(safeRedirectPath(bad), bad).toBe("/dashboard");
  });
});
