import type { Metadata } from "next";
import LegalPage, { CONTACT_EMAIL } from "@/components/legal/LegalPage";
import { getPageMetadata } from "@/lib/seo";
import { COMMISSION_RATE_PERCENT, COMMISSION_WINDOW_MONTHS, PAYOUT_HOLD_DAYS } from "@/lib/affiliates";
import { REF_COOKIE_MAX_AGE_S } from "@/lib/referrals";

export const metadata: Metadata = getPageMetadata("/partners");

const COOKIE_DAYS = Math.round(REF_COOKIE_MAX_AGE_S / 86_400);

/** Public affiliate program page. Terms here must match the constants in lib/affiliates.ts. */
export default function PartnersPage() {
  return (
    <LegalPage
      title="SignToShip affiliate program"
      updated="12 December 2026"
      intro={`Earn ${COMMISSION_RATE_PERCENT}% of every payment from the freelancers and agencies you refer, for ${COMMISSION_WINDOW_MONTHS} months. For creators, newsletter writers, coaches and communities who help people win client work.`}
    >
      <section>
        <h2>What you earn</h2>
        <ul>
          <li><strong>{COMMISSION_RATE_PERCENT}% recurring commission</strong> on every payment a referred customer makes, for {COMMISSION_WINDOW_MONTHS} months from their first payment. Monthly and yearly plans both count.</li>
          <li>Commission is calculated on the amount paid, excluding tax.</li>
          <li>Referrals are tracked for {COOKIE_DAYS} days after someone clicks your link. If they click another affiliate&apos;s link later, the latest link gets the credit.</li>
        </ul>
      </section>

      <section>
        <h2>How to join</h2>
        <ol className="list-decimal space-y-1.5 pl-6">
          <li><a href="/sign-up">Create a free SignToShip account</a> (it also lets you try the product you will recommend).</li>
          <li>Open <strong>Referrals</strong> in the sidebar and fill in the short affiliate application: where you will promote SignToShip and how you want to be paid.</li>
          <li>We review every application by hand, usually within two working days, and notify you in the app.</li>
          <li>Once approved, share your personal link. Your Referrals page shows sign-ups and your commission: on hold, payable and paid.</li>
        </ol>
      </section>

      <section>
        <h2>How you get paid</h2>
        <ul>
          <li>Each commission is held for {PAYOUT_HOLD_DAYS} days after the payment, to cover refunds and chargebacks. After that it becomes payable.</li>
          <li>We pay once a month by <strong>PayPal or Wise</strong>, once your payable balance reaches USD 50 (or INR 4,000 for rupee payments).</li>
          <li>If a referred customer is refunded, the matching commission is removed.</li>
          <li>You are responsible for any tax due on your commission in your country.</li>
        </ul>
      </section>

      <section id="terms">
        <h2>Rules</h2>
        <ul>
          <li>You cannot refer yourself or accounts you control, and a customer can be credited to one affiliate only.</li>
          <li>Do not spam, send unsolicited bulk messages, or mislead people about SignToShip&apos;s features or pricing.</li>
          <li>Do not bid on &quot;SignToShip&quot; or close variations in search ads, and do not pretend to be SignToShip.</li>
          <li>Say clearly that you earn a commission when you recommend SignToShip.</li>
          <li>We may withhold commission on referrals that look fraudulent, and we may end an affiliate&apos;s participation if these rules are broken. We may change these terms with 30 days&apos; notice; commission already earned is not affected.</li>
        </ul>
      </section>

      <section>
        <h2>Not an affiliate?</h2>
        <p>Every SignToShip user has a referral link on the Referrals page and can see who signed up through it. Cash commission is only for approved affiliates.</p>
      </section>

      <section>
        <h2>Talk to us</h2>
        <p>Questions about the program: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Referral links store a short cookie described in our <a href="/privacy">Privacy Policy</a>.</p>
      </section>
    </LegalPage>
  );
}
