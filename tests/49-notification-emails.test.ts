import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import * as templates from "../lib/email-templates";
import { UNSUBSCRIBE_TYPES } from "../lib/unsubscribe-types";

/**
 * Notification emails, from the route that triggers them to the request sent to Resend.
 * The fake database refuses columns the live one does not have: two of these emails were
 * silently dead because a query named a missing column. No network.
 */
type Row = Record<string, unknown>;

// Columns read from the live database on 2027-01-02, plus update-38.
const COLUMNS: Record<string, string[]> = {
  notifications: "id user_id type document_id document_type title message read created_at email_sent".split(" "),
  proposals: "id user_id client_name project_type status sent_at view_count last_viewed_at follow_up_sent_at follow_up_count signed_at".split(" "),
  contracts: "id user_id party_a_name party_b_name status view_count last_viewed_at".split(" "),
  client_portals: "id user_id token is_active title client_name client_email client_emails_enabled".split(" "),
  portal_messages: "id portal_id sender sender_name content read_by_freelancer created_at".split(" "),
  document_views: "id document_id document_type viewer_ip viewer_ua section_times duration_sec created_at".split(" "),
  notification_preferences: [
    "id", "user_id", "email_enabled", "unsubscribe_token", "portal_invoice_sent", ...UNSUBSCRIBE_TYPES.filter(t => t !== "all"),
  ],
};

let tables: Record<string, Row[]>;
let nextId = 0;
let failUpdates = false;

function from(table: string) {
  const known = COLUMNS[table];
  let mode: "select" | "insert" | "update" = "select";
  let values: Row = {};
  let error: { message: string } | null = null;
  let max = Infinity;
  let newestFirst = false;
  const filters: ((r: Row) => boolean)[] = [];
  const check = (names: string[]) => {
    if (!known) throw new Error(`unexpected table ${table}`);
    const bad = names.find(n => !known.includes(n));
    if (bad) error = { message: `column ${table}.${bad} does not exist` };
  };
  const run = () => {
    if (error || (mode === "update" && failUpdates)) return { data: null, count: null, error: error ?? { message: "update failed" } };
    if (mode === "insert") {
      const row = { id: `n${++nextId}`, created_at: new Date().toISOString(), ...values };
      (tables[table] ??= []).push(row);
      return { data: [row], count: 1, error: null };
    }
    let rows = (tables[table] ?? []).filter(r => filters.every(f => f(r)));
    if (newestFirst) rows = [...rows].reverse();
    rows = rows.slice(0, max);
    if (mode === "update") rows.forEach(r => Object.assign(r, values));
    return { data: rows, count: rows.length, error: null };
  };
  const one = async () => { const r = run(); return { data: r.data?.[0] ?? null, error: r.error }; };
  const filter = (name: string, test: (v: unknown) => boolean) => { check([name]); filters.push(r => test(r[name])); return b; };
  const b = {
    select(cols = "*") { if (cols !== "*") check(cols.split(",").map(c => c.trim())); return b; },
    insert(v: Row) { mode = "insert"; values = v; check(Object.keys(v)); return b; },
    update(v: Row) { mode = "update"; values = v; check(Object.keys(v)); return b; },
    eq: (n: string, v: unknown) => filter(n, x => x === v),
    gte: (n: string, v: string) => filter(n, x => String(x) >= v),
    lt: (n: string, v: never) => filter(n, x => x != null && (x as never) < v),
    order(_: string, o?: { ascending: boolean }) { newestFirst = o?.ascending === false; return b; },
    limit(n: number) { max = n; return b; },
    maybeSingle: one, single: one,
    then: (ok: (r: unknown) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve().then(run).then(ok, bad),
  };
  return b;
}

const OWNER = "owner-1";
let signedInAs: Row | null = null;
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from,
    auth: { admin: { getUserById: async () => ({ data: { user: { email: "owner@example.com" } } }) } },
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: signedInAs } }) } }) }));
vi.mock("@/lib/automations/engine", () => ({ executeAutomations: vi.fn(async () => {}) }));
vi.mock("@/lib/analytics-server", () => ({ trackServer: vi.fn(async () => {}) }));

type Sent = { to: string[]; subject: string; html: string };
let sent: Sent[] = [];
const fetchMock = vi.fn(async (_url: string, init: { body: string }) => { sent.push(JSON.parse(init.body)); return new Response("{}"); });

