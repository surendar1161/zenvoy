import type { Metadata } from "next";
import LegalPage, { CONTACT_EMAIL } from "@/components/legal/LegalPage";
import { getPageMetadata } from "@/lib/seo";

export const metadata: Metadata = getPageMetadata("/privacy");

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="2 January 2027"
      intro="SignToShip (“we”, “us”) provides AI proposal, contract and client-work software at dealpilot.co.in and in our Android and iOS apps. This policy explains what personal data we collect, why, who we share it with, and the choices you have."
    >
      <section>
        <h2>Data we collect</h2>
        <ul>
          <li><strong>Account data:</strong> your name, email address, sign-in details (stored hashed by our authentication provider) and profile and brand settings.</li>
          <li><strong>Content you create:</strong> proposals, contracts, invoices, projects, time entries, expenses, files, and the names and contact details of your clients that you enter.</li>
          <li><strong>Referral cookie:</strong> if you arrive through a referral link, we store the referrer’s short code in a cookie for 60 days so we can credit them if you sign up. A newer referral link replaces an older one. If you sign up, the code is also saved on your account. It contains no personal data about you.</li>
          <li><strong>Affiliate program:</strong> if you apply to be an affiliate, we store your name, country, channel link, audience size and the PayPal or Wise email you give us, so we can review your application and pay your commission. We record the payments of customers you referred to calculate commission; you see amounts and dates only, never who they are.</li>
          <li><strong>Signing records:</strong> when a document is signed or accepted we record the signer’s name, signature, timestamp, IP address and approximate location, so the signature can be evidenced.</li>
          <li><strong>Usage and device data:</strong> pages viewed, feature use, browser and device type, and document view tracking for documents you send.</li>
          <li><strong>Payment data:</strong> subscriptions are processed by Chargebee and client payments by Stripe. We do not store full card numbers; we keep plan, status and transaction references.</li>
        </ul>
      </section>
      <section>
        <h2>How we use it</h2>
        <ul>
          <li>To provide the service: create, send, sign, invoice and manage your work.</li>
          <li>To generate content with AI at your request (see below).</li>
          <li>To process payments, send transactional emails and notifications, and prevent fraud and abuse.</li>
          <li>To measure and improve the product and our marketing, including conversion measurement for our own advertising.</li>
        </ul>
      </section>
      <section>
        <h2>AI processing</h2>
        <p>When you use an AI feature, the text you submit (for example a client brief or a section to rewrite) is sent to our AI providers, OpenAI and Anthropic, to produce the result. Do not enter information you are not allowed to share with them. We do not sell your content.</p>
      </section>
      <section id="chrome-extension">
        <h2>Chrome extension</h2>
        <p>The SignToShip Chrome extension turns text you select on a web page into a proposal draft. It reads the text you selected only when you click its menu item or its toolbar button. It does not run in the background on the pages you visit, does not record your browsing, and stores nothing in the extension.</p>
        <p>When you choose to create a proposal, the selected text and any client name, company or budget you typed are passed to SignToShip in your browser tab to fill in the proposal form. They reach our servers and our AI providers only when you generate the proposal, and are then handled like any other content you create.</p>
        <p>Our use of information received from the extension complies with the <a href="https://developer.chrome.com/docs/webstore/program-policies/user-data-faq">Chrome Web Store User Data Policy</a>, including the Limited Use requirements. We use it only to create your proposal. We do not sell it, use it for advertising or credit decisions, or let people read it, except with your consent, for security, or where the law requires it.</p>
      </section>
      <section>
        <h2>Who we share data with</h2>
        <p>We use service providers to run SignToShip: Vercel (hosting and analytics), Supabase (database, authentication and file storage), OpenAI and Anthropic (AI generation), Chargebee and Stripe (payments), Google (advertising conversion measurement and tag management) and an email delivery provider. They process data only to provide their service to us. Documents you send are visible to the recipients you choose. We may disclose data if required by law. We do not sell personal data.</p>
      </section>
      <section>
        <h2>Client portal and shared links</h2>
        <p>Proposals, contracts and portals are shared through secret links. Anyone with the link can view that item, so share links only with the intended recipient.</p>
      </section>
      <section>
        <h2>Retention and deletion</h2>
        <p>We keep your data while your account is active. You can delete content in the app, and you can ask us to delete your account and associated data from Settings in the app or on the website, on our <a href="/delete-account">account deletion page</a>, or by emailing <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. We will act on verified requests within a reasonable time, except where we must keep records for legal, tax or fraud-prevention reasons, such as signed contracts and payment records.</p>
      </section>
      <section>
        <h2>Your rights</h2>
        <p>Depending on where you live, you may have the right to access, correct, export or delete your personal data, and to object to or restrict certain processing. Email us to exercise these rights.</p>
      </section>
      <section>
        <h2>Security</h2>
        <p>We use encrypted connections and database access controls to protect your data. No system is perfectly secure, so please use a strong, unique sign-in secret.</p>
      </section>
      <section>
        <h2>Children</h2>
        <p>SignToShip is for business use by adults. It is not directed at children under 18 and we do not knowingly collect their data.</p>
      </section>
      <section>
        <h2>International transfers</h2>
        <p>Our providers may process data in countries other than your own, including the United States and India.</p>
      </section>
      <section>
        <h2>Changes</h2>
        <p>We may update this policy and will change the date above when we do. Material changes will be notified in the app or by email.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>Questions or requests: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
      </section>
    </LegalPage>
  );
}
