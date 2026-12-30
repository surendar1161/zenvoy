"use client";

/**
 * The deal in three stages (Win, Sign, Get paid). Each card has three concrete things the product
 * does, one product fact as its headline number, and a link to the page that explains it.
 * Below: the "you stay in control" band about what the AI does and does not do on its own.
 */

import type { ReactNode } from "react";
import Link from "next/link";
import {
  ThunderboltFilled, SafetyCertificateOutlined, DollarOutlined, CheckCircleOutlined,
  ArrowRightOutlined, EditOutlined, EyeOutlined, SendOutlined,
} from "@ant-design/icons";
import { Reveal } from "@/components/site/motion";

const STAGES: {
  n: string; icon: ReactNode; tone: string; title: string; line: string; points: string[];
  stat: string; statLabel: string; href: string; cta: string;
}[] = [
  {
    n: "01", icon: <ThunderboltFilled />, tone: "from-brand-500 to-brand-700",
    title: "Win", line: "A tailored proposal while the client is still keen.",
    points: [
      "Paste a job post or answer five questions",
      "Good, Better and Best pricing your client picks from",
      "Your dashboard shows which proposals need a follow-up",
    ],
    stat: "~10 min", statLabel: "to a proposal you are happy to send (our estimate)",
    href: "/ai-proposal-generator", cta: "See how proposals work",
  },
  {
    n: "02", icon: <SafetyCertificateOutlined />, tone: "from-violet-500 to-violet-700",
    title: "Sign", line: "Scope agreed in writing before work starts.",
    points: [
      "15 contract types, drafted for the jurisdiction you choose",
      "Clients sign by typing or drawing, on any device",
      "Time and IP address recorded with every signature",
    ],
    stat: "0", statLabel: "accounts your client needs to sign",
    href: "/features/e-signatures", cta: "See how signing works",
  },
  {
    n: "03", icon: <DollarOutlined />, tone: "from-emerald-500 to-emerald-700",
    title: "Get paid", line: "The deposit and the invoices, without the chasing.",
    points: [
      "Stripe deposit link created with the proposal",
      "Invoices, including recurring ones, from the same client record",
      "One branded portal for contracts, invoices and messages",
    ],
    stat: "1 link", statLabel: "for your client to see, sign and pay",
    href: "/features/invoicing", cta: "See how invoicing works",
  },
];

const CONTROL = [
  { icon: <EditOutlined />, title: "AI writes the draft", body: "You edit any section, or regenerate it, before anything leaves your account." },
  { icon: <SendOutlined />, title: "You press send", body: "Nothing reaches your client until you send it, or an automation you set up does." },
  { icon: <EyeOutlined />, title: "Reminders come to you", body: "Proposals that go quiet show up on your dashboard. Your client is not nudged behind your back." },
];

export default function Stages() {
  return (
    <section id="stages" className="scroll-mt-20 py-16 sm:py-24" aria-label="From first pitch to payment">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <Reveal className="max-w-3xl">
          <span className="text-[13px] font-semibold uppercase tracking-[0.16em] text-brand-600">One workspace, three stages</span>
          <h2 className="mt-3 text-[32px] font-extrabold leading-tight text-ink sm:text-[42px]">
            Win it. Sign it. <span className="dp-gradient-text">Get paid for it.</span>
          </h2>
          <p className="mt-4 text-[16px] leading-relaxed text-ink-500">
            Every deal moves through the same three stages. SignToShip runs each one from the same client record, so nothing is retyped and nothing slips.
          </p>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {STAGES.map((s, i) => (
            <Reveal key={s.title} delay={i * 90} className="flex flex-col rounded-3xl border border-line bg-white p-6 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift sm:p-7">
              <div className="flex items-center gap-3">
                <span className={`grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br ${s.tone} text-[17px] text-white`}>{s.icon}</span>
                <span className="text-[12.5px] font-semibold uppercase tracking-[0.16em] text-ink-300">Stage {s.n}</span>
              </div>
              <h3 className="mt-4 font-display text-[26px] font-extrabold text-ink">{s.title}</h3>
              <p className="mt-1 text-[14.5px] text-ink-500">{s.line}</p>
              <ul className="mt-5 flex-1 divide-y divide-line border-y border-line">
                {s.points.map(p => (
                  <li key={p} className="flex items-start gap-2.5 py-3 text-[13.5px] font-medium text-ink-700">
                    <CheckCircleOutlined className="mt-0.5 text-brand-500" />{p}
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex items-baseline gap-2">
                <span className="shrink-0 whitespace-nowrap font-display text-[34px] font-extrabold leading-none dp-gradient-text">{s.stat}</span>
                <span className="text-[12.5px] leading-snug text-ink-400">{s.statLabel}</span>
              </div>
              <Link href={s.href} className="mt-5 inline-flex items-center gap-1.5 self-start rounded-xl border border-line bg-white px-4 py-2 text-[13.5px] font-semibold text-ink transition hover:border-brand-300 hover:text-brand-700">
                {s.cta} <ArrowRightOutlined className="text-[11px]" />
              </Link>
            </Reveal>
          ))}
        </div>

        <Reveal delay={120} className="mt-6 grid grid-cols-1 gap-4 rounded-3xl border border-brand-100 bg-gradient-to-br from-brand-50/70 to-violet-50/60 p-6 sm:p-7 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,2fr)] lg:items-center">
          <div>
            <span className="text-[12px] font-semibold uppercase tracking-[0.16em] text-brand-700">You stay in control</span>
            <h3 className="mt-2 text-[22px] font-extrabold leading-tight text-ink">The AI does the admin. You make the calls.</h3>
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {CONTROL.map(c => (
              <li key={c.title} className="rounded-2xl border border-white bg-white/80 p-4 shadow-soft">
                <div className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                  <span className="text-brand-600">{c.icon}</span>{c.title}
                </div>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-500">{c.body}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