const { sendNotificationEmail } = await import("../lib/email");
const trackView = (await import("../app/api/track-view/route")).POST;
const portalMessage = (await import("../app/api/portal/message/route")).POST;
const portalNotify = (await import("../app/api/portal/notify/route")).POST;
const unsubscribe = (await import("../app/api/unsubscribe/route")).GET;
const followUps = (await import("../app/api/cron/proposal-follow-ups/route")).GET;

const ID = "11111111-1111-4111-8111-111111111111";
const TOKEN = "a".repeat(32);
const post = (body: unknown) => new NextRequest("http://localhost/api", { method: "POST", body: JSON.stringify(body) });
const get = (query = "", headers = {}) => new NextRequest(`http://localhost/api${query}`, { headers });
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  process.env.RESEND_API_KEY = "test";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://placeholder.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "svc";
  process.env.CRON_SECRET = "cron";
  sent = [];
  signedInAs = null;
  failUpdates = false;
  tables = {
    notification_preferences: [{ id: "p", user_id: OWNER, email_enabled: true, unsubscribe_token: "tok" }],
    proposals: [{ id: ID, user_id: OWNER, client_name: "Asha", project_type: "Website", status: "sent", sent_at: daysAgo(3), view_count: 0, follow_up_count: 0, follow_up_sent_at: null }],
    client_portals: [{ id: "portal", user_id: OWNER, token: TOKEN, is_active: true, title: "Acme", client_email: "client@example.com", client_emails_enabled: true }],
    notifications: [],
  };
});

describe("client viewed your proposal", () => {
  const open = (durationSec = 0) => trackView(post({ documentId: ID, documentType: "proposal", durationSec }));

  it("counts the view and emails the owner once per visit", async () => {
    await open();
    await open(40);
    await open();
    expect(sent.map(s => s.subject)).toEqual(["Asha viewed your proposal"]);
    expect(sent[0].to).toEqual(["owner@example.com"]);
    expect(tables.proposals[0].view_count).toBe(2);
    expect(tables.document_views).toHaveLength(3);
    expect(tables.notifications).toHaveLength(1);
    expect(tables.notifications[0].email_sent).toBe(true);
  });

  it("ignores the owner's own visit and bad ids", async () => {
    signedInAs = { id: OWNER };
    await open();
    signedInAs = null;
    await trackView(post({ documentId: "x", documentType: "proposal" }));
    await trackView(post(null));
    expect(sent).toEqual([]);
    expect(tables.proposals[0].view_count).toBe(0);
  });

  it("fails closed without the server key", async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect((await open()).status).toBe(503);
  });
});

describe("unopened proposal reminder", () => {
  const run = () => followUps(get("", { authorization: "Bearer cron" }));

  it("emails the owner, records it, and waits before the next one", async () => {
    expect(await (await run()).json()).toMatchObject({ ok: true, emailed: 1, errors: 0 });
    await run();
    expect(sent.map(s => s.subject)).toEqual(["Reminder: Asha hasn't opened your proposal yet"]);
    expect(tables.proposals[0].follow_up_count).toBe(1);
    expect(tables.notifications[0]).toMatchObject({ type: "proposal_follow_up", email_sent: true });
  });

  it("leaves out viewed, recent and undated proposals", async () => {
    const base = tables.proposals[0];
    tables.proposals = [{ ...base, view_count: 1 }, { ...base, sent_at: daysAgo(1) }, { ...base, sent_at: null }];
    await run();
    expect(sent).toEqual([]);
  });

  it("needs the cron secret", async () => {
    expect((await followUps(get())).status).toBe(401);
  });
});

