/**
 * Unit tests for lib/google-ads.ts: the sign-up conversion must reach Google Ads with the
 * right send_to label whether or not gtag.js has loaded yet, and must never throw.
 */
import { afterEach, describe, expect, it } from "vitest";
import { GOOGLE_ADS_ID, SIGNUP_CONVERSION_SEND_TO, reportSignupConversion } from "../lib/google-ads";

type FakeWindow = { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
const g = globalThis as unknown as { window?: FakeWindow };

afterEach(() => {
  delete g.window;
});

describe("google ads sign-up conversion", () => {
  it("uses the account id in the send_to label", () => {
    expect(GOOGLE_ADS_ID).toBe("AW-18567228638");
    expect(SIGNUP_CONVERSION_SEND_TO).toBe("AW-18567228638/gKskCK7u2bUdEN7ZxZVF");
  });

  it("queues the conversion on dataLayer as an arguments object when gtag has not loaded", () => {
    g.window = {};
    reportSignupConversion();
    const layer = g.window.dataLayer!;
    expect(layer).toHaveLength(1);
    const entry = layer[0] as IArguments;
    expect(Array.isArray(entry)).toBe(false);
    expect(Array.from(entry)).toEqual([
      "event",
      "conversion",
      { send_to: "AW-18567228638/gKskCK7u2bUdEN7ZxZVF", value: 1.0, currency: "USD" },
    ]);
  });

  it("calls the existing gtag when it has loaded", () => {
    const calls: unknown[][] = [];
    g.window = { dataLayer: [], gtag: (...args: unknown[]) => calls.push(args) };
    reportSignupConversion();
    expect(calls).toEqual([
      ["event", "conversion", { send_to: SIGNUP_CONVERSION_SEND_TO, value: 1.0, currency: "USD" }],
    ]);
  });

  it("does not throw when there is no window", () => {
    expect(() => reportSignupConversion()).not.toThrow();
  });
});
