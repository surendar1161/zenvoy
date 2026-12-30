import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The home page may only promise what the live product does. When one of these features
// works in production, delete its line here in the same change that brings the claim back.
const NOT_WORKING_YET: [string, RegExp][] = [
  ["open tracking and alerts", /moment (it|a proposal) is opened|opened your proposal|tells you when they open|what they read|\bviewed\b/i],
  ["file sharing in the client portal", /files? shared|download files|for files/i],
  ["password protection and expiry", /password protection|expiry links/i],
  ["reminder emails", /nudges go to your inbox/i],
];

const dir = "components/home";
// Social.tsx is not on the page.
const files = readdirSync(dir).filter(f => f.endsWith(".tsx") && f !== "Social.tsx");

describe("home page claims", () => {
  it.each(NOT_WORKING_YET)("does not promise %s", (_name, pattern) => {
    expect(files.filter(f => pattern.test(readFileSync(`${dir}/${f}`, "utf8")))).toEqual([]);
  });
  it("does not render the placeholder customer quotes", () => {
    expect(readFileSync("app/(public)/page.tsx", "utf8")).not.toMatch(/home\/Social/);
  });
});
