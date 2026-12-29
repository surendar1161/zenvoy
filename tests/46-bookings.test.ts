import { beforeEach, describe, expect, it, vi } from "vitest";
import { bookingEmails, buildIcs, type BookingRow } from "../lib/booking-invite";
import { readBookingInput } from "../lib/booking-input";
import { buildSchedulingUrl, detectPlatform, formatMeetingTime, normalizeHttpsLink, readCalendlyBooking } from "../lib/scheduling";

type Row = Record<string, any>;
const tables: Record<string, Row[]> = {};
let configured = true;

/** Just enough of the Supabase query builder for these routes. */
function fakeDb() {
  return {
    from(name: string) {
      const rows = (tables[name] ??= []);
      const tests: ((r: Row) => boolean)[] = [];
      let run = () => rows.filter(r => tests.every(t => t(r)));
      let head = false;
      const q: any = {
        select: (_c: string, o?: { head?: boolean }) => { head = !!o?.head; return q; },
        eq: (k: string, v: unknown) => { tests.push(r => r[k] === v); return q; },
        ilike: (k: string, v: string) => { tests.push(r => String(r[k]).toLowerCase() === v.toLowerCase()); return q; },
        gte: (k: string, v: string) => { tests.push(r => r[k] >= v); return q; },
        order: () => q, limit: () => q,
        insert: (v: Row) => { const row = { id: `${name}-${rows.length + 1}`, created_at: new Date().toISOString(), ...v }; rows.push(row); run = () => [row]; return q; },
        update: (v: Row) => { const find = run; run = () => find().map(r => Object.assign(r, v)); return q; },
        maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
        single: async () => ({ data: run()[0] ?? null, error: null }),
        then: (ok: any) => { const d = run(); return Promise.resolve(ok({ data: head ? null : d, count: d.length, error: null })); },
      };
      return q;
    },
  };
}

vi.mock("@/lib/portal-server", async (original) => ({
  ...(await original<object>()), getPortalAdminClient: () => (configured ? fakeDb() : null),
}));
const notified = vi.fn(async () => {});
vi.mock("@/lib/email", async (original) => ({ ...(await original<object>()), sendNotificationEmail: notified }));

const { GET } = await import("../app/api/scheduling/route");
const { POST } = await import("../app/api/scheduling/booked/route");
const { notifyBookingClient, BOOKING_EMAILS_PER_DAY } = await import("../lib/booking-notify");

const PROPOSAL = "11111111-1111-4111-8111-111111111111";
const TOKEN = "a".repeat(32);
const EVENT = "https://api.calendly.com/scheduled_events/ABCDEF1234567890";
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
const link = async (id = PROPOSAL) => (await GET({ nextUrl: new URL(`https://x.test/?proposal=${id}`) } as any)).json();
const book = (body: object) => POST(new Request("https://x.test", { method: "POST", body: JSON.stringify(body) }) as any);

beforeEach(() => {
  configured = true;
  notified.mockClear();
  for (const k of Object.keys(tables)) delete tables[k];
  tables.proposals = [{ id: PROPOSAL, user_id: "u1", client_name: "Asha", signer_name: "Asha Rao", signer_email: "asha@client.test", signed_at: inDays(-1), accepted_at: null, show_scheduling: true }];
  tables.client_portals = [{ id: "p1", user_id: "u1", token: TOKEN, is_active: true, client_name: "Ben", client_email: "ben@client.test" }];
  tables.profiles = [{ id: "u1", full_name: "Sam", freelancer_email: "sam@work.test", scheduling_enabled: true, scheduling_link: "https://calendly.com/sam/30min" }];
  tables.clients = [{ id: "c1", user_id: "u1", email: "Asha@Client.test" }, { id: "c2", user_id: "u2", email: "ben@client.test" }];
});

describe("booking link for clients", () => {
  it("is returned for a signed proposal, and nothing else is", async () => {
    expect(await link()).toEqual({ link: "https://calendly.com/sam/30min" });
  });
  it.each([
    ["unsigned", () => { tables.proposals[0].signed_at = null; }],
    ["hidden on this proposal", () => { tables.proposals[0].show_scheduling = false; }],
    ["switched off", () => { tables.profiles[0].scheduling_enabled = false; }],
    ["an unsafe address", () => { tables.profiles[0].scheduling_link = "javascript:alert(1)"; }],
  ])("is null when %s", async (_n, change) => { change(); expect(await link()).toEqual({ link: null }); });
  it("fails loudly without the service key", async () => {
    configured = false;
    expect((await GET({ nextUrl: new URL("https://x.test/?proposal=" + PROPOSAL) } as any)).status).toBe(503);
  });
});

