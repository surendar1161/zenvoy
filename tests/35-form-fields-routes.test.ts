import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// Route tests for PRD 11: /api/sign-document and /api/accept-document must refuse
// incomplete client forms and store normalized answers with the signature.
// Supabase, email, automations and analytics are faked, so no network is needed.

type Row = Record<string, unknown>;
const db: { rows: Record<string, Row>; updates: { table: string; values: Row }[]; inserts: { table: string; values: Row }[] } = {
  rows: {}, updates: [], inserts: [],
};

function fakeClient() {
  return {
    from(table: string) {
      let pendingUpdate: Row | null = null;
      const filters: [string, string, unknown][] = [];
      const rowFor = () => {
        const id = filters.find(f => f[0] === "eq" && f[1] === "id")?.[2] as string;
        return db.rows[`${table}:${id}`] ?? null;
      };
      const builder = {
        select() { return builder; },
        eq(col: string, val: unknown) { filters.push(["eq", col, val]); return builder; },
        neq(col: string, val: unknown) { filters.push(["neq", col, val]); return builder; },
        maybeSingle: async () => ({ data: rowFor(), error: null }),
        update(values: Row) { pendingUpdate = values; return builder; },
        insert: async (values: Row) => { db.inserts.push({ table, values }); return { error: null }; },
        then(resolve: (v: { error: null }) => void) {
          if (pendingUpdate) db.updates.push({ table, values: pendingUpdate });
          resolve({ error: null });
        },
      };
      return builder;
    },
  };
}

vi.mock("@supabase/supabase-js", () => ({ createClient: () => fakeClient() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => fakeClient() }));
const sendNotificationEmail = vi.fn(async (..._args: unknown[]) => undefined);
vi.mock("@/lib/email", () => ({ sendNotificationEmail }));
vi.mock("@/lib/automations/engine", () => ({ executeAutomations: vi.fn(async () => undefined) }));
vi.mock("@/lib/analytics-server", () => ({ trackServer: vi.fn(async () => undefined) }));

const { POST: signPOST } = await import("../app/api/sign-document/route");
const { POST: acceptPOST } = await import("../app/api/accept-document/route");

const FIELDS = [
  { id: "legal", name: "Legal name", field_type: "text", options: [], required: true },
  { id: "start", name: "Start date", field_type: "date", options: [], required: false },
];

function req(url: string, body: Row) {
  return new NextRequest(`http://localhost${url}`, {
    method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" },
  });
}
const signBody = (extra: Row = {}) => ({
  documentId: "d1", documentType: "proposal", signerName: "Ana", signatureData: "Ana", signatureType: "typed", ...extra,
});

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placeholder.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "svc";
  db.rows = {};
  db.updates = [];
  db.inserts = [];
  sendNotificationEmail.mockClear();
});

describe("POST /api/sign-document with a client form", () => {
  it("refuses to sign when a required answer is missing, and writes nothing", async () => {
    db.rows["proposals:d1"] = { id: "d1", user_id: "u1", client_name: "Acme", status: "sent", form_fields: FIELDS, form_answers: null };
    const res = await signPOST(req("/api/sign-document", signBody({ formAnswers: { start: "2027-01-15" } })));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.fieldErrors).toEqual({ legal: "Legal name is required." });
    expect(db.updates).toHaveLength(0);
  });

  it("refuses when the client sends no answers at all", async () => {
    db.rows["proposals:d1"] = { id: "d1", user_id: "u1", status: "sent", form_fields: FIELDS };
    const res = await signPOST(req("/api/sign-document", signBody()));
    expect(res.status).toBe(400);
    expect(db.updates).toHaveLength(0);
  });

  it("signs and stores normalized answers with the signature", async () => {
    db.rows["proposals:d1"] = { id: "d1", user_id: "u1", client_name: "Acme", status: "sent", form_fields: FIELDS, form_answers: null };
    const res = await signPOST(req("/api/sign-document", signBody({ formAnswers: { legal: "  Acme Ltd ", start: "2027-01-15", sneaky: "x" } })));
    expect(res.status).toBe(200);
    const update = db.updates.find(u => u.table === "proposals")!;
    expect(update.values.form_answers).toEqual({ legal: "Acme Ltd", start: "2027-01-15" });
    expect(update.values.status).toBe("accepted");
    expect(update.values.signer_name).toBe("Ana");
    // The owner's email gets the answers as label/value rows.
    expect(sendNotificationEmail.mock.calls[0][2]).toMatchObject({
      formAnswerRows: [{ label: "Legal name", value: "Acme Ltd" }, { label: "Start date", value: "Jan 15, 2027" }],
    });
  });

  it("stores null answers when the document has no form", async () => {
    db.rows["contracts:d1"] = { id: "d1", user_id: "u1", status: "reviewed", form_fields: [] };
    const res = await signPOST(req("/api/sign-document", signBody({ documentType: "contract", formAnswers: { junk: 1 } })));
    expect(res.status).toBe(200);
    expect(db.updates[0].values.form_answers).toBeNull();
  });

  it("still signs on a database without update-34 and does not write form_answers", async () => {
    db.rows["contracts:d1"] = { id: "d1", user_id: "u1", status: "reviewed" };
    const res = await signPOST(req("/api/sign-document", signBody({ documentType: "contract" })));
    expect(res.status).toBe(200);
    expect(db.updates[0].values).not.toHaveProperty("form_answers");
    expect(db.updates[0].values.status).toBe("signed");
    expect(sendNotificationEmail.mock.calls[0][2]).not.toHaveProperty("formAnswerRows");
  });

  it("keeps the existing 409 for an already-signed contract", async () => {
    db.rows["contracts:d1"] = { id: "d1", user_id: "u1", status: "signed", form_fields: FIELDS };
    const res = await signPOST(req("/api/sign-document", signBody({ documentType: "contract" })));
    expect(res.status).toBe(409);
  });
});

