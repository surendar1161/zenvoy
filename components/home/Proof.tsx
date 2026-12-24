"use client";

/**
 * Right under the hero: what SignToShip changes, stated as facts about the product (each with
 * where the number comes from), then the "tools you use today / where deals go quiet" contrast.
 * Every number here is a product fact or our own labelled estimate, never an industry claim.
 */

import { useEffect, useState } from "react";
import {
  FileTextOutlined, EditOutlined, DollarOutlined, FolderOutlined, FormOutlined,
  ClockCircleOutlined, EyeOutlined, BellOutlined,
} from "@ant-design/icons";
import { CountUp, Reveal } from "@/components/site/motion";

const FACTS = [
  { value: "~10", unit: "min", label: "to a proposal you are happy to send", source: "Our estimate: AI draft plus your review" },
  { value: "0", unit: "", label: "accounts your client needs to sign or pay", source: "Clients open a link, no login" },
  { to: 15, suffix: "", label: "contract types, ready to e-sign", source: "Contract library" },
  { to: 19, suffix: "", label: "industry proposal templates", source: "Template library" },
] as const;

const TOOLS = [
  { icon: <FileTextOutlined />, name: "Google Docs", job: "Writes the proposal, but never tells you it was read" },
  { icon: <EditOutlined />, name: "DocuSign", job: "Collects the signature, in a separate tool from the proposal" },
  { icon: <DollarOutlined />, name: "Wave", job: "Sends the invoice, one more login for you and the client" },
  { icon: <FormOutlined />, name: "Typeform", job: "Gathers the brief, then it waits in your inbox" },
  { icon: <FolderOutlined />, name: "Dropbox", job: "Holds the files your client emails you to find" },
];

type Tone = "amber" | "brand" | "violet" | "rose";
const AT_RISK: { what: string; who: string; status: string; chip: string; tone: Tone; bar: number }[] = [
  { what: "Proposal", who: "Acme Corp", status: "Sent 4 days ago · not opened", chip: "gone quiet", tone: "amber", bar: 18 },
  { what: "Proposal", who: "Northwind Coffee", status: "Viewed 3 times · no reply", chip: "follow up now", tone: "brand", bar: 62 },
  { what: "Contract", who: "Lumen Health", status: "Waiting on signature · 2 days", chip: "nudge", tone: "violet", bar: 78 },
  { what: "Invoice", who: "Orbit Labs", status: "Deposit unpaid · 6 days", chip: "chase", tone: "rose", bar: 90 },
];
const CHIP: Record<Tone, string> = {
  amber: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  brand: "border-brand-400/40 bg-brand-400/10 text-brand-300",
  violet: "border-violet-400/40 bg-violet-400/10 text-violet-300",
  rose: "border-rose-400/40 bg-rose-400/10 text-rose-300",
};
const BAR: Record<Tone, string> = { amber: "bg-amber-400", brand: "bg-brand-400", violet: "bg-violet-400", rose: "bg-rose-400" };

/** Dark "live" card that walks through deals that have stalled, one highlighted at a time. */
function DealsAtRisk() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setActive(i => (i + 1) % AT_RISK.length), 2200);
    return () => window.clearInterval(t);
  }, []);

  return (
    <div className="relative h-full overflow-hidden rounded-3xl bg-gradient-to-br from-ink via-ink-800 to-brand-900 p-6 text-white shadow-float sm:p-8">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-500/25 blur-3xl" aria-hidden />
      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-300">
            <ClockCircleOutlined /> Deals at risk · live
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-400/10 px-2.5 py-1 text-[11px] font-bold text-rose-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" /> 4 need you
          </span>
        </div>
        <h3 className="mt-4 text-[24px] font-extrabold leading-tight sm:text-[28px]">Where deals go quiet</h3>

        <ul className="mt-5 space-y-2.5">
          {AT_RISK.map((d, i) => (
            <li
              key={d.who}
              className={`rounded-2xl border px-4 py-3 transition-all duration-500 ${
                i === active ? "border-white/25 bg-white/10" : "border-white/10 bg-white/[0.03]"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-[13.5px] font-semibold">
                    <span className="text-ink-300">{d.what} · </span>{d.who}
                  </div>
                  <div className="truncate text-[12px] text-ink-300">{d.status}</div>
                </div>
                <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${CHIP[d.tone]}`}>{d.chip}</span>
              </div>
              <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
                <div className={`h-full rounded-full ${BAR[d.tone]} transition-all duration-700`} style={{ width: `${i === active ? d.bar : d.bar * 0.6}%` }} />
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex items-start gap-2.5 border-t border-white/10 pt-4 text-[13px] text-ink-300">
          <BellOutlined className="mt-0.5 text-brand-300" />
          <span>SignToShip shows each one on your dashboard and reminds you to follow up, so nothing waits on your memory.</span>
        </div>
      </div>
    </div>
  );
}

export default function Proof() {
  return (
    <section aria-label="What changes" className="relative -mt-6 pb-8">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <Reveal className="rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-8">
          <dl className="grid grid-cols-2 gap-6 lg:grid-cols-4 lg:divide-x lg:divide-line">
            {FACTS.map(f => (
              <div key={f.label} className="lg:px-6 lg:first:pl-0">
                <dt className="sr-only">{f.label}</dt>
                <dd>
                  <div className="font-display text-[38px] font-extrabold leading-none text-ink sm:text-[44px]">
                    <span className="dp-gradient-text">
                      {"to" in f ? <CountUp to={f.to} suffix={f.suffix} /> : f.value}
                    </span>
                    {"unit" in f && f.unit && <span className="ml-1 text-[18px] font-bold text-ink-300">{f.unit}</span>}
                  </div>
                  <div className="mt-2 max-w-[210px] text-[13.5px] leading-snug text-ink-500">{f.label}</div>
                  <div className="mt-1.5 text-[11.5px] text-ink-300">{f.source}</div>
                </dd>
              </div>
            ))}
          </dl>
        </Reveal>

        <Reveal delay={80} className="mt-16 max-w-3xl">
          <span className="inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.16em] text-brand-600">
            <EyeOutlined /> The gap between your tools
          </span>
          <h2 className="mt-3 text-[32px] font-extrabold leading-tight text-ink sm:text-[42px]">
            Most deals are not lost to a no. <span className="dp-gradient-text">They go quiet.</span>
          </h2>
          <p className="mt-4 text-[16px] leading-relaxed text-ink-500">
            The proposal is in one tool, the contract in another and the invoice in a third. Nobody tells you the client read it,
            so the follow-up never happens.
          </p>
        </Reveal>

        <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Reveal className="rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-8">
            <span className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-300">What you use today</span>
            <h3 className="mt-2 text-[24px] font-extrabold leading-tight text-ink sm:text-[28px]">Five tools, five logins</h3>
            <ul className="mt-5 divide-y divide-line">
              {TOOLS.map(t => (
                <li key={t.name} className="flex items-start gap-3.5 py-3.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-canvas text-[15px] text-ink-400">{t.icon}</span>
                  <div>
                    <div className="text-[14.5px] font-semibold text-ink">{t.name}</div>
                    <div className="text-[13px] text-ink-400">{t.job}</div>
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={120}><DealsAtRisk /></Reveal>
        </div>
      </div>
    </section>
  );
}
