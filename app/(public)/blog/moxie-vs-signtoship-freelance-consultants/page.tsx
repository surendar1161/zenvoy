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

const READ_ON = "December 28, 2026";

const SOURCES = [
  { name: "Moxie: Pricing", href: "https://www.withmoxie.com/pricing" },
  { name: "Moxie: Home page (trial terms)", href: "https://www.withmoxie.com/" },
  { name: "Moxie: Teams and collaborators", href: "https://www.withmoxie.com/product-pages/teams-and-collaborators-for-freelancers" },
  { name: "Moxie: Invoicing", href: "https://www.withmoxie.com/product-pages/invoicing-for-freelancers" },
  { name: "Moxie Help: Create, finalize, and share an agreement", href: "https://help.withmoxie.com/en/articles/16180380-create-finalize-and-share-an-agreement" },
  { name: "Moxie Help: Build agreement packages", href: "https://help.withmoxie.com/en/articles/16950634-build-agreement-packages-that-connect-offers-payments-and-projects" },
  { name: "Moxie Help: Draft and rewrite content with Assistant", href: "https://help.withmoxie.com/en/articles/16180247-draft-and-rewrite-content-with-assistant" },
  { name: "Moxie Help: Create a recurring invoice", href: "https://help.withmoxie.com/en/articles/16180049-create-a-recurring-invoice" },
  { name: "Moxie Help: Create a scheduling link", href: "https://help.withmoxie.com/en/articles/16180120-create-a-scheduling-link" },
  { name: "Moxie Help: Connect Zapier, Make, and Pabbly", href: "https://help.withmoxie.com/en/articles/16189298-connect-zapier-make-and-pabbly" },
  { name: "Moxie Help: Moving from Moxie V3 to Moxie V4", href: "https://help.withmoxie.com/en/articles/16240983-moving-from-moxie-v3-to-moxie-v4" },
  { name: "Digital Journal: Hectic changes name to Moxie (press release)", href: "https://www.digitaljournal.com/pr/news/prodigy-press-wire/hectic-freelancer-app-rebrands-changes-name-to-moxie" },
  { name: "G2: Moxie reviews (user opinion only)", href: "https://www.g2.com/products/geoff-mina-moxie/reviews" },
];

const FEATURES = [
  { name: "Free plan", values: { SignToShip: "Yes: 5 proposals and 2 contracts a month", Moxie: "None found; 14-day trial" } },
  { name: "Lowest paid plan, monthly", values: { SignToShip: "$12 (Pro)", Moxie: "$12 (Starter)" } },
  { name: "Lowest paid plan, billed yearly", values: { SignToShip: "$108 a year", Moxie: "$120 a year" } },
  { name: "Plan for up to 5 people, monthly", values: { SignToShip: "$29 (Business)", Moxie: "$40 (Teams)" } },
  { name: "Starting a proposal", values: { SignToShip: "Paste a brief or answer five questions", Moxie: "Blank, built-in structure or saved template, with an AI writing assistant" } },
  { name: "E-signatures", values: { SignToShip: "Listed from Pro", Moxie: true } },
  { name: "Time tracking to invoice", values: { SignToShip: "Select entries, create an invoice", Moxie: "Yes, and recurring invoices can collect unbilled hours" } },
  { name: "Client payments", values: { SignToShip: "Stripe", Moxie: "Stripe and PayPal" } },
  { name: "Clients book their own calls", values: { SignToShip: "Only by adding your own link, such as Calendly", Moxie: "Yes, from Starter" } },
  { name: "Client portal", values: { SignToShip: "Pro", Moxie: "White-labeled, from Pro ($25)" } },
  { name: "Zapier and QuickBooks", values: { SignToShip: false, Moxie: "From Pro ($25)" } },
];

