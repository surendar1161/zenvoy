import type { ReactNode } from "react";

export const CONTACT_EMAIL = "surendar@dealpilot.co.in";

/** Shared layout for the privacy policy and terms of service. */
export default function LegalPage({
  title, updated, intro, children,
}: { title: string; updated: string; intro: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-5 pb-20 pt-14 sm:px-6 sm:pt-20">
      <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{title}</h1>
      <p className="mt-2 text-[13.5px] text-ink-300">Last updated: {updated}</p>
      <p className="mt-6 text-[15.5px] leading-relaxed text-ink-400">{intro}</p>
      <div className="mt-8 space-y-8 text-[15.5px] leading-relaxed text-ink-400 [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink [&_li]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-6 [&_a]:text-brand-600 [&_a]:underline">
        {children}
      </div>
    </main>
  );
}