describe("client portal", () => {
  it("emails the owner about a client message, once for a burst", async () => {
    const send = (content: string) => portalMessage(post({ token: TOKEN, content, senderName: "Asha <b>" }));
    expect((await send("Hello <script>x</script>")).status).toBe(201);
    expect((await send("Are you there?")).status).toBe(201);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toEqual(["owner@example.com"]);
    expect(sent[0].html).toContain("Hello &lt;script&gt;");
    expect(tables.portal_messages).toHaveLength(2);
  });

  const notify = (event = "freelancer_message") => portalNotify(post({ token: TOKEN, event, data: { messagePreview: "Hi", portalToken: "evil" } }));

  it("lets only the portal's owner email the client", async () => {
    expect((await notify()).status).toBe(401);
    signedInAs = { id: "someone-else", user_metadata: {} };
    expect((await notify()).status).toBe(404);
    expect(sent).toEqual([]);
    signedInAs = { id: OWNER, user_metadata: { full_name: "Ravi" } };
    expect((await notify("client_message")).status).toBe(400);
    expect((await notify()).status).toBe(200);
    expect(sent[0]).toMatchObject({ to: ["client@example.com"], subject: "New message from Ravi" });
    expect(sent[0].html).toContain(`/portal/${TOKEN}`);
    expect(sent[0].html).toContain(`/api/unsubscribe?portal=${TOKEN}`);
  });

  it("stops after the client unsubscribes", async () => {
    signedInAs = { id: OWNER, user_metadata: {} };
    expect((await unsubscribe(get(`?portal=${TOKEN}`))).status).toBe(200);
    await notify();
    expect(sent).toEqual([]);
  });

  it("still emails when update-38 is not applied yet", async () => {
    delete tables.client_portals[0].client_emails_enabled;
    signedInAs = { id: OWNER, user_metadata: {} };
    await notify();
    expect(sent).toHaveLength(1);
  });
});

describe("unsubscribe links", () => {
  const TYPES = [
    "proposal_viewed", "proposal_signed", "proposal_accepted", "proposal_follow_up", "contract_signed", "invoice_sent",
    "invoice_overdue", "payment_received", "payment_failed", "portal_file_uploaded", "portal_message_received",
    "form_submitted", "call_booked",
  ] as const;

  it.each(TYPES)("%s is sent, and its link turns it off", async (type) => {
    await sendNotificationEmail(OWNER, type, { documentId: ID, signedAt: "2027-01-02T05:30:00Z" });
    expect(sent).toHaveLength(1);
    expect(sent[0].html).not.toMatch(/undefined|NaN|Invalid Date/);
    const query = sent[0].html.match(/\/api\/unsubscribe(\?[^"]+)"/)![1].replace(/&amp;/g, "&");
    expect((await unsubscribe(get(query))).status).toBe(200);
    await sendNotificationEmail(OWNER, type, { documentId: ID, signedAt: "2027-01-02T05:30:00Z" });
    expect(sent).toHaveLength(1);
  });

  it("refuses unknown links and says so when saving fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await unsubscribe(get("?token=nope&type=all"))).status).toBe(404);
    expect((await unsubscribe(get("?token=tok&type=id"))).status).toBe(400);
    expect((await unsubscribe(get("?portal=x"))).status).toBe(400);
    failUpdates = true;
    expect((await unsubscribe(get("?token=tok&type=all"))).status).toBe(500);
    expect((await unsubscribe(get(`?portal=${TOKEN}`))).status).toBe(500);
  });
});

describe("templates", () => {
  it("escapes names and text typed by people in every email", () => {
    const evil = '<a href="https://evil.example">x</a>';
    const keys = "clientName signerName acceptorName proposalTitle invoiceNumber amount fileName portalTitle messagePreview freelancerName invoiceTitle formTitle respondentName respondentEmail title when platform".split(" ");
    const data = { ...Object.fromEntries(keys.map(k => [k, evil])), documentType: "proposal", documentId: "d", portalId: "p", portalToken: "t", formId: "f",
      signedAt: "2027-01-02T05:30:00Z", daysSinceSent: 3, daysPastDue: 2, kind: "invite", durationMinutes: 30, meetingLink: null, unsubscribeUrl: "https://x/u" };
    const all = Object.entries(templates).filter(([name]) => name.endsWith("Email"));
    expect(all.length).toBeGreaterThanOrEqual(18);
    for (const [name, make] of all) {
      const { html } = (make as (d: unknown) => { html: string })(data);
      expect(html, name).not.toContain("<a href=\"https://evil.example\"");
      expect(html, name).not.toMatch(/undefined|NaN|for Freelancers|2x more/);
    }
  });

  it("keeps line breaks out of subjects", async () => {
    await sendNotificationEmail(OWNER, "proposal_signed", { signerName: "A\r\nBcc: x@example.com", signedAt: "2027-01-02T05:30:00Z" });
    expect(sent[0].subject).toBe("A Bcc: x@example.com signed your proposal!");
    expect(sent[0].html).toContain("2 Jan 2027, 05:30 UTC");
  });
});
