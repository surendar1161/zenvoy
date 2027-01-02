import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { generationError } from "../lib/generation-error";

// The mobile app signs in with a token instead of a cookie. These tests pin that the token reaches
// the database (so row-level security applies to that user) and that plan limits stop AI generation.

type Row = Record<string, unknown>;
let cookieUser: Row | null;
let tables: Record<string, Row | null>;
let counts: Record<string, number>;
let dbError: { message: string } | null;
let used: string[]; // which client read each table: "cookie:<table>" or "token:<table>"
let filters: unknown[][];
const tokenClient = vi.fn();
const stream = vi.fn(async () => "AI text");

function fakeDb(kind: string, getUser: (t?: string) => unknown) {
  return {
    auth: { getUser: async (t?: string) => ({ data: { user: getUser(t) } }) },
    from(table: string) {
      used.push(`${kind}:${table}`);
      const result = () => ({ data: tables[table] ?? null, count: counts[table] ?? 0, error: dbError });
      const b: any = {
        select: () => b, gte: () => b, neq: () => b, update: () => b, insert: () => b,
        eq: (c: string, v: unknown) => { filters.push([table, c, v]); return b; },
        single: async () => result(), maybeSingle: async () => result(),
        then: (ok: (v: unknown) => unknown) => Promise.resolve(result()).then(ok),
      };
      return b;
    },
  };
}
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => fakeDb("cookie", () => cookieUser) }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: (...args: unknown[]) => {
    tokenClient(...args);
    return fakeDb("token", t => (t === "good" ? { id: "app-user", email: "a@example.com", user_metadata: {} } : null));
  },
}));
vi.mock("@/lib/ai-client", () => ({ streamWithFallback: stream, completeWithFallback: stream }));
const pdf = vi.fn((_doc: unknown) => Buffer.from("%PDF"));
vi.mock("@/lib/pdf/render", () => ({ renderProposalPdf: pdf, renderContractPdf: pdf, renderInvoicePdf: pdf }));

const usage = await import("../app/api/usage/route");
const proposal = await import("../app/api/generate-proposal/route");
const contract = await import("../app/api/generate-contract/route");
const prefs = await import("../app/api/notifications/preferences/route");
const pdfs = {
  proposals: await import("../app/api/pdf/proposal/[id]/route"),
  contracts: await import("../app/api/pdf/contract/[id]/route"),
  invoices: await import("../app/api/pdf/invoice/[id]/route"),
};

const req = (token?: string, body?: unknown) =>
  new NextRequest("http://localhost/api/x", {
    method: body ? "POST" : "GET",
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
const PROPOSAL = { totalBudget: 100, depositPercent: 50, tone: "professional", currency: "USD" };
const CONTRACT = { contractTypeId: "nda", state: "Texas", partyA: { role: "A", name: "A" }, partyB: { role: "B", name: "B" }, fields: {} };
const past = "2020-01-01T00:00:00Z";
const future = new Date(Date.now() + 864e5).toISOString();

beforeEach(() => {
  cookieUser = null;
  tables = { subscriptions: { plan: "free" }, profiles: { trial_ends_at: past } };
  counts = {};
  dbError = null;
  used = [];
  filters = [];
  tokenClient.mockClear();
  stream.mockClear();
  pdf.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("signing in with a token", () => {
  it("refuses every route without a valid sign-in, before reading data or calling AI", async () => {
    for (const t of [undefined, "bad", ""]) {
      const p = { params: { id: "x" } };
      const all = [() => usage.GET(req(t)), () => prefs.GET(req(t)), () => proposal.POST(req(t, PROPOSAL)), () => contract.POST(req(t, CONTRACT)), ...Object.values(pdfs).map(r => () => r.GET(req(t), p))];
      for (const call of all) expect((await call()).status).toBe(401);
    }
    expect(used).toEqual([]);
    expect(stream).not.toHaveBeenCalled();
  });

  it("reads the database as the app user, never with the cookie client or the service key", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    counts = { proposals: 3 };
    const body = await (await usage.GET(req("good"))).json();
    expect(body.proposals).toEqual({ used: 3, limit: 5 });
    expect(used.every(u => u.startsWith("token:"))).toBe(true);
    const [, key, options] = tokenClient.mock.calls[0];
    expect(key).toBe("anon-key");
    expect(options.global.headers.Authorization).toBe("Bearer good");
  });

  it("returns only the user's own PDFs", async () => {
    for (const [table, route] of Object.entries(pdfs)) {
      expect((await route.GET(req("good"), { params: { id: "doc" } })).status).toBe(404);
      tables[table] = { id: "doc-12345678" };
      const res = await route.GET(req("good"), { params: { id: "doc" } });
      expect(res.headers.get("content-type")).toBe("application/pdf");
      expect(filters).toContainEqual([table, "user_id", "app-user"]);
    }
  });

  it("still uses the cookie on the website", async () => {
    cookieUser = { id: "web-user" };
    expect((await usage.GET(req())).status).toBe(200);
    expect(used.every(u => u.startsWith("cookie:"))).toBe(true);
    expect(tokenClient).not.toHaveBeenCalled();
  });
});

describe("monthly limits", () => {
  const cases = [["proposals", 5, proposal, PROPOSAL], ["contracts", 2, contract, CONTRACT]] as const;
  for (const [kind, limit, route, body] of cases) {
    it(`stops AI ${kind} at the Free limit and not before`, async () => {
      counts = { [kind]: limit - 1 };
      expect((await route.POST(req("good", body))).status).toBe(200);
      stream.mockClear();
      counts = { [kind]: limit };
      const res = await route.POST(req("good", body));
      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.code).toBe("plan_limit");
      expect(json.error).toContain(`all ${limit} ${kind}`);
      expect(json.error).not.toMatch(/https?:|\$|₹|upgrade|website/i);
      expect(stream).not.toHaveBeenCalled();
    });

    it(`does not limit ${kind} on a paid plan or during the trial`, async () => {
      counts = { [kind]: 99 };
      tables.subscriptions = { plan: "pro" };
      expect((await route.POST(req("good", body))).status).toBe(200);
      tables.subscriptions = { plan: "free" };
      tables.profiles = { trial_ends_at: future };
      expect((await route.POST(req("good", body))).status).toBe(200);
    });
  }

  it("does not block a customer when the plan cannot be read, and usage says so", async () => {
    counts = { proposals: 99 };
    dbError = { message: "down" };
    expect((await proposal.POST(req("good", PROPOSAL))).status).toBe(200);
    expect((await usage.GET(req("good"))).status).toBe(503);
  });
});

describe("message on the website", () => {
  const res = (body: string) => new Response(body, { status: 403 });
  it("adds the upgrade hint only for a plan limit", async () => {
    expect((await generationError(res(JSON.stringify({ error: "Used.", code: "plan_limit" })))).message).toBe("Used. Upgrade on the Subscription page to create more.");
    for (const b of ["<html>", JSON.stringify({ error: "secret detail" })]) {
      expect((await generationError(res(b))).message).toBe("Generation failed. Please try again.");
    }
  });
});
