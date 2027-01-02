import Link from "next/link";
import Logo from "./Logo";
import InstallRunwayBadge from "./InstallRunwayBadge";

const COLS = [
  { h: "Product", l: [["AI proposals", "/ai-proposal-generator"], ["Contracts", "/features/contracts"], ["E-signatures", "/features/e-signatures"], ["Invoicing", "/features/invoicing"], ["Client portal", "/features/client-portal"]] },
  { h: "For", l: [["Designers", "/for/designers"], ["Web developers", "/for/web-developers"], ["Copywriters", "/for/copywriters"], ["Consultants", "/for/consultants"], ["Agencies", "/for/marketing-agencies"], ["Small agencies", "/for/small-agencies"]] },
  { h: "Compare", l: [["vs Bonsai", "/alternative/bonsai"], ["vs HoneyBook", "/alternative/honeybook"], ["vs PandaDoc", "/alternative/pandadoc"], ["vs Proposify", "/alternative/proposify"], ["vs Rocketlane", "/alternative/rocketlane"]] },
  { h: "Resources", l: [["Blog", "/blog"], ["Proposal generators", "/generate/proposal"], ["11 best generators", "/blog/best-ai-proposal-generators"], ["Guides", "/guides"], ["Pricing", "/pricing"]] },
];

export default function Footer() {
  return (
    <footer className="border-t border-line bg-white" aria-label="Footer">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-10 px-5 py-14 sm:px-6 lg:grid-cols-[1.4fr_repeat(4,minmax(0,1fr))]">
        <div className="col-span-2 lg:col-span-1">
          <Link href="/"><Logo /></Link>
          <p className="mt-4 max-w-[260px] text-[14px] leading-relaxed text-ink-400">Your AI envoy for every client, every deal. Calm tools for freelancers who&rsquo;d rather be creating.</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {/* Directory badge: QuickToolz publishes the listing once it finds this link. */}
            <a href="https://www.quicktoolz.com/products/signtoship" target="_blank" rel="noopener">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="https://www.quicktoolz.com/badges/featured-light.svg" alt="Featured on QuickToolz" width={180} height={54} loading="lazy" />
            </a>
            <InstallRunwayBadge />
          </div>
        </div>
        {COLS.map(c => (
          <nav key={c.h} aria-label={c.h}>
            <div className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-ink">{c.h}</div>
            <ul className="mt-4 space-y-2.5">
              {c.l.map(([t, h]) => <li key={t}><Link href={h} className="text-[14px] text-ink-400 transition hover:text-brand-600">{t}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-5 text-[12.5px] text-ink-300 sm:px-6">
          <span>© {new Date().getFullYear()} SignToShip. All rights reserved.</span>
          <span className="flex gap-4">
            <Link href="/partners" className="transition hover:text-brand-600">Affiliates</Link>
            <Link href="/privacy" className="transition hover:text-brand-600">Privacy</Link>
            <Link href="/terms" className="transition hover:text-brand-600">Terms</Link>
            <Link href="/delete-account" className="transition hover:text-brand-600">Delete account</Link>
          </span>
          <a href="https://www.producthunt.com/products/zenvoy" target="_blank" rel="noopener noreferrer" className="transition hover:text-brand-600">
            SignToShip on Product Hunt
          </a>
          <span>Built with AI · Stripe · Supabase</span>
        </div>
      </div>
    </footer>
  );
}
