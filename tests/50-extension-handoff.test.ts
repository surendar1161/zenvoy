import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { GET } from "@/app/from-extension/route";
import { EXTENSION_BRIEF_KEY, EXTENSION_BRIEF_TTL_MS, HANDOFF_SCRIPT, takeExtensionBrief } from "@/lib/extension-handoff";

// The Chrome extension's brief must reach the form once, and must not reach any ad or analytics tag.

const TYPES = ["Web Design & Development", "Other"];
const enc = (o: unknown) => Buffer.from(JSON.stringify(o), "utf8").toString("base64url");

function memoryStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}
/** Runs the page's real script with a fake address and storage. */
function runPage(hash: string, store = memoryStore()) {
  const went: string[] = [];
  new Function("location", "sessionStorage", HANDOFF_SCRIPT)({ hash, replace: (u: string) => went.push(u) }, store);
  return { store, went };
}

describe("extension hand-off", () => {
  it("carries the brief from the page to the form, once", () => {
    const { store, went } = runPage(`#${enc({ projectDescription: "Café site\n₹50,000 – 3 weeks", clientName: "Asha", budget: 50000 })}`);
    expect(went).toEqual(["/generate"]);
    expect(takeExtensionBrief(TYPES, store)).toEqual({ projectDescription: "Café site\n₹50,000 – 3 weeks", clientName: "Asha", totalBudget: 50000 });
    expect(takeExtensionBrief(TYPES, store)).toBeNull();
  });
  it("still goes on to the form with no text, too much text or blocked storage", () => {
    for (const hash of ["", "#", `#${"a".repeat(20_001)}`]) {
      const { store, went } = runPage(hash);
      expect(went).toEqual(["/generate"]);
      expect(store.getItem(EXTENSION_BRIEF_KEY)).toBeNull();
    }
    const blocked = { ...memoryStore(), setItem: () => { throw new Error("blocked"); } };
    expect(runPage(`#${enc({ clientName: "A" })}`, blocked).went).toEqual(["/generate"]);
  });
  it("ignores old or malformed briefs and removes them", () => {
    const old = JSON.stringify({ v: 1, data: enc({ clientName: "A" }), savedAt: 0 });
    for (const raw of [old, "{", "null", JSON.stringify({ v: 2 }), JSON.stringify({ v: 1, data: "%%%", savedAt: EXTENSION_BRIEF_TTL_MS })]) {
      const store = memoryStore();
      store.setItem(EXTENSION_BRIEF_KEY, raw);
      expect(takeExtensionBrief(TYPES, store, EXTENSION_BRIEF_TTL_MS + 1)).toBeNull();
      expect(store.getItem(EXTENSION_BRIEF_KEY)).toBeNull();
    }
    expect(takeExtensionBrief(TYPES, null)).toBeNull();
  });
  it("serves a page with no outside scripts, and allows only its own script", async () => {
    const res = GET();
    const html = await res.text();
    const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
    expect(scripts).toHaveLength(1);
    expect(html).not.toMatch(/src=|googletagmanager|_vercel/);
    const hash = createHash("sha256").update(scripts[0][1]).digest("base64");
    expect(res.headers.get("content-security-policy")).toContain(`default-src 'none'; script-src 'sha256-${hash}'`);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
  });
});
