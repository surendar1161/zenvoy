/**
 * Onboarding checklist: the steps a new user takes to learn the platform. Until every step is
 * done, the dashboard shows this checklist instead of the metrics.
 *
 * Every email sign-up gets demo data (see app/api/seed-demo), so plain row counts would mark the
 * checklist done on day one. Only rows created after the demo data was loaded count; those are the
 * user's own work. Every step is something the user can finish alone, so nobody is locked out
 * waiting for a client to act.
 */

export type OnboardingStepId =
  | "add_client" | "create_proposal" | "send_proposal"
  | "create_contract" | "start_project" | "create_invoice";

/** One row as the dashboard loads it: when it was made and, for proposals, its status. */
export type OnboardingRow = { created_at: string; status?: string | null };

export type OnboardingInput = {
  clients: OnboardingRow[];
  proposals: OnboardingRow[];
  contracts: OnboardingRow[];
  projects: OnboardingRow[];
  invoices: OnboardingRow[];
  /** When demo data was loaded (profiles.demo_seeded_at). Rows at or before it are demo rows. */
  demoSeededAt: string | null;
};

export type OnboardingStep = {
  id: OnboardingStepId;
  title: string;
  why: string;
  done: boolean;
  href: string;
  cta: string;
  minutes: number;
};

export type OnboardingState = {
  steps: OnboardingStep[];
  doneCount: number;
  total: number;
  complete: boolean;
  /** First step not done yet, or null when all are done. */
  next: OnboardingStep | null;
};

/** Rows the user made themselves: everything after the demo data, or everything when there is none. */
export function ownRows(rows: OnboardingRow[], demoSeededAt: string | null): OnboardingRow[] {
  if (!demoSeededAt) return rows;
  const cutoff = new Date(demoSeededAt).getTime();
  if (Number.isNaN(cutoff)) return rows;
  return rows.filter(r => new Date(r.created_at).getTime() > cutoff);
}

export function getOnboardingState(input: OnboardingInput): OnboardingState {
  const own = (rows: OnboardingRow[]) => ownRows(rows, input.demoSeededAt);
  const proposals = own(input.proposals);

  const steps: OnboardingStep[] = [
    {
      id: "add_client", title: "Add your first client",
      why: "Clients hold your contacts, proposals, projects and invoices in one place.",
      done: own(input.clients).length > 0, href: "/clients", cta: "Add a client", minutes: 1,
    },
    {
      id: "create_proposal", title: "Generate a proposal with AI",
      why: "Describe the work and AI drafts a branded proposal with pricing for you to edit.",
      done: proposals.length > 0, href: "/generate", cta: "Generate a proposal", minutes: 3,
    },
    {
      id: "send_proposal", title: "Send a proposal to your client",
      why: "Share the link by email or WhatsApp. You are told when they open it, and they sign online.",
      done: proposals.some(p => p.status != null && p.status !== "draft"), href: "/proposals", cta: "Open my proposals", minutes: 1,
    },
    {
      id: "create_contract", title: "Create a contract",
      why: "Pick from 15 contract types and get it e-signed, so the scope is agreed before work starts.",
      done: own(input.contracts).length > 0, href: "/contracts", cta: "Create a contract", minutes: 2,
    },
    {
      id: "start_project", title: "Start a project",
      why: "Track tasks, deadlines and time for the work you won.",
      done: own(input.projects).length > 0, href: "/projects", cta: "Start a project", minutes: 1,
    },
    {
      id: "create_invoice", title: "Create an invoice",
      why: "Bill the client from the project and track what has been paid.",
      done: own(input.invoices).length > 0, href: "/invoices", cta: "Create an invoice", minutes: 2,
    },
  ];

  const doneCount = steps.filter(s => s.done).length;
  return {
    steps,
    doneCount,
    total: steps.length,
    complete: doneCount === steps.length,
    next: steps.find(s => !s.done) ?? null,
  };
}

/** Progress as a whole percentage. */
export function onboardingPercent(state: OnboardingState): number {
  return state.total === 0 ? 100 : Math.round((state.doneCount / state.total) * 100);
}

/** user_metadata key that records completion, so deleting data later never brings the checklist back. */
export const ONBOARDING_DONE_KEY = "onboarding_completed_at";