export default function MoxieVsSignToShipPage() {
  return (
    <BlogArticle
      tag="Comparison"
      title="Moxie vs SignToShip for Freelance Consultants"
      subtitle="Both start at $12 a month. One is built to run your whole practice, the other to get the next engagement signed. Here is how to pick."
      date="December 28, 2026"
      dateIso="2026-12-28"
      readTime="7 min read"
      path="/blog/moxie-vs-signtoship-freelance-consultants"
      faqs={[
        {
          q: "How much does Moxie cost in 2026?",
          a: "Moxie's pricing page lists Starter at $12 a month, Pro at $25 and Teams at $40. Billed yearly, that works out at $10, $20 and $32 a month. We checked through search results on December 28, 2026. Some older Moxie pages show other prices, so confirm on the pricing page.",
        },
        {
          q: "Does Moxie have a free plan?",
          a: "We found a 14-day free trial with no credit card required, but no ongoing free plan. SignToShip has a free plan with 5 proposals and 2 contracts a month.",
        },
        {
          q: "Is Moxie the same as Hectic?",
          a: "Yes. The Hectic freelance app was renamed Moxie in 2023, so older reviews and tutorials may use the old name.",
        },
        {
          q: "What is a good Moxie alternative for consultants?",
          a: "If writing proposals is the slow part of your week, SignToShip drafts one from the client's brief and carries it through to contract, signature and invoice. If you need self-booking, accounting links or automatic billing of tracked hours, Moxie is the better fit.",
        },
      ]}
    >
      <p style={p}>
        The discovery call went well. The client wants a 90-day operations review, maybe a retainer after that, and
        &ldquo;something in writing by Thursday.&rdquo; It is now Wednesday night. You have two pages of notes and a blank
        document.
      </p>
      <p style={p}>
        Moxie and SignToShip can both get you from those notes to a paid engagement. They put the effort in different
        places. Moxie covers the whole practice: calls, projects, hours, invoices and basic accounting. SignToShip puts
        most of its weight on the proposal and what follows from it. We make SignToShip, so weigh our view accordingly.
        We have tried to be plain about where Moxie is ahead.
      </p>

      <h2 style={h2}>The short answer</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>Choose SignToShip</strong> if every engagement needs a fresh scope, and writing it up is what holds you
          back.
        </li>
        <li style={li}>
          <strong>Choose Moxie</strong> if you bill many hours to several clients, want prospects to book their own calls,
          and need your tools to talk to QuickBooks or Zapier.
        </li>
      </ul>

      <h2 style={h2}>Moxie vs SignToShip at a glance</h2>
      <div style={{ margin: "0 0 16px" }}>
        <ComparisonTable
          competitors={[{ name: "SignToShip", highlight: true }, { name: "Moxie" }]}
          features={FEATURES}
        />
      </div>
      <p style={{ ...p, fontSize: 14 }}>
        Prices are in USD, checked through search results on {READ_ON}. Every Moxie entry comes from the Moxie pages listed
        under Sources.
      </p>

      <h2 style={h2}>Pricing: the same $12, for different things</h2>
      <p style={p}>
        At the entry level, price will not decide this. Moxie Starter is $12 a month, or $120 billed yearly. SignToShip Pro
        is $12 a month, or $108 billed yearly. What you get for it is the real question.
      </p>
      <p style={p}>
        Moxie Starter is broad. It lists client and project management, proposals, invoicing, time tracking, a sales
        pipeline, basic accounting, forms, meeting schedulers and an AI assistant. The white-labeled client portal,
        workflow automations, custom domain, support tickets and QuickBooks link come with Pro, at $25 a month or $240 a
        year.
      </p>
      <p style={p}>
        SignToShip Pro includes unlimited proposals and contracts, e-signatures, proposal open tracking, three-tier
        pricing, milestone schedules and no SignToShip branding. The <Link href="/pricing">pricing page</Link> has the full
        list. There is also a free plan, with 5 proposals and 2 contracts a month, which may be plenty if you sign one or
        two engagements a quarter.
      </p>
      <p style={p}>
        So check which Moxie plan you would really use. If you want a branded portal, compare $240 a year with $108. If
        Starter covers you, the two cost nearly the same.
      </p>
      <p style={p}>
        Working with others? Moxie Teams is $40 a month and SignToShip Business is $29. Both cover up to five team members.
        Moxie Pro also includes unlimited project collaborators, which suits a consultant who brings in one specialist at a
        time.
      </p>

      <h2 style={h2}>From discovery notes to proposal</h2>
      <h3 style={h3}>How Moxie does it</h3>
      <p style={p}>
        In current Moxie, proposals, contracts and quotes are all built as an &ldquo;agreement.&rdquo; You choose the client,
        then start from a blank page, a built-in structure or your own saved template. You add packages, terms and
        signature areas. An AI assistant in the editor can draft or rewrite text once you describe the audience, purpose,
        facts and tone.
      </p>
      <p style={p}>
        The packages are well thought out. A client can accept one bundle, choose one option, or combine several. Each can
        be one-time, recurring or hourly. If you sell a fixed audit followed by a monthly advisory option, both fit in one
        document.
      </p>
      <h3 style={h3}>How SignToShip does it</h3>
      <p style={p}>
        SignToShip begins with the brief itself. Paste the client&apos;s request and the{" "}
        <Link href="/ai-proposal-generator">AI proposal generator</Link> fills in the project form for you to check. It then
        drafts the whole proposal, and you edit it section by section. There are consulting templates for business strategy,
        tech advisory and HR work if you would rather start there.
      </p>
      <p style={p}>
        The difference is what you face first. In Moxie you assemble a document and get help with the words. In SignToShip
        you get a full draft and cut it down.
      </p>
      <p style={p}>
        Either way, read the draft as if you were the client&apos;s finance director. Check the number of workshops, who has
        to attend, and what happens when the client is late with data. AI cannot know what you agreed on the call unless you
        told it.
      </p>

      <h2 style={h2}>Retainers and hourly work</h2>
      <p style={p}>
        This is where many consultants earn their steady money, and Moxie is stronger here.
      </p>
      <p style={p}>
        Say you charge $1,500 a month for advice, plus $150 for each extra hour. Moxie can put a recurring invoice on a
        schedule and add billable time that has not been invoiced yet, at the project&apos;s hourly rate. With Stripe, it
        can also charge the client&apos;s saved card on the due date.
      </p>
      <p style={p}>
        SignToShip handles the same client with more steps. A retainer agreement is one of its 15 contract types, with
        fields for included hours, the overage rate, rollover and the notice period. You can track time against a project,
        select the unbilled entries and turn them into an invoice.{" "}
        <Link href="/features/invoicing">Recurring invoices</Link> can repeat weekly, monthly, quarterly or yearly.
      </p>
      <p style={p}>
        But the two do not join up. A recurring SignToShip invoice repeats the same amounts, so the extra hours go on a
        separate invoice. It also does not charge a saved card. With one or two retainers, that is a few minutes a month.
        With ten, choose Moxie.
      </p>

      <h2 style={h2}>Signature and first payment</h2>
      <p style={p}>
        Both tools let clients sign online. In Moxie you add at least one client signer before you share an agreement. You
        can also set up an upfront deposit for hourly work, which goes on the first invoice in full.
      </p>
      <p style={p}>
        In SignToShip the client opens a link and types or draws a signature, with no account to create. For the deposit,
        you paste a Stripe payment link into the proposal and the client sees a button to pay. You create that link in your
        own Stripe account first.
      </p>
      <p style={p}>
        Moxie connects to both Stripe and PayPal. SignToShip works with Stripe only. If your clients pay by PayPal, that
        matters more than anything else in the table.
      </p>

      <h2 style={h2}>Where Moxie is the better choice</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>You sell time.</strong> Unbilled hours can flow into a scheduled invoice without you picking them out.
        </li>
        <li style={li}>
          <strong>Prospects book calls with you.</strong> Moxie has its own scheduling links, with calendar checks to avoid
          double booking. SignToShip has no booking page of its own. You can add
          a Calendly-style link that shows on accepted proposals and in client portals, but that is one more account to run.
        </li>
        <li style={li}>
          <strong>Your accounts live in QuickBooks.</strong> Moxie Pro connects to it. SignToShip does not.
        </li>
        <li style={li}>
          <strong>You build your own workflows.</strong> Moxie Pro has automations and connects to Zapier, Make and Pabbly.
          SignToShip&apos;s automations are simpler rules, such as a reminder when a proposal goes unopened.
        </li>
        <li style={li}>
          <strong>Clients send you requests.</strong> Moxie Pro includes support tickets. SignToShip has messages in the
          client portal, but no ticket queue.
        </li>
      </ul>

      <h2 style={h2}>Where SignToShip is the better choice</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>Each engagement is different.</strong> A pricing review and a post-merger plan share very little text. A
          draft from the brief helps more than a saved template.
        </li>
        <li style={li}>
          <strong>You send only a few proposals.</strong> The free plan has no end date. Moxie&apos;s trial lasts 14 days.
        </li>
        <li style={li}>
          <strong>You want a portal for less.</strong> It is part of SignToShip Pro at $12 a month.
        </li>
        <li style={li}>
          <strong>You already have a calendar and an accountant.</strong> You may only need the part between the call and the
          signature.
        </li>
      </ul>

      <h2 style={h2}>What users say about Moxie</h2>
      <p style={p}>
        There is not much to go on. The G2 page we found showed only four reviews, averaging 4.5 out of 5. One reviewer
        liked replacing several separate tools. Others found the interface dated or the project management clunky. Four
        opinions are not a pattern, and Moxie&apos;s help center now documents a new version, called V4. Judge the current
        product in the trial instead.
      </p>

      <h2 style={h2}>How to test both in an hour</h2>
      <ol style={ul}>
        <li style={li}>Take the notes from your last real discovery call. Remove anything confidential.</li>
        <li style={li}>Build the proposal in each tool, and time it.</li>
        <li style={li}>Send it to yourself and sign it on your phone.</li>
        <li style={li}>Log three hours against the project, then invoice them.</li>
      </ol>
      <p style={p}>
        If step two was the painful part of your old process, lean towards SignToShip. If it was step four, lean towards
        Moxie. Not sure how to price the work in the first place? Start with our guide to{" "}
        <Link href="/blog/how-to-price-freelance-projects">pricing freelance projects</Link>.
      </p>

      <h2 style={h2}>Try it with your next brief</h2>
      <p style={p}>
        Turn your next client brief into a proposal, contract, signature request and payment link. Start free at{" "}
        <a href="https://www.signtoship.com">https://www.signtoship.com</a>.
      </p>
      <div style={{ margin: "8px 0 28px" }}>
        <ButtonLink href="/sign-up?source=moxie-vs-signtoship">Start free</ButtonLink>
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
