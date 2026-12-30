import { Reveal } from "@/components/site/motion";

/** The founder's own story, in their words. Only facts the founder has given: never embellish. */
export default function FounderNote() {
  return (
    <section className="px-5 pt-8 sm:px-6" aria-label="A note from the founder">
      <Reveal className="mx-auto max-w-3xl rounded-3xl border border-line bg-white p-8 shadow-soft sm:p-12">
        <span className="text-[13px] font-semibold uppercase tracking-[0.16em] text-brand-600">Why I built this</span>
        <div className="mt-5 space-y-4 text-[17px] leading-relaxed text-ink-700 sm:text-[18px]">
          <p>I&rsquo;ve spent about 10 years building software.</p>
          <p>
            I built SignToShip because winning a client shouldn&rsquo;t mean juggling one tool for the proposal, another for
            the contract and a third for the invoice.
          </p>
          <p>Now it all lives in one place, from first pitch to final payment.</p>
        </div>
        <div className="mt-7 border-t border-line pt-5">
          <div className="font-display text-[17px] font-bold text-ink">Surendar</div>
          <div className="text-[13.5px] text-ink-400">Founder, SignToShip</div>
        </div>
      </Reveal>
    </section>
  );
}
