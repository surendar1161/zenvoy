"use client";

import Link from "next/link";
import BlogArticle from "@/components/marketing/BlogArticle";
import ComparisonTable from "@/components/marketing/ComparisonTable";
import { ButtonLink } from "@/components/site/ui";

const p = { fontSize: 16, color: "#334155", lineHeight: 1.8, margin: "0 0 20px" } as const;
const h2 = { fontSize: 28, fontWeight: 800, color: "#0f172a", margin: "48px 0 16px", letterSpacing: "-0.3px" } as const;
const h3 = { fontSize: 20, fontWeight: 700, color: "#0f172a", margin: "28px 0 12px" } as const;
const ul = { fontSize: 16, color: "#334155", lineHeight: 1.8, paddingLeft: 20, margin: "0 0 24px" } as const;
const li = { margin: "0 0 10px" } as const;
const quote = {
  background: "#f8fafc", borderLeft: "4px solid #0ea5e9", borderRadius: "0 12px 12px 0",
  padding: "16px 20px", fontSize: 15, color: "#334155", lineHeight: 1.75, margin: "0 0 24px",
} as const;

const READ_ON = "January 1, 2027";

const SOURCES = [
  { name: "PMI: Lexicon of Project Management Terms (scope creep definition)", href: "https://www.pmi.org/-/media/pmi/documents/registered/pdf/pmbok-standards/pmi-lexicon-pm-terms.pdf" },
  { name: "AIGA: Standard Form of Agreement for Design Services, 2022 update", href: "https://www.aiga.org/sites/default/files/2022-04/Standard%20form%20of%20agreement_2022%20update.pdf" },
  { name: "FreshBooks: 2026 price change FAQ (US prices)", href: "https://www.freshbooks.com/2026-faq-price-change" },
  { name: "FreshBooks: Pricing, Canadian page (which plan has which feature)", href: "https://www.freshbooks.com/en-ca/pricing" },
  { name: "Toggl: Pricing", href: "https://toggl.com/pricing" },
  { name: "Ziflow: Pricing", href: "https://www.ziflow.com/pricing" },
];

const FEATURES = [
  { name: "What it helps with", values: { SignToShip: "Writing the scope, getting it signed, billing extras", FreshBooks: "Project budgets and accounting", "Toggl Track": "Hours used against the estimate", Ziflow: "Feedback and approvals on files" } },
  { name: "Starting price", values: { SignToShip: "Free plan; Pro is $12 a month", FreshBooks: "Lite is $23 a month", "Toggl Track": "Starter is $12 per user a month", Ziflow: "Free plan, 2 users" } },
  { name: "Proposals", values: { SignToShip: "Every plan, with AI drafting", FreshBooks: "Plus ($43 a month) and up", "Toggl Track": "Not found", Ziflow: "Not found" } },
  { name: "E-signatures", values: { SignToShip: "Listed from Pro", FreshBooks: "Plus and up", "Toggl Track": "Not found", Ziflow: "Not found" } },
  { name: "Time tracking", values: { SignToShip: true, FreshBooks: true, "Toggl Track": true, Ziflow: "Not found" } },
  { name: "Warning when hours run over", values: { SignToShip: false, FreshBooks: "Project budgets; alerts not confirmed", "Toggl Track": "Email alerts, Starter and up", Ziflow: "Not found" } },
  { name: "Compare versions of a design", values: { SignToShip: false, FreshBooks: "Not found", "Toggl Track": "Not found", Ziflow: "Yes, on the free plan too" } },
];

