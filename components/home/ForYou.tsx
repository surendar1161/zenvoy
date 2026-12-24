"use client";

/**
 * "Built for the way you work": one card per audience, each linking to its /for/<niche> page.
 * The chips name what that audience cares about ("where you'll feel it"); they are themes, not
 * measured results, so they carry no numbers.
 */

import type { ReactNode } from "react";
import Link from "next/link";
import {
  BgColorsOutlined, CodeOutlined, TeamOutlined, SolutionOutlined, EditOutlined, VideoCameraOutlined,
  ArrowRightOutlined,
} from "@ant-design/icons";
import { Reveal } from "@/components/site/motion";

const AUDIENCES: { icon: ReactNode; who: string; line: string; feel: string[]; href: string }[] = [
  { icon: <BgColorsOutlined />, who: "Designers", line: "Price the project before the revisions start.", feel: ["Scope agreed", "Deposit first", "Less admin"], href: "/for/designers" },
  { icon: <CodeOutlined />, who: "Web developers", line: "Turn a vague brief into milestones the client signs.", feel: ["Clear milestones", "Paid per stage", "Scope creep"], href: "/for/web-developers" },
  { icon: <TeamOutlined />, who: "Marketing agencies", line: "Retainers proposed, signed and billed every month.", feel: ["Retainer renewals", "Recurring invoices", "Client portal"], href: "/for/marketing-agencies" },
  { icon: <SolutionOutlined />, who: "Consultants", line: "Engagement letters that read like you wrote them.", feel: ["Win rate", "Faster yes", "Professional look"], href: "/for/consultants" },
  { icon: <EditOutlined />, who: "Copywriters", line: "Quote per piece or per month in minutes.", feel: ["Time to quote", "Usage rights", "Paid on time"], href: "/for/copywriters" },
  { icon: <VideoCameraOutlined />, who: "Video production", line: "Shoot days, crew and usage priced in one document.", feel: ["Day rates", "Usage terms", "Deposit secured"], href: "/for/video-production" },
];

export default function ForYou() {
  return (
    <section className="py-16 sm:py-20" aria-label="Who SignToShip is for">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <Reveal className="rounded-[32px] bg-canvas p-6 sm:p-10">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-end">
            <div>
              <span className="text-[13px] font-semibold uppercase tracking-[0.16em] text-brand-600">Built for the way you work</span>
              <h2 className="mt-3 text-[30px] font-extrabold leading-tight text-ink sm:text-[38px]">
                Whatever you sell, <span className="dp-gradient-text">the deal looks the same.</span>
              </h2>
            </div>
            <p className="text-[15.5px] leading-relaxed text-ink-500 lg:pb-1.5">
              Templates, contract types and wording tuned to your kind of work. Pick yours to see what changes.
            </p>
          </div>

          <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {AUDIENCES.map(a => (
              <li key={a.who}>
                <Link href={a.href} className="group flex h-full flex-col rounded-2xl border border-line bg-white p-5 shadow-soft transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-[17px] text-brand-600">{a.icon}</span>
                  <span className="mt-4 text-[12px] font-semibold uppercase tracking-[0.14em] text-ink-300">For {a.who.toLowerCase()}</span>
                  <span className="mt-1 text-[16px] font-bold leading-snug text-ink">{a.line}</span>
                  <span className="mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-300">Where you&apos;ll feel it</span>
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    {a.feel.map(f => (
                      <span key={f} className="rounded-full border border-line bg-canvas px-2.5 py-1 text-[12px] font-medium text-ink-500">{f}</span>
                    ))}
                  </span>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[13.5px] font-semibold text-brand-700">
                    See SignToShip for {a.who.toLowerCase()} <ArrowRightOutlined className="text-[11px] transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
