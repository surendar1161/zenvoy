/**
 * Rules for the welcome product tour shown once after a new sign-up.
 *
 * The auth callback marks a new account's first redirect with `?signup=` (see
 * lib/signup-conversion.ts). <SignupConversion /> strips that flag from the URL and leaves
 * TOUR_PENDING_KEY in sessionStorage plus a TOUR_PENDING_EVENT, so <WelcomeTour /> can open
 * whichever effect runs first. Once seen, `product_tour_seen_at` is saved on the account's
 * user_metadata so the tour never shows again on any device.
 *
 * The `?signup=` flag is lost when the confirmation link is opened in another browser (the
 * PKCE exchange fails and the user signs in normally). So the tour also opens for any account
 * created within NEW_ACCOUNT_TOUR_WINDOW_MS that has not seen it, however it reached the
 * dashboard.
 */

/** sessionStorage key meaning "this tab just finished sign-up; show the tour". */
export const TOUR_PENDING_KEY = "dealpilot_tour_pending";

/** Window event fired when the sign-up flag is seen, for a tour that is already mounted. */
export const TOUR_PENDING_EVENT = "dealpilot:tour-pending";

/** user_metadata field holding the ISO time the tour was closed. */
export const TOUR_SEEN_FIELD = "product_tour_seen_at";

/** Where the welcome button sends a new user. */
export const TOUR_CTA_HREF = "/generate";

/** An account younger than this still gets the tour on its first dashboard visit (7 days). */
export const NEW_ACCOUNT_TOUR_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/** Served from /public/tour. The MP4 is the main loop; the GIF is a fallback and for sharing. */
export const TOUR_MEDIA = {
  mp4: "/tour/dealpilot-tour.mp4",
  webm: "/tour/dealpilot-tour.webm",
  gif: "/tour/dealpilot-tour.gif",
  poster: "/tour/dealpilot-tour-poster.png",
} as const;

export interface TourStep {
  title: string;
  body: string;
}

/** The three steps shown beside the loop; they follow the order of the recording. */
export const TOUR_STEPS: TourStep[] = [
  { title: "Paste the job post", body: "Drop in a brief or job post. The AI drafts a full proposal in seconds." },
  { title: "Edit and send a link", body: "Tweak pricing and scope, then share one link. You see when it is opened." },
  { title: "Client signs online", body: "Your client reviews, e-signs and can pay. No PDFs or email back-and-forth." },
];

export interface TourDecisionInput {
  /** The `?signup=` flag is still in the URL. */
  hasSignupFlag: boolean;
  /** TOUR_PENDING_KEY was set in this tab. */
  hasPendingMarker: boolean;
  /** The account's user_metadata value for TOUR_SEEN_FIELD. */
  seenAt: unknown;
  /** The account's `created_at` (ISO string from Supabase), if known. */
  accountCreatedAt?: unknown;
  /** Current time in ms; injectable for tests. */
  now?: number;
}

/**
 * True when the tour should open: the account has never closed it, and either the user has
 * just signed up (flag or pending marker) or the account is newer than
 * NEW_ACCOUNT_TOUR_WINDOW_MS.
 */
export function shouldShowTour({
  hasSignupFlag,
  hasPendingMarker,
  seenAt,
  accountCreatedAt,
  now = Date.now(),
}: TourDecisionInput): boolean {
  if (hasSeenTour(seenAt)) return false;
  if (hasSignupFlag || hasPendingMarker) return true;
  return isNewAccount(accountCreatedAt, now);
}

/**
 * True when `createdAt` parses to a time within NEW_ACCOUNT_TOUR_WINDOW_MS before `now`.
 * Missing, unparseable or future dates (beyond a minute of clock skew) count as not new.
 */
export function isNewAccount(createdAt: unknown, now: number = Date.now()): boolean {
  if (typeof createdAt !== "string") return false;
  const created = Date.parse(createdAt);
  if (Number.isNaN(created)) return false;
  const age = now - created;
  return age >= -60_000 && age <= NEW_ACCOUNT_TOUR_WINDOW_MS;
}

/** A non-empty string in user_metadata means the tour was already closed once. */
export function hasSeenTour(seenAt: unknown): boolean {
  return typeof seenAt === "string" && seenAt.trim().length > 0;
}
