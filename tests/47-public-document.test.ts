import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { toPublicDocument } from "../lib/public-document";

// Clients read one proposal or contract through the server. These tests pin what may leave it.

const ID = "11111111-1111-4111-8111-111111111111";
let row: Record<string, unknown> | null = null;
let table = "";
const createClient = vi.fn(() => ({
  from(t: string) {
    table = t;
    const b = { select: () => b, eq: () => b, maybeSingle: async () => ({ data: row, error: null }) };
    return b;
  },
}));
vi.mock("@supabase/supabase-js", () => ({ createClient }));
const { POST } = await import("../app/api/public-document/route");
const post = (body: unknown) => POST(new NextRequest("http://localhost/api/public-document", { method: "POST", body: JSON.stringify(body) }));

const SECRET = {
  user_id: "owner", view_password: null, signature_ip: "1.2.3.4", signature_ua: "UA", signature_data: "sig",
  party_a_address: "Home", project_description: "internal", a_future_column: "x",
};

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placeholder.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "svc";
  row = { id: ID, client_name: "Asha", contract_text: "Text", ...SECRET };
});

describe("/api/public-document", () => {
  it("returns only the public fields", async () => {
    const proposal = await (await post({ type: "proposal", id: ID })).json();
    expect(proposal).toEqual({ state: "ok", document: { id: ID, client_name: "Asha" } });
    expect(table).toBe("proposals");
    const contract = await (await post({ type: "contract", id: ID })).json();
    expect(contract).toEqual({ state: "ok", document: { id: ID, contract_text: "Text" } });
    expect(table).toBe("contracts");
  });

  it("refuses anything that is not one document by id", async () => {
    createClient.mockClear();
    for (const body of [null, {}, { type: "proposal" }, { type: "proposal", id: "*" }, { type: "clients", id: ID }, { type: "proposal", id: [ID] }]) {
      expect((await post(body)).status).toBe(404);
    }
    expect(createClient).not.toHaveBeenCalled();
    row = null;
    expect((await post({ type: "proposal", id: ID })).status).toBe(404);
  });

  it("fails closed without the service key", async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect((await post({ type: "proposal", id: ID })).status).toBe(503);
  });
});

describe("password and expiry", () => {
  it("never sends content or the password until the password matches", () => {
    const locked = { id: ID, proposal_text: "Secret", view_password: "pw" };
    expect(toPublicDocument("proposal", locked, undefined)).toEqual({ state: "password_required", wrong: false });
    expect(toPublicDocument("proposal", locked, "no")).toEqual({ state: "password_required", wrong: true });
    expect(toPublicDocument("proposal", locked, "pw")).toEqual({ state: "ok", document: { id: ID, proposal_text: "Secret" } });
  });
  it("sends nothing after expiry, even with the password", () => {
    const old = { id: ID, view_password: "pw", expires_at: "2026-01-01T00:00:00Z" };
    expect(toPublicDocument("proposal", old, "pw", new Date("2026-02-01"))).toEqual({ state: "expired" });
  });
});
