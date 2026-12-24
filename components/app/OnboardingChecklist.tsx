"use client";

/**
 * Full-page getting-started checklist shown on the dashboard until every step is done.
 * Steps are derived from the user's own data (lib/onboarding.ts); this file only renders them.
 */

import Link from "next/link";
import {
  CheckOutlined, ArrowRightOutlined, ClockCircleOutlined, TeamOutlined, ThunderboltOutlined,
  SendOutlined, SafetyCertificateOutlined, ProjectOutlined, DollarOutlined, RocketOutlined,
} from "@ant-design/icons";
import type { ReactNode } from "react";
import { onboardingPercent, type OnboardingState, type OnboardingStepId } from "@/lib/onboarding";

const ICONS: Record<OnboardingStepId, ReactNode> = {
  add_client: <TeamOutlined />,
  create_proposal: <ThunderboltOutlined />,
  send_proposal: <SendOutlined />,
  create_contract: <SafetyCertificateOutlined />,
  start_project: <ProjectOutlined />,
  create_invoice: <DollarOutlined />,
};

export default function OnboardingChecklist({
  state, userName, hasDemoData, onStepClick,
}: {
  state: OnboardingState;
  userName: string;
  hasDemoData: boolean;
  onStepClick?: (id: OnboardingStepId) => void;
}) {
  const percent = onboardingPercent(state);
  const minutesLeft = state.steps.filter(s => !s.done).reduce((m, s) => m + s.minutes, 0);

  return (
    <section aria-label="Getting started">
      <div className="mb-7 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 to-violet-600 p-6 text-white sm:p-8">
        <div className="flex items-center gap-2 text-[12.5px] font-bold uppercase tracking-wider text-white/75">
          <RocketOutlined /> Getting started
        </div>
        <h1 className="mt-2 font-display text-[28px] font-extrabold tracking-tight sm:text-[34px]">
          Welcome, {userName}. Let&apos;s set up your first deal.
        </h1>
        <p className="mt-2 max-w-2xl text-[15px] text-white/85">
          Six short steps take you from a client to a paid invoice, so you see every part of SignToShip.
          Your dashboard opens once they are done.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13.5px]">
          <span className="font-bold">{state.doneCount} of {state.total} done</span>
          {minutesLeft > 0 && (
            <span className="inline-flex items-center gap-1.5 text-white/80"><ClockCircleOutlined /> About {minutesLeft} minutes left</span>
          )}
        </div>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-white/20"
          role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Checklist progress"
        >
          <div className="h-full rounded-full bg-white transition-all duration-500" style={{ width: `${percent}%` }} />
        </div>
      </div>

      {hasDemoData && (
        <p className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13.5px] text-amber-900">
          Your account has sample data to look around. Steps count only what you create yourself.
        </p>
      )}

      <ol className="space-y-3">
        {state.steps.map((step, i) => {
          const isNext = state.next?.id === step.id;
          return (
            <li
              key={step.id}
              className={`flex flex-col gap-3 rounded-2xl border bg-white px-4 py-4 transition sm:flex-row sm:items-center sm:gap-4 sm:px-5 ${
                isNext ? "border-brand-300 shadow-lift ring-4 ring-brand-50" : "border-line shadow-soft"
              }`}
            >
              <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
              <span
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[18px] ${
                  step.done ? "bg-emerald-500 text-white" : isNext ? "bg-brand-50 text-brand-600" : "bg-canvas text-ink-300"
                }`}
                aria-hidden
              >
                {step.done ? <CheckOutlined /> : ICONS[step.id]}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-bold text-ink-300">Step {i + 1}</span>
                  {step.done && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">Done</span>}
                </div>
                <div className={`text-[15px] font-semibold ${step.done ? "text-ink-400 line-through" : "text-ink"}`}>{step.title}</div>
                {!step.done && <div className="mt-0.5 text-[13px] text-ink-400">{step.why}</div>}
              </div>
              </div>
              {!step.done && (
                <Link
                  href={step.href}
                  onClick={() => onStepClick?.(step.id)}
                  className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 sm:py-2 text-[13.5px] font-semibold ${
                    isNext ? "dp-btn-primary text-white" : "border border-line bg-white text-ink hover:bg-canvas"
                  }`}
                >
                  {step.cta} <ArrowRightOutlined className="text-[11px]" />
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