describe("a client reports a booked call", () => {
  it("saves it for the right freelancer, links the client and tells the freelancer", async () => {
    const res = await book({ proposalId: PROPOSAL, eventUri: EVENT, timezone: "Asia/Kolkata" });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true });
    expect(tables.bookings).toHaveLength(1);
    expect(tables.bookings[0]).toMatchObject({ user_id: "u1", proposal_id: PROPOSAL, source: "proposal", client_id: "c1", client_email: "asha@client.test", scheduled_at: null, status: "pending" });
    expect(tables.notifications[0]).toMatchObject({ user_id: "u1", type: "call_booked" });
    expect(notified).toHaveBeenCalledTimes(1);
  });
  it("treats a repeat, or the time added afterwards, as the same call", async () => {
    await book({ proposalId: PROPOSAL, eventUri: EVENT });
    await book({ proposalId: PROPOSAL, eventUri: EVENT });
    const at = inDays(3);
    expect((await book({ proposalId: PROPOSAL, scheduledAt: at })).status).toBe(200);
    expect(tables.bookings).toHaveLength(1);
    expect(tables.bookings[0].scheduled_at).toBe(at);
    expect(notified).toHaveBeenCalledTimes(1);
  });
  it("works from a portal without linking another freelancer's client", async () => {
    await book({ portalToken: TOKEN });
    expect(tables.bookings[0]).toMatchObject({ source: "portal", portal_id: "p1", client_name: "Ben", client_id: null });
  });
  it("stops at 5 a day", async () => {
    for (let i = 0; i < 5; i++) expect((await book({ proposalId: PROPOSAL, eventUri: `${EVENT}${i}` })).status).toBe(201);
    expect((await book({ proposalId: PROPOSAL, eventUri: `${EVENT}9` })).status).toBe(429);
  });
  it("refuses unknown links, unsigned proposals and past times", async () => {
    expect((await book({ portalToken: "b".repeat(32) })).status).toBe(404);
    expect((await book({ proposalId: PROPOSAL, scheduledAt: inDays(-1) })).status).toBe(400);
    tables.proposals[0].signed_at = null;
    expect((await book({ proposalId: PROPOSAL })).status).toBe(404);
    expect(tables.bookings ?? []).toHaveLength(0);
  });
});

const meeting: BookingRow = { id: "b1", title: "Kickoff; plan, scope", scheduled_at: inDays(2), duration_minutes: 45, timezone: "Asia/Kolkata", status: "pending", meeting_link: "https://zoom.us/j/1", client_name: "Asha", client_email: "asha@client.test" };
const kinds = (a: BookingRow | null, b: BookingRow | null) => bookingEmails(a, b).map(e => `${e.kind}:${e.to}`);

describe("which emails a client gets", () => {
  it("invites, updates and cancels", () => {
    expect(kinds(null, meeting)).toEqual(["invite:asha@client.test"]);
    expect(kinds(meeting, { ...meeting, scheduled_at: inDays(4) })).toEqual(["update:asha@client.test"]);
    expect(kinds(meeting, { ...meeting, status: "cancelled" })).toEqual(["cancel:asha@client.test"]);
    expect(kinds(meeting, null)).toEqual(["cancel:asha@client.test"]);
    expect(kinds(meeting, { ...meeting, client_email: "new@client.test" })).toEqual(["cancel:asha@client.test", "invite:new@client.test"]);
  });
  it("stays quiet when nothing the client sees changed, or the meeting is over", () => {
    expect(kinds(meeting, { ...meeting, status: "confirmed" })).toEqual([]);
    expect(kinds(meeting, { ...meeting, status: "completed" })).toEqual([]);
    expect(kinds(null, { ...meeting, scheduled_at: inDays(-1) })).toEqual([]);
    expect(kinds(null, { ...meeting, scheduled_at: null })).toEqual([]);
    expect(kinds({ ...meeting, scheduled_at: inDays(-1) }, null)).toEqual([]);
  });
});

