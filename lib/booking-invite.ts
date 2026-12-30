/** Pure logic for telling a client about a booking: which email a change needs, and the calendar file. */

export type BookingRow = {
  id: string;
  title: string;
  scheduled_at: string | null;
  duration_minutes: number | null;
  timezone: string | null;
  status: string;
  meeting_link: string | null;
  client_name: string | null;
  client_email: string | null;
};

export type BookingEmailKind = "invite" | "update" | "cancel";
export type BookingEmail = { kind: BookingEmailKind; to: string; booking: BookingRow };

const isLive = (b: BookingRow | null, now: number): b is BookingRow =>
  !!b && ["pending", "confirmed"].includes(b.status) && !!b.scheduled_at && new Date(b.scheduled_at).getTime() > now;

const sameTime = (a: string | null, b: string | null) =>
  (a ? new Date(a).getTime() : null) === (b ? new Date(b).getTime() : null);

/**
 * Emails owed after a booking goes from `before` to `after` (null = did not exist / was deleted).
 * Only upcoming meetings with a time count. If the client changed, the old one gets a cancellation.
 */
export function bookingEmails(before: BookingRow | null, after: BookingRow | null, now = Date.now()): BookingEmail[] {
  const was = isLive(before, now) && before.client_email ? before : null;
  const is = isLive(after, now) && after.client_email ? after : null;
  const emails: BookingEmail[] = [];
  const sameClient = was && is && was.client_email!.toLowerCase() === is.client_email!.toLowerCase();

  if (was && !sameClient) {
    // A meeting marked completed or no-show was not cancelled.
    const over = after && ["completed", "no_show"].includes(after.status);
    // Moved into the past: that is record keeping, not a cancellation.
    const backdated = after && ["pending", "confirmed"].includes(after.status) && !!after.scheduled_at && !isLive(after, now);
    if (!over && !backdated) emails.push({ kind: "cancel", to: was.client_email!, booking: was });
  }
  if (is && !sameClient) emails.push({ kind: "invite", to: is.client_email!, booking: is });
  if (is && sameClient) {
    const changed = !sameTime(was.scheduled_at, is.scheduled_at) || was.duration_minutes !== is.duration_minutes
      || was.title !== is.title || (was.meeting_link ?? "") !== (is.meeting_link ?? "");
    if (changed) emails.push({ kind: "update", to: is.client_email!, booking: is });
  }
  return emails;
}

const icsText = (value: string) =>
  value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
/** Names go inside quotes in calendar files, where quotes and line breaks are not allowed. */
const icsName = (value: string) => `"${value.replace(/["\r\n]/g, " ").trim()}"`;
const icsDate = (at: Date) => at.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Calendar lines are limited to 75 bytes; longer ones continue on the next line after a space. */
function fold(line: string): string {
  const parts: string[] = [];
  let current = "";
  for (const char of line) {
    if (Buffer.byteLength(current + char) > (parts.length ? 74 : 75)) {
      parts.push(current);
      current = "";
    }
    current += char;
  }
  return [...parts, current].join("\r\n ");
}

/** An .ics calendar file. The same booking id is reused, so updates and cancellations replace the original. */
export function buildIcs(
  kind: BookingEmailKind,
  booking: BookingRow,
  organizer: { name: string; email: string },
  attendeeEmail: string,
  now = new Date(),
): string {
  const start = new Date(booking.scheduled_at!);
  const end = new Date(start.getTime() + (booking.duration_minutes ?? 30) * 60_000);
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SignToShip//Bookings//EN", "CALSCALE:GREGORIAN",
    `METHOD:${kind === "cancel" ? "CANCEL" : "REQUEST"}`,
    "BEGIN:VEVENT",
    `UID:booking-${booking.id}@signtoship.com`,
    // Must grow with every change; seconds since 1970 does that without a counter column.
    `SEQUENCE:${Math.floor(now.getTime() / 1000)}`,
    `DTSTAMP:${icsDate(now)}`, `DTSTART:${icsDate(start)}`, `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(booking.title)}`,
    ...(booking.meeting_link ? [`LOCATION:${icsText(booking.meeting_link)}`] : []),
    `ORGANIZER;CN=${icsName(organizer.name)}:mailto:${organizer.email}`,
    `ATTENDEE;CN=${icsName(booking.client_name || attendeeEmail)};ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${attendeeEmail}`,
    `STATUS:${kind === "cancel" ? "CANCELLED" : "CONFIRMED"}`,
    "END:VEVENT", "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
