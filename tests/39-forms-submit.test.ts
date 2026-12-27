import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// Server tests for standalone forms (PRD 38): loading a public form and recording a
// submission (validation, honeypot, rate limits, plan limit, client matching and
// creation, mapping, project fields, notification, email, automations), plus the two
// public routes. Supabase is an in-memory fake; no network is used.

type Row = Record<string, unknown>;
interface FakeDb { tables: Record<string, Row[]>; insertError: Record<string, string | undefined>; pro: boolean; seq: number }
const db: FakeDb = { tables: {}, insertError: {}, pro: false, seq: 0 };

function matches(row: Row, filters: [string, string, unknown][]) {
  return filters.every(([op, col, val]) => {
    const v = row[col];
    if (op === "eq") return v === val;
    if (op === "ilike") return typeof v === "string" && v.toLowerCase() === String(val).replace(/\\(.)/g, "$1").toLowerCase();
    if (op === "gte") return typeof v === "string" && v >= String(val);
    return true;
  });
}

function fakeClient() {
  return {
    rpc: async (name: string) => (name === "form_owner_has_pro" ? { data: db.pro, error: null } : { data: null, error: { message: "no rpc" } }),
    from(table: string) {
      const rows = (db.tables[table] ??= []);
      const filters: [string, string, unknown][] = [];
      let mode: "select" | "insert" | "update" = "select";
      let payload: Row = {};
      let head = false;
      let inserted: Row | null = null;
      const result = () => {
        if (mode === "insert") {
          const err = db.insertError[table];
          if (err) return { data: null, error: { message: err } };
          inserted = { id: `${table}-${++db.seq}`, created_at: new Date().toISOString(), ...payload };
          rows.push(inserted);
          return { data: inserted, error: null };
        }
        const found = rows.filter(r => matches(r, filters));
        if (mode === "update") { found.forEach(r => Object.assign(r, payload)); return { data: null, error: null }; }
        return head ? { data: null, count: found.length, error: null } : { data: found, error: null };
      };
      const b = {
        select(_cols?: string, opts?: { head?: boolean }) { head = !!opts?.head; return b; },
        eq(c: string, v: unknown) { filters.push(["eq", c, v]); return b; },
        ilike(c: string, v: unknown) { filters.push(["ilike", c, v]); return b; },
        gte(c: string, v: unknown) { filters.push(["gte", c, v]); return b; },
        order() { return b; },
        limit() { return b; },
        insert(values: Row) { mode = "insert"; payload = values; return b; },
        update(values: Row) { mode = "update"; payload = values; return b; },
        maybeSingle: async () => { const r = result(); return { data: Array.isArray(r.data) ? r.data[0] ?? null : r.data, error: r.error }; },
        single: async () => { const r = result(); return { data: Array.isArray(r.data) ? r.data[0] ?? null : r.data, error: r.error }; },
        then(resolve: (v: unknown) => void, reject?: (e: unknown) => void) { try { resolve(result()); } catch (e) { reject?.(e); } },
      };
      return b;
    },
  };
}

const sendNotificationEmail = vi.hoisted(() => vi.fn(async () => {}));
const executeAutomations = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/lib/email", () => ({ sendNotificationEmail }));
vi.mock("@/lib/automations/engine", () => ({ executeAutomations }));
let adminAvailable = true;
vi.mock("@/lib/portal-server", async (orig) => {
  const real = await orig<typeof import("@/lib/portal-server")>();
  return { ...real, getPortalAdminClient: () => (adminAvailable ? fakeClient() : null) };
});

const { submitFormResponse, loadPublicForm, hashIp } = await import("@/lib/forms-server");
const publicRoute = await import("@/app/api/forms/public/route");
const submitRoute = await import("@/app/api/forms/submit/route");

const TOKEN = "a".repeat(64);
const OWNER = "owner-1";
const FIELDS = [
  { id: "q1", name: "Company", field_type: "text", options: [], required: true },
  { id: "q2", name: "Phone", field_type: "text", options: [], required: false },
  { id: "q3", name: "Budget", field_type: "number", options: [], required: false },
];

function seedForm(extra: Row = {}) {
  db.tables.forms = [{
    id: "form-1", user_id: OWNER, title: "Intake", description: "Tell us", fields: FIELDS, thank_you_message: "Thanks!",
    status: "open", ask_contact: true, create_client_on_submit: true, field_mapping: { q1: "client.company", q2: "client.phone", q3: "project.cf.cf1" },
    portal_id: null, project_id: null, brand: { primaryColor: "#123456", companyName: "Studio", logoUrl: "javascript:alert(1)" }, token: TOKEN, ...extra,
  }];
}

const good = { token: TOKEN, answers: { q1: "Acme", q2: "555", q3: "900" }, name: "Ana", email: "Ana@Example.com", ip: "1.2.3.4" };

beforeEach(() => {
  db.tables = {}; db.insertError = {}; db.pro = false; db.seq = 0; adminAvailable = true;
  sendNotificationEmail.mockClear(); executeAutomations.mockClear();
  seedForm();
});