describe("the client email", () => {
  const sent: any[] = [];
  beforeEach(() => {
    sent.length = 0;
    vi.stubEnv("RESEND_API_KEY", "test");
    vi.stubGlobal("fetch", async (_u: string, o: { body: string }) => { sent.push(JSON.parse(o.body)); return new Response("{}"); });
  });
  const user = { id: "u1", email: "login@work.test" } as any;

  it("has the local time, a reply address and a calendar file", async () => {
    expect(await notifyBookingClient(fakeDb() as any, user, null, { ...meeting, title: "<b>Hi</b>" })).toEqual({ sent: 1, failed: 0 });
    expect(sent[0]).toMatchObject({ to: ["asha@client.test"], reply_to: "sam@work.test" });
    expect(sent[0].html).toContain("&lt;b&gt;Hi&lt;/b&gt;");
    expect(sent[0].html).not.toContain("Unsubscribe");
    expect(sent[0].html).toContain(formatMeetingTime(meeting.scheduled_at!, "Asia/Kolkata"));
    expect(Buffer.from(sent[0].attachments[0].content, "base64").toString()).toContain("METHOD:REQUEST");
  });
  it("stops at the daily limit and says so", async () => {
    tables.notifications = Array.from({ length: BOOKING_EMAILS_PER_DAY }, () => ({ user_id: "u1", type: "booking_email_sent", created_at: new Date().toISOString() }));
    expect(await notifyBookingClient(fakeDb() as any, user, null, meeting)).toMatchObject({ sent: 0, failed: 1 });
    expect(sent).toHaveLength(0);
  });
});

describe("calendar file", () => {
  const organizer = { name: 'Sam "S"\r\nX:1', email: "sam@work.test" };
  it("is well formed and can't be broken by names or titles", () => {
    const ics = buildIcs("invite", { ...meeting, title: "Long ₹ title; ".repeat(12) + "\nATTENDEE:evil" }, organizer, "asha@client.test");
    expect(ics.split("\r\n").every(l => Buffer.byteLength(l) <= 75)).toBe(true);
    const lines = ics.replace(/\r\n /g, "").split("\r\n");
    expect(lines.filter(l => l.startsWith("ATTENDEE"))).toHaveLength(1);
    expect(lines.some(l => l.startsWith("X:1"))).toBe(false);
    expect(lines.find(l => l.startsWith("SUMMARY"))).toContain("\\;");
  });
  it("cancels the same event it created", () => {
    const uid = (s: string) => s.match(/UID:.*/)![0];
    const cancel = buildIcs("cancel", meeting, organizer, "asha@client.test");
    expect(cancel).toContain("METHOD:CANCEL");
    expect(uid(cancel)).toBe(uid(buildIcs("invite", meeting, organizer, "asha@client.test")));
  });
});

describe("links and input", () => {
  it("accepts only https links", () => {
    expect(normalizeHttpsLink("calendly.com/sam")).toBe("https://calendly.com/sam");
    for (const bad of ["javascript:alert(1)", "http://x.test/", "data:text/html,x", "", null]) expect(normalizeHttpsLink(bad)).toBeNull();
  });
  it("isn't fooled by look-alike hosts", () => {
    expect(detectPlatform("https://calendly.com.evil.test/x")).toBe("custom");
    expect(detectPlatform("https://notcal.com/x")).toBe("custom");
    expect(detectPlatform("https://app.cal.com/x")).toBe("cal_com");
  });
  it("pre-fills Calendly and asks it to report bookings", () => {
    const url = new URL(buildSchedulingUrl("https://calendly.com/sam/30min?month=1", { name: "Asha Rao", email: "a@b.test", embedDomain: "www.signtoship.com" }));
    expect(Object.fromEntries(url.searchParams)).toEqual({ month: "1", name: "Asha Rao", email: "a@b.test", embed_domain: "www.signtoship.com", embed_type: "Inline" });
  });
  it("believes booking messages only from Calendly", () => {
    const data = { event: "calendly.event_scheduled", payload: { event: { uri: EVENT } } };
    expect(readCalendlyBooking("https://calendly.com", data)).toEqual({ eventUri: EVENT });
    expect(readCalendlyBooking("https://evil.test", data)).toBeNull();
    expect(readCalendlyBooking("https://calendly.com", { event: "calendly.page_height" })).toBeNull();
  });
  it("checks booking fields", () => {
    expect(readBookingInput({ title: " Call ", meeting_link: "zoom.us/j/1", scheduled_at: null })).toEqual({ ok: true, values: { title: "Call", meeting_link: "https://zoom.us/j/1", scheduled_at: null } });
    for (const bad of [{ title: "" }, { client_email: "a@b.test, c@d.test" }, { meeting_link: "javascript:1" }, { scheduled_at: "soon" }, { status: "x" }, { duration_minutes: 0 }]) {
      expect(readBookingInput(bad).ok).toBe(false);
    }
  });
});
