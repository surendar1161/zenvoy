import type { Metadata } from "next";
import LegalPage, { CONTACT_EMAIL } from "@/components/legal/LegalPage";
import { getPageMetadata } from "@/lib/seo";

export const metadata: Metadata = getPageMetadata("/partners");

export default function PartnersPage() {
  return (
    <LegalPage
      title="Partner and referral program"
      updated="1 December 2026"
      intro="If you teach, review or recommend tools for freelancers, or you simply know people who send proposals for a living, you can refer them to DealPilot."
    >
      <section>
        <h2>How it works today</h2>
        <ol className="list-decimal space-y-1.5 pl-6">
          <li>Create a free DealPilot account and open <strong>Referrals</strong> in the sidebar to get your personal link.</li>
          <li>Share the link. When someone signs up through it, we record that you referred them.</li>
          <li>When they start a paid plan, the referral shows as converted.</li>
        </ol>
        <p className="mt-3">We track referrals automatically. <strong>Rewards are not set up yet and nothing is paid automatically.</strong> If you run a channel, newsletter or course and want to agree terms before sharing, write to us first.</p>
      </section>
      <section>
        <h2>Fair use</h2>
        <ul>
          <li>You cannot refer yourself, and each person can be credited to one referrer only (the first link they used).</li>
          <li>Do not spam, mislead people about DealPilot, or buy ads on our brand name.</li>
          <li>We may remove referrals that look fraudulent.</li>
        </ul>
      </section>
      <section>
        <h2>Talk to us</h2>
        <p>Partnership questions: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Referral links store a short cookie described in our <a href="/privacy">Privacy Policy</a>.</p>
      </section>
    </LegalPage>
  );
}