describe("loadPublicForm", () => {
  it("returns only public fields, cleans the brand and shows the footer on Free", async () => {
    const f = await loadPublicForm(fakeClient() as never, TOKEN);
    expect(f).toMatchObject({ title: "Intake", status: "open", askContact: true, thankYouMessage: "Thanks!", showBranding: true });
    expect(f?.brand).toEqual({ primaryColor: "#123456", companyName: "Studio" });
    expect(f?.fields).toHaveLength(3);
    expect(JSON.stringify(f)).not.toMatch(/owner-1|field_mapping|client\.company/);
  });
  it("hides the footer for Pro owners", async () => {
    db.pro = true;
    expect((await loadPublicForm(fakeClient() as never, TOKEN))?.showBranding).toBe(false);
  });
  it("is null for archived forms and bad tokens", async () => {
    seedForm({ status: "archived" });
    expect(await loadPublicForm(fakeClient() as never, TOKEN)).toBeNull();
    expect(await loadPublicForm(fakeClient() as never, "bad")).toBeNull();
  });
});

describe("submitFormResponse", () => {
  it("records a response, creates a lead client with mapped answers, and notifies", async () => {
    const r = await submitFormResponse(fakeClient() as never, good);
    expect(r).toEqual({ status: 200, body: { ok: true, thankYouMessage: "Thanks!" } });
    const resp = db.tables.form_responses[0];
    expect(resp).toMatchObject({
      form_id: "form-1", user_id: OWNER, respondent_name: "Ana", respondent_email: "ana@example.com",
      answers: { q1: "Acme", q2: "555", q3: 900 }, source: "link", ip_hash: hashIp("1.2.3.4"),
    });
    expect(resp.fields_snapshot).toHaveLength(3);
    const client = db.tables.clients[0];
    expect(client).toMatchObject({ user_id: OWNER, name: "Ana", email: "ana@example.com", company: "Acme", phone: "555", status: "lead", source: "form" });
    expect(resp.client_id).toBe(client.id);
    expect(db.tables.notifications[0]).toMatchObject({ user_id: OWNER, type: "form_submitted", document_type: "form" });
    expect(sendNotificationEmail).toHaveBeenCalledWith(OWNER, "form_submitted", expect.objectContaining({
      formTitle: "Intake", respondentName: "Ana", formAnswerRows: expect.arrayContaining([{ label: "Company", value: "Acme" }]),
    }));
    expect(executeAutomations).toHaveBeenCalledWith(OWNER, "form_submitted", expect.objectContaining({ formId: "form-1", clientId: client.id }));
  });

  it("matches an existing client by email and only fills empty columns", async () => {
    db.tables.clients = [{ id: "c-old", user_id: OWNER, name: "Ana B", email: "ANA@example.com", company: "Old Co", phone: null }];
    await submitFormResponse(fakeClient() as never, good);
    expect(db.tables.clients).toHaveLength(1);
    expect(db.tables.clients[0]).toMatchObject({ company: "Old Co", phone: "555", name: "Ana B" });
    expect(db.tables.form_responses[0].client_id).toBe("c-old");
  });

  it("never matches another owner's client", async () => {
    db.tables.clients = [{ id: "c-other", user_id: "someone-else", name: "X", email: "ana@example.com" }];
    await submitFormResponse(fakeClient() as never, good);
    expect(db.tables.clients).toHaveLength(2);
    expect(db.tables.clients[0].company).toBeUndefined();
    expect(db.tables.clients[1]).toMatchObject({ user_id: OWNER, company: "Acme" });
  });

  it("does not create a client when the switch is off", async () => {
    seedForm({ create_client_on_submit: false });
    await submitFormResponse(fakeClient() as never, good);
    expect(db.tables.clients ?? []).toHaveLength(0);
    expect(db.tables.form_responses[0].client_id).toBeUndefined();
  });

  it("project forms overwrite the project's client and fill project custom fields", async () => {
    seedForm({ project_id: "p1" });
    db.tables.projects = [{ id: "p1", user_id: OWNER, client_id: "c1", custom_fields: { keep: "x" } }];
    db.tables.clients = [{ id: "c1", user_id: OWNER, name: "Acme Inc", email: "boss@acme.io", company: "Old", phone: "1" }];
    db.tables.custom_field_definitions = [{ id: "cf1", user_id: OWNER, entity: "project", name: "Budget", field_type: "number", options: [], required: false, show_in_list: false, position: 0 }];
    await submitFormResponse(fakeClient() as never, good);
    expect(db.tables.clients[0]).toMatchObject({ company: "Acme", phone: "555", email: "boss@acme.io" });
    expect(db.tables.projects[0].custom_fields).toEqual({ keep: "x", cf1: 900 });
    expect(db.tables.form_responses[0]).toMatchObject({ project_id: "p1", client_id: "c1" });
  });

  it("portal forms are marked as portal responses and use the portal's client", async () => {
    seedForm({ portal_id: "po1" });
    db.tables.client_portals = [{ id: "po1", user_id: OWNER, client_email: "client@co.io" }];
    db.tables.clients = [{ id: "c9", user_id: OWNER, name: "Co", email: "client@co.io", company: "Before" }];
    await submitFormResponse(fakeClient() as never, good);
    expect(db.tables.form_responses[0]).toMatchObject({ source: "portal", portal_id: "po1", client_id: "c9" });
    expect(db.tables.clients[0].company).toBe("Acme");
  });

  it("rejects missing required answers and bad contact details with field errors", async () => {
    const r = await submitFormResponse(fakeClient() as never, { ...good, answers: { q1: "" }, email: "nope" });
    expect(r.status).toBe(400);
    if (r.status === 400) expect(Object.keys(r.body.fieldErrors ?? {}).sort()).toEqual(["_email", "q1"]);
    expect(db.tables.form_responses ?? []).toHaveLength(0);
  });

  it("skips contact checks when the form does not ask for them", async () => {
    seedForm({ ask_contact: false, create_client_on_submit: true });
    const r = await submitFormResponse(fakeClient() as never, { ...good, name: undefined, email: undefined });
    expect(r.status).toBe(200);
    expect(db.tables.form_responses[0]).toMatchObject({ respondent_name: null, respondent_email: null });
    expect(db.tables.clients ?? []).toHaveLength(0);
  });

  it("silently drops honeypot submissions", async () => {
    const r = await submitFormResponse(fakeClient() as never, { ...good, website: "http://spam.example" });
    expect(r.status).toBe(200);
    expect(db.tables.form_responses ?? []).toHaveLength(0);
    expect(sendNotificationEmail).not.toHaveBeenCalled();
  });

  it("refuses closed, archived and unknown forms", async () => {
    seedForm({ status: "closed" });
    expect((await submitFormResponse(fakeClient() as never, good)).status).toBe(409);
    seedForm({ status: "archived" });
    expect((await submitFormResponse(fakeClient() as never, good)).status).toBe(404);
    expect((await submitFormResponse(fakeClient() as never, { ...good, token: "b".repeat(64) })).status).toBe(404);
    expect((await submitFormResponse(fakeClient() as never, { ...good, token: 7 })).status).toBe(404);
  });

  it("rate limits by IP", async () => {
    const now = new Date().toISOString();
    db.tables.form_responses = Array.from({ length: 10 }, (_, i) => ({ id: `r${i}`, form_id: "other", ip_hash: hashIp("1.2.3.4"), created_at: now }));
    const r = await submitFormResponse(fakeClient() as never, good);
    expect(r.status).toBe(429);
    expect(await submitFormResponse(fakeClient() as never, { ...good, ip: "9.9.9.9" })).toMatchObject({ status: 200 });
  });

  it("maps the monthly plan limit to a polite 403", async () => {
    db.insertError.form_responses = "form_response_limit: the Free plan allows 25 form responses per month";
    const r = await submitFormResponse(fakeClient() as never, good);
    expect(r.status).toBe(403);
    expect(sendNotificationEmail).not.toHaveBeenCalled();
  });

  it("other insert failures are a 500 and nothing else runs", async () => {
    db.insertError.form_responses = "boom";
    expect((await submitFormResponse(fakeClient() as never, good)).status).toBe(500);
    expect(executeAutomations).not.toHaveBeenCalled();
  });
});