export default function PreventScopeCreepPage() {
  return (
    <BlogArticle
      tag="Guide"
      title="How to Prevent Scope Creep as a Freelancer"
      subtitle="Revision limits you can copy, a change order that takes five minutes, and an honest look at which tools help."
      date="January 1, 2027"
      dateIso="2027-01-01"
      readTime="8 min read"
      path="/blog/how-to-prevent-scope-creep-freelancer"
      faqs={[
        {
          q: "What is scope creep in freelancing?",
          a: "Scope creep is when a project grows but the price and deadline stay the same. For freelancers it is often a run of small requests, such as one more page or one more round of edits, that nobody priced.",
        },
        {
          q: "How many revisions should a freelancer include?",
          a: "There is no fixed rule. Two rounds is a common starting point for a small project. What matters more is saying what counts as a round, how long the client has to send feedback, and what an extra round costs.",
        },
        {
          q: "What should a freelance change order include?",
          a: "Name the original agreement, describe the new work, give the added price and the new delivery date, and ask for written approval. Start the extra work only after you have that approval.",
        },
        {
          q: "How do I tell a client something is out of scope?",
          a: "Say yes to the idea and put a price on it. For example: “Happy to add that. It isn't in the current scope, so it would be $300 and move delivery to Friday. Shall I send it over for approval?”",
        },
      ]}
    >
      <p style={p}>
        The homepage is approved. Then the client asks for &ldquo;one tiny tweak&rdquo;. Then their business partner has
        thoughts. Two weeks later you are on round six of a project you priced for two, and raising money now feels rude.
      </p>
      <p style={p}>
        You prevent most of this before the work starts, with a few plain sentences in the proposal. The rest comes down
        to one habit when a new request lands. This guide covers both, then compares four tools that help. We make one of
        them, SignToShip, so read that part with this in mind.
      </p>

      <h2 style={h2}>What scope creep costs you</h2>
      <p style={p}>
        The Project Management Institute defines scope creep as a project growing without matching changes to time, cost
        and resources. New requests are fine. The trouble is new requests at the old price.
      </p>
      <p style={p}>
        Here is an example. You quote $3,000 for a website and plan 40 hours, which is $75 an hour. Four &ldquo;quick&rdquo;
        requests take two and a half hours each. Now it is 50 hours, and you earned $60 an hour. You gave away a fifth of
        your rate, and no single request looked big enough to mention.
      </p>

      <h2 style={h2}>Five things to write down before you start</h2>

      <h3 style={h3}>1. Deliverables you can count</h3>
      <p style={p}>
        &ldquo;Website redesign&rdquo; can mean anything. &ldquo;Five pages: Home, About, Services, Blog, Contact&rdquo;
        cannot. Use numbers wherever you can: pages, words, concepts, minutes of video, file formats.
      </p>

      <h3 style={h3}>2. What is not included</h3>
      <p style={p}>
        List the three or four things clients usually assume. For a website, that might be copywriting, stock photos,
        hosting and translations. Add a price if you offer them. An exclusion with a price reads like a menu, not a
        refusal.
      </p>

      <h3 style={h3}>3. What counts as a revision round</h3>
      <p style={p}>
        &ldquo;Two rounds of revisions&rdquo; is only half a limit. If feedback arrives in nine emails from three people,
        is that one round or nine? Say so up front. You can adapt this:
      </p>
      <blockquote style={quote}>
        The price includes two rounds of revisions per page. A round is one combined list of changes, sent in writing by
        [contact name]. Changes to work already approved, or a new direction, are not revisions and will be quoted
        separately. Extra rounds are [$150] each.
      </blockquote>

      <h3 style={h3}>4. A deadline for feedback</h3>
      <p style={p}>
        A limit on rounds doesn&apos;t help if round two arrives in March. The design association AIGA publishes a standard
        agreement for design services. Its 2022 version gives the client five business days to respond to each
        deliverable. With no notice in that time, the work counts as accepted. That is a sensible model to borrow:
      </p>
      <blockquote style={quote}>
        Please send feedback within five business days of each delivery. If I don&apos;t hear from you by then, I will
        treat that stage as approved and move on to the next one.
      </blockquote>

      <h3 style={h3}>5. What happens when the work changes</h3>
      <p style={p}>
        The AIGA agreement splits changes into two kinds. Ordinary changes outside the scope are billed by the hour, and
        the schedule can move. Large changes, above a percentage you fill in, let the designer send a new proposal and
        wait for it to be signed. You can do the same in two sentences:
      </p>
      <blockquote style={quote}>
        Work outside this scope is billed at [$75] an hour, and I will confirm the cost and new delivery date with you
        before I start. If a change adds more than [20%] to the project, I will send a new proposal for it.
      </blockquote>
      <p style={p}>
        These are starting points, not legal advice. For a large contract, have a lawyer in your country read the wording.
      </p>

      <h2 style={h2}>When the extra request arrives</h2>
      <p style={p}>
        You don&apos;t need to be stern. Be quick and clear, and follow the same four steps each time.
      </p>
      <ol style={ul}>
        <li style={li}><strong>Check the scope.</strong> If the request is covered, do it and say so.</li>
        <li style={li}><strong>Price it the same day.</strong> A small, early number is easier to accept than a surprise on the final invoice.</li>
        <li style={li}><strong>Get a written yes.</strong> An email reply can do for a small extra. For a bigger one, send something to sign.</li>
        <li style={li}><strong>Then start.</strong> Starting first tells the client the work was free.</li>
      </ol>
      <p style={p}>A change order can be this short:</p>
      <blockquote style={quote}>
        Change to: Website project, agreed January 5<br />
        New work: Add a booking page with a calendar<br />
        Added cost: $450, due before this work starts<br />
        New delivery date: February 12 (was February 5)<br />
        Everything else in the original agreement stays the same.
      </blockquote>
      <p style={p}>
        Sometimes you will want to do a favour. Do it, but put it on the invoice as a line at $0: &ldquo;Extra banner
        size, $75, no charge this time.&rdquo; The client sees the value, and the next request has a price attached.
      </p>

      <h2 style={h2}>Tools that help, compared</h2>
      <p style={p}>
        No tool here stops scope creep by itself. Each one covers a different moment: agreeing the scope, watching the
        hours, or collecting feedback. Pick the one that matches where your projects go wrong.
      </p>
      <div style={{ margin: "0 0 16px" }}>
        <ComparisonTable
          competitors={[{ name: "SignToShip", highlight: true }, { name: "FreshBooks" }, { name: "Toggl Track" }, { name: "Ziflow" }]}
          features={FEATURES}
        />
      </div>
      <p style={{ ...p, fontSize: 14 }}>
        US dollar prices, billed monthly and before promotions, checked through search results on {READ_ON}. FreshBooks
        features come from its Canadian pricing page, so confirm them for your country. &ldquo;Not found&rdquo; means we
        did not see it in the sources listed below, not that it is certain to be missing.
      </p>

      <h3 style={h3}>SignToShip: for agreeing the scope and billing extras</h3>
      <p style={p}>
        Paste the client&apos;s brief and the <Link href="/ai-proposal-generator">AI proposal generator</Link> drafts the
        proposal, including scope and deliverables. Edit the numbers, then add your revision wording. You can also list
        optional add-ons with prices, and an extra revision round is one of the defaults.
      </p>
      <p style={p}>
        A signed contract is locked, so nobody can quietly edit it later. When the work changes, send a second short
        document for the client to approve. You can also track the extra hours and turn those entries into an{" "}
        <Link href="/features/invoicing">invoice</Link>.
      </p>
      <p style={p}>
        Now the limits. SignToShip does not count revision rounds or warn you when hours run over. Clients can tick
        add-ons on the proposal page, but that is only a price preview. Confirm the extras they want in writing before
        you bill. The free plan covers 5 proposals and 2 contracts a month, and Pro is $12 a month or $108 billed yearly.
        See the <Link href="/pricing">pricing page</Link> for the full list.
      </p>

      <h3 style={h3}>FreshBooks: for budgets next to your books</h3>
      <p style={p}>
        FreshBooks is accounting software first. Time tracking and project budgets are listed on every main plan, so you
        can see a fixed-price job against its plan. Proposals and e-signatures start on Plus, and profit by project is on
        Premium at $70 a month.
      </p>

      <h3 style={h3}>Toggl Track: for spotting the overrun early</h3>
      <p style={p}>
        On Starter and up, you set a time estimate for a project and Toggl emails you when you reach the threshold you
        chose. An alert at 75% of your hours gives you time to talk to the client while there is still budget left.
        Starter is $12 per user a month, or $9 a month billed yearly.
      </p>

      <h3 style={h3}>Ziflow: for messy feedback</h3>
      <p style={p}>
        If your rounds blur together because comments arrive by email, chat and phone, a proofing tool helps. Ziflow keeps
        feedback on the file itself and lets you compare versions. Its free plan lists unlimited proofs and reviewers for
        2 users, with access to each proof for up to 60 days. Save your approvals elsewhere if you need them for longer.
      </p>

      <h2 style={h2}>Where another tool is the better choice</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>Your scope is clear but you lose track of hours.</strong> Choose Toggl Track. SignToShip records time but
          won&apos;t alert you.
        </li>
        <li style={li}>
          <strong>You need full accounting as well.</strong> Choose FreshBooks. SignToShip sends invoices but does not
          replace your books.
        </li>
        <li style={li}>
          <strong>Several people review every design or video.</strong> Choose Ziflow. SignToShip has no tool for marking up
          files or comparing versions.
        </li>
      </ul>
      <p style={p}>
        Choose SignToShip if projects go wrong earlier than that: the proposal was vague, the contract never got signed, or
        extras never reached an invoice.
      </p>

      <h2 style={h2}>Do this before your next project</h2>
      <p style={p}>
        Open the last proposal you sent. Can you count every deliverable? Does it say what a round is, when feedback is
        due and what an extra costs? If not, paste in the wording above and change the numbers. Our guide to{" "}
        <Link href="/blog/how-to-price-freelance-projects">pricing freelance projects</Link> can help you set them.
      </p>
      <p style={p}>
        Turn your next client brief into a proposal, contract, signature request and payment link. Start free at{" "}
        <a href="https://www.signtoship.com">https://www.signtoship.com</a>.
      </p>
      <div style={{ margin: "8px 0 28px" }}>
        <ButtonLink href="/sign-up?source=prevent-scope-creep">Start free</ButtonLink>
      </div>

      <h2 style={h2}>Sources</h2>
      <p style={p}>
        We did not open these pages directly. The facts come from search result summaries of them, checked on {READ_ON}.
        Prices and plans change, so check the live page before you buy. SignToShip details come from our own product and
        pricing page.
      </p>
      <ul style={ul}>
        {SOURCES.map((source) => (
          <li key={source.href} style={li}>
            <a href={source.href} target="_blank" rel="noopener noreferrer">{source.name}</a>, checked through search on {READ_ON}
          </li>
        ))}
      </ul>
    </BlogArticle>
  );
}