describe("POST /api/accept-document with a client form", () => {
  it("does not let 'Accept without signing' skip required answers", async () => {
    db.rows["proposals:d1"] = { id: "d1", user_id: "u1", client_name: "Acme", status: "sent", form_fields: FIELDS };
    const res = await acceptPOST(req("/api/accept-document", { documentId: "d1", documentType: "proposal", acceptorName: "Ana" }));
    expect(res.status).toBe(400);
    expect((await res.json()).fieldErrors).toHaveProperty("legal");
    expect(db.updates).toHaveLength(0);
  });

  it("accepts and stores the answers", async () => {
    db.rows["proposals:d1"] = { id: "d1", user_id: "u1", client_name: "Acme", status: "sent", form_fields: FIELDS };
    const res = await acceptPOST(req("/api/accept-document", {
      documentId: "d1", documentType: "proposal", acceptorName: "Ana", formAnswers: { legal: "Acme Ltd" },
    }));
    expect(res.status).toBe(200);
    expect(db.updates[0].values).toMatchObject({ status: "accepted", form_answers: { legal: "Acme Ltd" } });
    expect(sendNotificationEmail.mock.calls[0][2]).toMatchObject({ formAnswerRows: [{ label: "Legal name", value: "Acme Ltd" }, { label: "Start date", value: "—" }] });
  });

  it("accepts a document without a form as before", async () => {
    db.rows["proposals:d1"] = { id: "d1", user_id: "u1", client_name: "Acme", status: "sent" };
    const res = await acceptPOST(req("/api/accept-document", { documentId: "d1", documentType: "proposal" }));
    expect(res.status).toBe(200);
    expect(db.updates[0].values).not.toHaveProperty("form_answers");
  });
});

describe("signing and accepting go through the server key only", () => {
  const accept = { documentId: "d1", documentType: "proposal" };

  it("fails closed without the service key", async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    db.rows["proposals:d1"] = { id: "d1", status: "sent" };
    expect((await signPOST(req("/api/sign-document", signBody()))).status).toBe(503);
    expect((await acceptPOST(req("/api/accept-document", accept))).status).toBe(503);
    expect(db.updates).toHaveLength(0);
  });

  it("does not overwrite an accepted proposal", async () => {
    db.rows["proposals:d1"] = { id: "d1", status: "accepted", signer_name: "Ana" };
    expect((await signPOST(req("/api/sign-document", signBody()))).status).toBe(409);
    expect((await acceptPOST(req("/api/accept-document", accept))).status).toBe(409);
    expect(db.updates).toHaveLength(0);
  });

  it("does not accept a contract or an unknown document", async () => {
    db.rows["contracts:d1"] = { id: "d1", status: "reviewed" };
    expect((await acceptPOST(req("/api/accept-document", { ...accept, documentType: "contract" }))).status).toBe(400);
    expect((await acceptPOST(req("/api/accept-document", accept))).status).toBe(404);
    expect(db.updates).toHaveLength(0);
  });
});
