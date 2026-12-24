import { describe, it, expect } from "vitest";
import { getOnboardingState, onboardingPercent, ownRows, type OnboardingInput } from "../lib/onboarding";

const SEEDED = "2026-12-01T10:00:00.000Z";
const DEMO = "2026-12-01T09:59:58.000Z"; // demo rows are inserted just before demo_seeded_at is set
const MINE = "2026-12-02T08:00:00.000Z";

const empty: OnboardingInput = { clients: [], proposals: [], contracts: [], projects: [], invoices: [], demoSeededAt: null };

describe("onboarding checklist", () => {
  it("starts with six steps, none done, and points at adding a client", () => {
    const s = getOnboardingState(empty);
    expect(s.total).toBe(6);
    expect(s.doneCount).toBe(0);
    expect(s.complete).toBe(false);
    expect(s.next?.id).toBe("add_client");
    expect(onboardingPercent(s)).toBe(0);
  });

  it("ignores demo data: a fully seeded account still has every step open", () => {
    const demo = [{ created_at: DEMO, status: "accepted" }];
    const s = getOnboardingState({
      clients: demo, proposals: demo, contracts: demo, projects: demo, invoices: demo, demoSeededAt: SEEDED,
    });
    expect(s.doneCount).toBe(0);
  });

  it("counts rows the user made after the demo data", () => {
    const s = getOnboardingState({ ...empty, demoSeededAt: SEEDED, clients: [{ created_at: DEMO }, { created_at: MINE }] });
    expect(s.steps.find(x => x.id === "add_client")?.done).toBe(true);
    expect(s.next?.id).toBe("create_proposal");
  });

  it("counts every row when there is no demo data", () => {
    expect(ownRows([{ created_at: DEMO }], null)).toHaveLength(1);
    expect(ownRows([{ created_at: DEMO }], "not a date")).toHaveLength(1);
  });

  it("a draft proposal is created but not sent", () => {
    const s = getOnboardingState({ ...empty, proposals: [{ created_at: MINE, status: "draft" }] });
    expect(s.steps.find(x => x.id === "create_proposal")?.done).toBe(true);
    expect(s.steps.find(x => x.id === "send_proposal")?.done).toBe(false);
  });

  it("any status past draft counts as sent", () => {
    for (const status of ["sent", "viewed", "accepted", "declined"]) {
      const s = getOnboardingState({ ...empty, proposals: [{ created_at: MINE, status }] });
      expect(s.steps.find(x => x.id === "send_proposal")?.done).toBe(true);
    }
  });

  it("is complete when the user has made one of everything and sent a proposal", () => {
    const mine = [{ created_at: MINE, status: "sent" }];
    const s = getOnboardingState({
      clients: mine, proposals: mine, contracts: mine, projects: mine, invoices: mine, demoSeededAt: SEEDED,
    });
    expect(s.complete).toBe(true);
    expect(s.next).toBeNull();
    expect(onboardingPercent(s)).toBe(100);
  });

  it("every step links to a page inside the app", () => {
    for (const step of getOnboardingState(empty).steps) expect(step.href).toMatch(/^\/[a-z]+$/);
  });
});
