/**
 * Pure helpers for the "Book a Meeting" link a freelancer pastes in Settings (Calendly, Cal.com,
 * Acuity or any other booking page). Used by the settings page, the embed and the API routes.
 */

export type SchedulingPlatform = "calendly" | "cal_com" | "acuity" | "custom";

export const PLATFORM_LABELS: Record<SchedulingPlatform, string> = {
  calendly: "Calendly", cal_com: "Cal.com", acuity: "Acuity", custom: "booking page",
};

/** Clean up a pasted link. Returns null unless it is an https web address. */
export function normalizeHttpsLink(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const text = raw.trim();
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    return url.protocol === "https:" && url.hostname.includes(".") && url.href.length <= 2000 ? url.href : null;
  } catch {
    return null;
  }
}

const isHost = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

export function detectPlatform(link: string): SchedulingPlatform {
  try {
    const host = new URL(link).hostname.toLowerCase();
    if (isHost(host, "calendly.com")) return "calendly";
    if (isHost(host, "cal.com")) return "cal_com";
    if (isHost(host, "acuityscheduling.com") || isHost(host, "squarespacescheduling.com")) return "acuity";
  } catch { /* not a URL */ }
  return "custom";
}

/** Add the client's details, and for Calendly the parameters it needs to report a booking back. */
export function buildSchedulingUrl(
  link: string,
  { name, email, embedDomain }: { name?: string; email?: string; embedDomain?: string } = {},
): string {
  const platform = detectPlatform(link);
  if (platform === "custom") return link;
  const url = new URL(link);
  if (platform === "acuity") {
    if (name) url.searchParams.set("firstName", name.split(" ")[0]);
  } else if (name) {
    url.searchParams.set("name", name);
  }
  if (email) url.searchParams.set("email", email);
  // Without these two, Calendly does not tell the page around the iframe that a call was booked.
  if (platform === "calendly" && embedDomain) {
    url.searchParams.set("embed_domain", embedDomain);
    url.searchParams.set("embed_type", "Inline");
  }
  return url.href;
}

const CALENDLY_EVENT_URI = /^https:\/\/api\.calendly\.com\/scheduled_events\/[A-Za-z0-9_-]{8,64}$/;

export const isCalendlyEventUri = (value: unknown): value is string =>
  typeof value === "string" && CALENDLY_EVENT_URI.test(value);

/** Whether a window message is Calendly saying "a call was booked", and the event's address if given. */
export function readCalendlyBooking(origin: string, data: unknown): { eventUri?: string } | null {
  if (origin !== "https://calendly.com") return null;
  const message = data as { event?: unknown; payload?: { event?: { uri?: unknown } } } | null;
  if (message?.event !== "calendly.event_scheduled") return null;
  const uri = message.payload?.event?.uri;
  return isCalendlyEventUri(uri) ? { eventUri: uri } : {};
}

/** A valid IANA time zone name, or null. */
export function validTimezone(value: unknown): string | null {
  if (typeof value !== "string" || !value || value.length > 64) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return value;
  } catch {
    return null;
  }
}

/** "Friday, January 8, 2027 at 3:30 PM GMT+5:30" in the given zone (UTC when unknown). */
export function formatMeetingTime(iso: string, timezone: string | null | undefined): string {
  const timeZone = validTimezone(timezone) ?? "UTC";
  const at = new Date(iso);
  const date = at.toLocaleDateString("en-US", { timeZone, weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const time = at.toLocaleTimeString("en-US", { timeZone, hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  return `${date} at ${time}`;
}
