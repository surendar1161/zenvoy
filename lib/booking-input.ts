import { normalizeHttpsLink, validTimezone } from "@/lib/scheduling";

const TEXT_LIMITS = { title: 200, description: 2000, notes: 5000, client_name: 200, meeting_platform: 50 } as const;
const STATUSES = ["pending", "confirmed", "cancelled", "completed", "no_show"];
const EMAIL = /^[^\s@<>"',;:\\]+@[^\s@<>"',;:\\]+\.[^\s@<>"',;:\\]+$/;

/** Check the booking fields present in a request. Fields that were not sent are left out. */
export function readBookingInput(body: Record<string, unknown>): { ok: true; values: Record<string, unknown> } | { ok: false; error: string } {
  const values: Record<string, unknown> = {};
  const fail = (error: string) => ({ ok: false as const, error });

  for (const [key, max] of Object.entries(TEXT_LIMITS)) {
    if (!(key in body)) continue;
    const text = typeof body[key] === "string" ? (body[key] as string).trim().slice(0, max) : "";
    if (key === "title" && !text) return fail("Enter a title for the booking.");
    values[key] = text || null;
  }
  if ("client_id" in body) values.client_id = body.client_id || null;
  if ("client_email" in body) {
    const email = typeof body.client_email === "string" ? body.client_email.trim() : "";
    if (email && (!EMAIL.test(email) || email.length > 254)) return fail("The client's email address is not valid.");
    values.client_email = email || null;
  }
  if ("scheduled_at" in body) {
    const at = body.scheduled_at ? new Date(String(body.scheduled_at)) : null;
    if (at && Number.isNaN(at.getTime())) return fail("The date and time are not valid.");
    values.scheduled_at = at ? at.toISOString() : null;
  }
  if ("duration_minutes" in body) {
    const minutes = Number(body.duration_minutes ?? 30);
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 1440) return fail("The duration is not valid.");
    values.duration_minutes = minutes;
  }
  if ("meeting_link" in body) {
    const link = body.meeting_link ? normalizeHttpsLink(body.meeting_link) : null;
    if (body.meeting_link && !link) return fail("The meeting link must be a web address starting with https://.");
    values.meeting_link = link;
  }
  if ("timezone" in body) values.timezone = validTimezone(body.timezone);
  if ("status" in body) {
    if (!STATUSES.includes(String(body.status))) return fail("That status is not valid.");
    values.status = body.status;
  }
  return { ok: true, values };
}
