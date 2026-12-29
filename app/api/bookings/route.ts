import { requireAuth } from "@/lib/api-auth";
import { createClient } from "@/lib/supabase/server";
import { readBookingInput } from "@/lib/booking-input";
import { notifyBookingClient } from "@/lib/booking-notify";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { user, error } = await requireAuth(req);
  if (error) return error;

  const db = await createClient();
  const tab = req.nextUrl.searchParams.get("tab") ?? "upcoming";
  const now = new Date().toISOString();

  let query = db.from("bookings").select("*, clients(name)").eq("user_id", user.id);

  if (tab === "upcoming") {
    query = query.or(`scheduled_at.gte.${now},scheduled_at.is.null`).in("status", ["pending", "confirmed"]).order("scheduled_at", { ascending: true });
  } else {
    query = query.or(`status.in.(completed,cancelled,no_show),scheduled_at.lt.${now}`).order("scheduled_at", { ascending: false });
  }

  const { data } = await query.limit(100);
  return NextResponse.json(data ?? []);
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireAuth(req);
  if (error) return error;

  const body = await req.json();
  const input = readBookingInput({ title: "Meeting", ...body });
  if (!input.ok) return NextResponse.json({ error: input.error }, { status: 400 });
  const db = await createClient();

  const { data, error: insertErr } = await db.from("bookings").insert({
    ...input.values,
    user_id: user.id,
    proposal_id: body.proposal_id ?? null,
    portal_id: body.portal_id ?? null,
    source: body.source ?? "manual",
  }).select("*").single();

  if (insertErr) return NextResponse.json({ error: insertErr.message }, { status: 400 });
  // The client is emailed only when the freelancer ticked the box.
  const clientEmail = body.notify_client === true ? await notifyBookingClient(db, user, null, data) : undefined;
  return NextResponse.json({ ...data, client_email_result: clientEmail }, { status: 201 });
}
