/** Unit tests for the welcome product tour rules (lib/product-tour.ts). No network. */
import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  NEW_ACCOUNT_TOUR_WINDOW_MS,
  TOUR_MEDIA,
  TOUR_STEPS,
  hasSeenTour,
  isNewAccount,
  shouldShowTour,
} from "../lib/product-tour";

const NOW = Date.parse("2026-12-11T12:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const iso = (ms: number) => new Date(ms).toISOString();

describe("shouldShowTour", () => {
  it("shows for a new sign-up that has never seen it (URL flag)", () => {
    expect(shouldShowTour({ hasSignupFlag: true, hasPendingMarker: false, seenAt: undefined })).toBe(true);
  });

  it("shows when only the session marker is left (flag already stripped)", () => {
    expect(shouldShowTour({ hasSignupFlag: false, hasPendingMarker: true, seenAt: null })).toBe(true);
  });

  it("never shows without a sign-up signal (returning user)", () => {
    expect(shouldShowTour({ hasSignupFlag: false, hasPendingMarker: false, seenAt: undefined })).toBe(false);
  });

  it("does not show again once the account has seen it", () => {
    expect(shouldShowTour({ hasSignupFlag: true, hasPendingMarker: true, seenAt: "2026-12-11T03:00:00.000Z" })).toBe(false);
  });
});

describe("shouldShowTour: new account without a sign-up flag", () => {
  // The confirmation link was opened in another browser, so no ?signup= flag reached the dashboard.
  it("shows for an account created an hour ago that has not seen it", () => {
    expect(
      shouldShowTour({ hasSignupFlag: false, hasPendingMarker: false, seenAt: undefined, accountCreatedAt: iso(NOW - 3600_000), now: NOW }),
    ).toBe(true);
  });

  it("shows on the last day of the 7-day window", () => {
    expect(
      shouldShowTour({ hasSignupFlag: false, hasPendingMarker: false, seenAt: null, accountCreatedAt: iso(NOW - 7 * DAY + 60_000), now: NOW }),
    ).toBe(true);
  });

  it("does not show for an account older than 7 days", () => {
    expect(
      shouldShowTour({ hasSignupFlag: false, hasPendingMarker: false, seenAt: null, accountCreatedAt: iso(NOW - 8 * DAY), now: NOW }),
    ).toBe(false);
  });

  it("does not show for a new account that already closed it", () => {
    expect(
      shouldShowTour({ hasSignupFlag: false, hasPendingMarker: false, seenAt: iso(NOW - 60_000), accountCreatedAt: iso(NOW - 3600_000), now: NOW }),
    ).toBe(false);
  });

  it("does not show when the creation date is missing or unreadable", () => {
    expect(shouldShowTour({ hasSignupFlag: false, hasPendingMarker: false, seenAt: null, accountCreatedAt: undefined, now: NOW })).toBe(false);
    expect(shouldShowTour({ hasSignupFlag: false, hasPendingMarker: false, seenAt: null, accountCreatedAt: "not a date", now: NOW })).toBe(false);
  });

  it("still shows for an old account that arrives with a sign-up flag and never saw it", () => {
    expect(
      shouldShowTour({ hasSignupFlag: true, hasPendingMarker: false, seenAt: null, accountCreatedAt: iso(NOW - 30 * DAY), now: NOW }),
    ).toBe(true);
  });
});

describe("isNewAccount", () => {
  it("uses a 7-day window", () => {
    expect(NEW_ACCOUNT_TOUR_WINDOW_MS).toBe(7 * DAY);
  });

  it("accepts dates inside the window and a minute of clock skew", () => {
    expect(isNewAccount(iso(NOW), NOW)).toBe(true);
    expect(isNewAccount(iso(NOW + 30_000), NOW)).toBe(true);
    expect(isNewAccount(iso(NOW - 7 * DAY), NOW)).toBe(true);
  });

  it("rejects dates outside the window and non-strings", () => {
    expect(isNewAccount(iso(NOW - 7 * DAY - 1), NOW)).toBe(false);
    expect(isNewAccount(iso(NOW + 5 * 60_000), NOW)).toBe(false);
    expect(isNewAccount(NOW, NOW)).toBe(false);
    expect(isNewAccount(null, NOW)).toBe(false);
  });
});

describe("hasSeenTour", () => {
  it("treats only a non-empty string as seen", () => {
    expect(hasSeenTour("2026-12-11T03:00:00.000Z")).toBe(true);
    expect(hasSeenTour("")).toBe(false);
    expect(hasSeenTour("   ")).toBe(false);
    expect(hasSeenTour(null)).toBe(false);
    expect(hasSeenTour(true)).toBe(false);
  });
});

describe("tour content", () => {
  it("has three steps", () => {
    expect(TOUR_STEPS).toHaveLength(3);
  });

  it("ships every media file it points to", () => {
    for (const src of Object.values(TOUR_MEDIA)) {
      expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
    }
  });
});