describe("public routes", () => {
  const get = (q: string) => publicRoute.GET(new NextRequest(`http://localhost/api/forms/public${q}`));
  const post = (body: string, headers: Record<string, string> = {}) =>
    submitRoute.POST(new NextRequest("http://localhost/api/forms/submit", { method: "POST", body, headers: { "content-type": "application/json", "x-forwarded-for": "5.6.7.8, 10.0.0.1", ...headers } }));

  it("GET returns the form, 404 for bad tokens, 503 without the service key", async () => {
    const ok = await get(`?token=${TOKEN}`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("no-store");
    expect((await ok.json()).form.title).toBe("Intake");
    expect((await get("?token=bad")).status).toBe(404);
    adminAvailable = false;
    expect((await get(`?token=${TOKEN}`)).status).toBe(503);
  });

  it("POST submits and uses the first forwarded IP", async () => {
    const res = await post(JSON.stringify(good));
    expect(res.status).toBe(200);
    expect(db.tables.form_responses[0].ip_hash).toBe(hashIp("5.6.7.8"));
  });

  it("POST rejects bad JSON, oversize bodies, and fails closed without the key", async () => {
    expect((await post("{not json")).status).toBe(400);
    expect((await post("[1,2]")).status).toBe(400);
    expect((await post(JSON.stringify({ ...good, answers: { q1: "x".repeat(70_000) } }))).status).toBe(413);
    adminAvailable = false;
    expect((await post(JSON.stringify(good))).status).toBe(503);
  });
});
