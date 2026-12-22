import type { Metadata } from "next";
import LegalPage, { CONTACT_EMAIL } from "@/components/legal/LegalPage";
import { getPageMetadata } from "@/lib/seo";

export const metadata: Metadata = getPageMetadata("/terms");

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      updated="1 December 2026"
      intro="These terms govern your use of SignToShip at dealpilot.co.in and our mobile apps. By creating an account or using the service you agree to them."
    >
      <section>
        <h2>The service</h2>
        <p>SignToShip helps freelancers and small agencies create proposals and contracts with AI, send them for e-signature, invoice clients and manage projects. Features and limits depend on your plan, as shown on the pricing page.</p>
      </section>
      <section>
        <h2>Your account</h2>
        <p>You must be at least 18 and provide accurate information. You are responsible for activity under your account and for keeping your sign-in details secure.</p>
      </section>
      <section>
        <h2>Your content</h2>
        <p>You own the content you create. You give us the right to host, process and display it as needed to run the service for you and your recipients. You are responsible for your content and for having the right to use any client data you enter.</p>
      </section>
      <section>
        <h2>AI-generated content</h2>
        <p>AI output can be inaccurate or incomplete. It is not legal, tax or financial advice. You must review every proposal and contract before sending it, and you are responsible for what you send. Contract templates are not a substitute for a lawyer.</p>
      </section>
      <section>
        <h2>E-signatures</h2>
        <p>SignToShip records signatures with a timestamp, IP address and location. Whether an electronic signature is enforceable depends on the law that applies to your agreement; you are responsible for confirming that it suits your use. A signed contract cannot be edited.</p>
      </section>
      <section>
        <h2>Plans, billing and refunds</h2>
        <p>Paid plans renew each billing period until cancelled. You can cancel at any time from the billing portal and keep access until the end of the paid period. Payments are not refundable once a billing period has started. We may change prices with notice before your next renewal.</p>
      </section>
      <section>
        <h2>Acceptable use</h2>
        <p>Do not use SignToShip for anything unlawful, fraudulent or abusive, to send spam, to infringe others’ rights, to attempt to break or overload the service, or to access other users’ data.</p>
      </section>
      <section>
        <h2>Availability and changes</h2>
        <p>We work to keep the service available but do not guarantee uninterrupted operation. We may change or discontinue features. We may suspend accounts that breach these terms.</p>
      </section>
      <section>
        <h2>Disclaimer and liability</h2>
        <p>The service is provided “as is” without warranties to the extent permitted by law. To the extent permitted by law, our total liability for any claim is limited to the amount you paid us in the 12 months before the claim, and we are not liable for indirect or consequential loss, including lost deals or profits.</p>
      </section>
      <section>
        <h2>Termination</h2>
        <p>You can stop using SignToShip and request account deletion at any time. We may terminate or suspend access for breach of these terms.</p>
      </section>
      <section>
        <h2>Governing law</h2>
        <p>These terms are governed by the laws of India, and the courts of India have jurisdiction, unless mandatory local consumer law says otherwise.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>Questions about these terms: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. See also our <a href="/privacy">Privacy Policy</a>.</p>
      </section>
    </LegalPage>
  );
}
