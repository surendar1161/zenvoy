import { requireAuth } from "@/lib/api-auth";
import { createClient } from "@/lib/supabase/server";
import { readBookingInput } from "@/lib/booking-input";
import { notifyBookingClient } from "@/lib/booking-notify";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireAuth(req);
  if (error) return error;

  const { id } = await params;
  const db = await createClient();
  const { data } = await db.from("bookings").select("*, clients(name)").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(data);
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireAuth(req);
  if (error) return error;

  const { id } = await params;
  const body = await req.json();
  const db = await createClient();

  const input = readBookingInput(body);
  if (!input.ok) return NextResponse.json({ error: input.error }, { status: 400 });
  const { data: before } = await db.from("bookings").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data, error: updateErr } = await db.from("bookings")
    .update({ ...input.values, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (updateErr) return NextResponse.json({ error: updateErr.message }, { status: 400 });
  const clientEmail = body.notify_client === true ? await notifyBookingClient(db, user, before, data) : undefined;
  return NextResponse.json({ ...data, client_email_result: clientEmail });
}

// DELETE /api/bookings/<id>?notify=1 also emails the client a cancellation for an upcoming meeting.
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireAuth(req);
  if (error) return error;

  const { id } = await params;
  const db = await createClient();
  const { data: deleted, error: deleteErr } = await db.from("bookings").delete().eq("id", id).eq("user_id", user.id).select("*").maybeSingle();
  if (deleteErr) return NextResponse.json({ error: deleteErr.message }, { status: 400 });
  const notify = req.nextUrl.searchParams.get("notify") === "1" && deleted;
  const clientEmail = notify ? await notifyBookingClient(db, user, deleted, null) : undefined;
  return NextResponse.json({ ok: true, client_email_result: clientEmail });
}
