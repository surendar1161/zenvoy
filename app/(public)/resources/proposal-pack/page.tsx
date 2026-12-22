/**
 * The free client proposal pack: the page a visitor reaches after leaving their
 * email in the home page lead magnet (components/home/LeadMagnet.tsx), and the
 * link in the delivery email. Content lives in lib/proposal-pack.ts.
 *
 * Kept out of search results (noindex, not in the sitemap) so the email form
 * stays the way in, but the link itself is not secret.
 */
import type { Metadata } from "next";
import { ButtonLink } from "@/components/site/ui";
import {
  PACK_TEMPLATES, PACK_CHECKLIST, PACK_PRICING_STEPS, PACK_FOLLOW_UPS,
} from "@/lib/proposal-pack";

export const metadata: Metadata = {
  title: "Your client proposal pack",
  description: "5 proposal templates for agencies and service teams, a pre-send checklist, a pricing worksheet and 5 follow-up emails.",
  robots: { index: false, follow: true },
};

const h2 = "font-display text-[24px] font-bold text-ink sm:text-[28px]";
const card = "rounded-2xl border border-line bg-white p-5 shadow-soft sm:p-6";

export default function ProposalPackPage() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-12 sm:px-6 sm:py-16">
      <header>
        <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-brand-600">Free resource pack</p>
        <h1 className="mt-3 text-[32px] font-extrabold leading-tight text-ink sm:text-[42px]">Your client proposal pack</h1>
        <p className="mt-4 max-w-2xl text-[16.5px] leading-relaxed text-ink-500">
          Five proposal templates for agencies and service teams, a 12-point check before you send, a pricing worksheet and five follow-up emails.
          Replace anything in [brackets]. To keep a copy, use your browser&rsquo;s Print and choose Save as PDF.
        </p>
        <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-2 text-[13.5px]">
          {[["#templates", "Templates"], ["#checklist", "Checklist"], ["#pricing", "Pricing worksheet"], ["#follow-ups", "Follow-up emails"]].map(([href, label]) => (
            <a key={href} href={href} className="rounded-full border border-line bg-white px-3.5 py-1.5 font-medium text-ink-700 transition hover:border-brand-300 hover:text-brand-600">{label}</a>
          ))}
        </nav>
      </header>

      <section id="templates" className="mt-14 scroll-mt-24">
        <h2 className={h2}>1. Five proposal templates</h2>
        <div className="mt-6 space-y-6">
          {PACK_TEMPLATES.map((t, i) => (
            <article key={t.id} className={card} aria-labelledby={`tpl-${t.id}`}>
              <div className="text-[12.5px] font-semibold text-ink-400">Template {i + 1} · {t.forWho}</div>
              <h3 id={`tpl-${t.id}`} className="mt-1 text-[19px] font-bold text-ink">{t.title}</h3>
              <dl className="mt-4 space-y-3">
                {t.sections.map(s => (
                  <div key={s.heading}>
                    <dt className="text-[14px] font-semibold text-ink-700">{s.heading}</dt>
                    <dd className="mt-0.5 text-[14.5px] leading-relaxed text-ink-500">{s.body}</dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>
      </section>

      <section id="checklist" className="mt-14 scroll-mt-24">
        <h2 className={h2}>2. Check these 12 points before you send</h2>
        <ol className={`${card} mt-6 list-decimal space-y-2.5 pl-10 text-[14.5px] leading-relaxed text-ink-600`}>
          {PACK_CHECKLIST.map(item => <li key={item}>{item}</li>)}
        </ol>
      </section>

      <section id="pricing" className="mt-14 scroll-mt-24">
        <h2 className={h2}>3. Pricing worksheet</h2>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-500">Work out a price from your own numbers, in five steps.</p>
        <ol className="mt-6 space-y-3">
          {PACK_PRICING_STEPS.map((s, i) => (
            <li key={s.step} className={card}>
              <div className="text-[15px] font-semibold text-ink">{i + 1}. {s.step}</div>
              <p className="mt-1 text-[14.5px] leading-relaxed text-ink-500">{s.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="follow-ups" className="mt-14 scroll-mt-24">
        <h2 className={h2}>4. Five follow-up emails</h2>
        <div className="mt-6 space-y-4">
          {PACK_FOLLOW_UPS.map(f => (
            <article key={f.subject} className={card}>
              <div className="text-[12.5px] font-semibold text-ink-400">{f.when}</div>
              <div className="mt-1 text-[15px] font-semibold text-ink">Subject: {f.subject}</div>
              <p className="mt-2 text-[14.5px] leading-relaxed text-ink-500">{f.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-16 rounded-3xl border border-line bg-gradient-to-br from-brand-50 via-white to-violet-50 p-8 text-center">
        <h2 className="font-display text-[24px] font-bold text-ink">Send these as proposals clients can sign and pay</h2>
        <p className="mx-auto mt-3 max-w-xl text-[15px] leading-relaxed text-ink-500">
          SignToShip turns a proposal into a signed contract, a project and an invoice, in one place. The free plan covers your first proposals.
        </p>
        <ButtonLink href="/sign-up" size="lg" className="mt-6">Try SignToShip free</ButtonLink>
      </section>
    </main>
  );
}
