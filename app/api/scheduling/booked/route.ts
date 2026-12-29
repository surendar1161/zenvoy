import { NextRequest, NextResponse } from "next/server";
import { sendNotificationEmail } from "@/lib/email";
import { escapeLike, getPortalAdminClient } from "@/lib/portal-server";
import { PLATFORM_LABELS, detectPlatform, formatMeetingTime, isCalendlyEventUri, validTimezone } from "@/lib/scheduling";
import { findSchedulingSource } from "@/lib/scheduling-server";

// A client booked a call through the freelancer's own booking link. Saves it in Bookings and tells
// the freelancer. Calendly reports the booking but not its time, so the time is optional.
// POST { proposalId | portalToken, eventUri?, scheduledAt?, timezone? }

const DAY = 86_400_000;
/** A second report this soon is the same call (for example, the client adding the time). */
const SAME_CALL_MS = 10 * 60_000;
const MAX_PER_DAY = 5;

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  let scheduledAt: string | null = null;
  if (body?.scheduledAt) {
    const at = new Date(String(body.scheduledAt)).getTime();
    if (Number.isNaN(at) || at < Date.now() || at > Date.now() + 366 * DAY) {
      return NextResponse.json({ error: "Choose a time in the future, within the next year." }, { status: 400 });
    }
    scheduledAt = new Date(at).toISOString();
  }
  const timezone = validTimezone(body?.timezone);
  const eventNote = isCalendlyEventUri(body?.eventUri) ? `Calendly event: ${body.eventUri}` : null;

  const db = getPortalAdminClient();
  if (!db) {
    console.error("[scheduling] SUPABASE_SERVICE_ROLE_KEY is not set; bookings cannot be saved");
    return NextResponse.json({ error: "Scheduling is not configured" }, { status: 503 });
  }
  const source = await findSchedulingSource(db, { proposalId: body?.proposalId, portalToken: body?.portalToken });
  if (!source) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const column = source.kind === "proposal" ? "proposal_id" : "portal_id";
  const { data: recent, error: recentError } = await db.from("bookings")
    .select("id, scheduled_at, description, created_at")
    .eq(column, source.id).eq("source", source.kind)
    .gte("created_at", new Date(Date.now() - DAY).toISOString())
    .order("created_at", { ascending: false });
  if (recentError) return NextResponse.json({ error: "Could not save the booking" }, { status: 500 });

  const same = (recent ?? []).find(b => eventNote && b.description
    ? b.description === eventNote
    : Date.now() - new Date(b.created_at).getTime() < SAME_CALL_MS);
  if (same) {
    const update = {
      ...(scheduledAt && !same.scheduled_at ? { scheduled_at: scheduledAt, timezone } : {}),
      ...(eventNote && !same.description ? { description: eventNote } : {}),
    };
    if (Object.keys(update).length) {
      const { error } = await db.from("bookings").update({ ...update, updated_at: new Date().toISOString() }).eq("id", same.id);
      if (error) return NextResponse.json({ error: "Could not save the booking" }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }
  if ((recent ?? []).length >= MAX_PER_DAY) {
    return NextResponse.json({ error: "Too many bookings from this link today." }, { status: 429 });
  }

  const { data: clients } = source.clientEmail
    ? await db.from("clients").select("id").eq("user_id", source.userId).ilike("email", escapeLike(source.clientEmail)).limit(1)
    : { data: null };
  const platform = detectPlatform(source.link);
  const label = PLATFORM_LABELS[platform];
  const { data: booking, error } = await db.from("bookings").insert({
    user_id: source.userId,
    client_id: clients?.[0]?.id ?? null,
    [column]: source.id,
    source: source.kind,
    title: `Call with ${source.clientName}`.slice(0, 200),
    description: eventNote,
    scheduled_at: scheduledAt,
    timezone,
    status: "pending",
    meeting_platform: platform,
    client_name: source.clientName,
    client_email: source.clientEmail,
    notes: scheduledAt
      ? `The client says they booked this on your ${label} page. Check the time there.`
      : `Booked on your ${label} page. Check the time there, then add it here.`,
  }).select("id").single();
  if (error || !booking) return NextResponse.json({ error: "Could not save the booking" }, { status: 500 });

  const when = scheduledAt ? formatMeetingTime(scheduledAt, timezone) : null;
  await Promise.all([
    db.from("notifications").insert({
      user_id: source.userId, type: "call_booked", document_id: booking.id, document_type: "booking",
      title: `📅 ${source.clientName} booked a call`,
      message: when ?? `Check your ${label} page for the time.`,
    }),
    sendNotificationEmail(source.userId, "call_booked", {
      clientName: source.clientName, when, platform: label, documentId: booking.id,
    }),
  ]);
  return NextResponse.json({ ok: true }, { status: 201 });
}
