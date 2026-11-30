import { describe, it, expect } from "vitest";
import {
  NEW_ACCOUNT_WINDOW_MS,
  isNewlyConfirmed,
  parseSignupFlag,
  signupMethodOf,
  withSignupFlag,
} from "../lib/signup-conversion";

const NOW = Date.parse("2026-11-30T12:00:00Z");

describe("isNewlyConfirmed", () => {
  it("counts an account confirmed seconds ago", () => {
    expect(isNewlyConfirmed("2026-11-30T11:59:50Z", NOW)).toBe(true);
  });
  it("counts the edge of the window and slight clock skew", () => {
    expect(isNewlyConfirmed(new Date(NOW - NEW_ACCOUNT_WINDOW_MS).toISOString(), NOW)).toBe(true);
    expect(isNewlyConfirmed(new Date(NOW + 5_000).toISOString(), NOW)).toBe(true);
  });
  it("does not count a returning user", () => {
    expect(isNewlyConfirmed("2026-11-01T09:00:00Z", NOW)).toBe(false);
    expect(isNewlyConfirmed(new Date(NOW - NEW_ACCOUNT_WINDOW_MS - 1).toISOString(), NOW)).toBe(false);
  });
  it("does not count a missing or invalid confirmation time", () => {
    expect(isNewlyConfirmed(null, NOW)).toBe(false);
    expect(isNewlyConfirmed(undefined, NOW)).toBe(false);
    expect(isNewlyConfirmed("not a date", NOW)).toBe(false);
  });
});

describe("signupMethodOf", () => {
  it("maps google, and treats everything else as email", () => {
    expect(signupMethodOf("google")).toBe("google");
    expect(signupMethodOf("email")).toBe("email");
    expect(signupMethodOf(undefined)).toBe("email");
  });
});

describe("withSignupFlag", () => {
  it("adds the flag to a plain path", () => {
    expect(withSignupFlag("/dashboard", "google")).toBe("/dashboard?signup=google");
  });
  it("keeps an existing query string and hash", () => {
    expect(withSignupFlag("/dashboard?tab=a#x", "email")).toBe("/dashboard?tab=a&signup=email#x");
  });
});

describe("parseSignupFlag", () => {
  it("accepts only the two known methods", () => {
    expect(parseSignupFlag("email")).toBe("email");
    expect(parseSignupFlag("google")).toBe("google");
    expect(parseSignupFlag("<script>")).toBeNull();
    expect(parseSignupFlag(null)).toBeNull();
  });
});
