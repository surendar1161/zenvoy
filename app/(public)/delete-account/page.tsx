import type { Metadata } from "next";
import LegalPage, { CONTACT_EMAIL } from "@/components/legal/LegalPage";
import { getPageMetadata } from "@/lib/seo";

export const metadata: Metadata = getPageMetadata("/delete-account");

export default function DeleteAccountPage() {
  return (
    <LegalPage
      title="Delete your SignToShip account"
      updated="1 December 2026"
      intro="This page explains how to ask SignToShip to delete your account and the data linked to it. It applies to the SignToShip website and the SignToShip Android and iOS apps."
    >
      <section>
        <h2>Option 1: from inside SignToShip</h2>
        <ol className="list-decimal space-y-1.5 pl-6">
          <li>Sign in to SignToShip (website or app).</li>
          <li>Open <strong>Settings</strong> and go to the <strong>Profile</strong> tab.</li>
          <li>Choose <strong>Delete my account</strong> and confirm.</li>
        </ol>
        <p className="mt-3">Your request is recorded straight away and you will see a confirmation.</p>
      </section>
      <section>
        <h2>Option 2: by email</h2>
        <p>If you cannot sign in, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from the email address on your account with the subject “Delete my SignToShip account”. We may ask you to confirm it is you before we proceed.</p>
      </section>
      <section>
        <h2>What gets deleted</h2>
        <ul>
          <li>Your account, profile and brand settings.</li>
          <li>Your proposals, contracts, clients, projects, invoices, time entries, expenses, files and portals.</li>
          <li>Your notification settings and usage data linked to your account.</li>
        </ul>
        <p className="mt-3">If you have a paid plan, we cancel it as part of the deletion so you are not charged again. Payments already made are not refunded.</p>
      </section>
      <section>
        <h2>What we may keep</h2>
        <p>We may keep limited records where the law or a legitimate need requires it, for example payment and tax records, and signed contracts or signing records that other parties rely on. Records held by payment processors follow their own retention rules. We do not use retained records for anything else.</p>
      </section>
      <section>
        <h2>How long it takes</h2>
        <p>We aim to complete verified deletion requests within 30 days. Backups may take longer to be overwritten.</p>
      </section>
      <p>See also our <a href="/privacy">Privacy Policy</a>.</p>
    </LegalPage>
  );
}
