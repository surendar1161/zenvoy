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

const READ_ON = "December 25, 2026";

const SOURCES = [
  { name: "Dubsado: Pricing", href: "https://www.dubsado.com/pricing" },
  { name: "Dubsado: Official AI information (plans and monthly prices)", href: "https://www.dubsado.com/llm-info" },
  { name: "Dubsado: Feature overview", href: "https://www.dubsado.com/feature-overview" },
  { name: "Dubsado Help: Choose the right Dubsado plan", href: "https://help.dubsado.com/en/articles/15920232-choose-the-right-dubsado-plan-for-your-business" },
  { name: "Dubsado Help: Start your free trial", href: "https://help.dubsado.com/en/articles/13473237-start-your-free-trial" },
  { name: "Dubsado Help: Build a proposal", href: "https://help.dubsado.com/en/articles/14426389-build-a-proposal" },
  { name: "Dubsado Help: Connect a contract and invoice to a proposal", href: "https://help.dubsado.com/en/articles/14426383-connect-a-contract-and-invoice-to-a-proposal" },
  { name: "Dubsado Help: Intro to scheduling", href: "https://help.dubsado.com/en/articles/15546565-intro-to-scheduling-in-dubsado" },
  { name: "Dubsado Help: Connect a payment processor", href: "https://help.dubsado.com/invoicing-and-getting-paid/payment-processors/credit-card-and-ach-transaction-fees" },
  { name: "G2: Dubsado reviews (user opinion only)", href: "https://www.g2.com/products/dubsado/reviews" },
  { name: "Capterra: Dubsado reviews (user opinion only)", href: "https://www.capterra.com/p/206389/Dubsado/reviews/" },
];

const FEATURES = [
  { name: "Free plan", values: { SignToShip: "Yes: 5 proposals and 2 contracts a month", Dubsado: "No, a 21-day trial" } },
  { name: "Lowest paid plan, monthly", values: { SignToShip: "$12 (Pro)", Dubsado: "$35 (Starter)" } },
  { name: "Lowest paid plan, billed yearly", values: { SignToShip: "$108 a year", Dubsado: "$335 a year" } },
  { name: "Starting a proposal", values: { SignToShip: "Paste a job post or answer five questions", Dubsado: "Describe it, upload a PDF or use a form template" } },
  { name: "Contracts and e-signatures", values: { SignToShip: "15 contract types; e-signatures listed from Pro", Dubsado: "Yes, on both plans" } },
  { name: "Client payments", values: { SignToShip: "Stripe", Dubsado: "Dubsado Payments, Square or PayPal" } },
  { name: "Recurring invoices", values: { SignToShip: true, Dubsado: true } },
  { name: "Client portal", values: { SignToShip: true, Dubsado: true } },
  { name: "Clients book their own calls", values: { SignToShip: false, Dubsado: "Premier" } },
  { name: "Automations", values: { SignToShip: "Ready-made rules, such as an overdue invoice alert", Dubsado: "Visual Flows builder (Premier)" } },
  { name: "Zapier", values: { SignToShip: false, Dubsado: "Premier" } },
];

export default function DubsadoVsSignToShipPage() {
  return (
    <BlogArticle
      tag="Comparison"
      title="Dubsado vs SignToShip for Solo Designers"
      subtitle="One is a client system you build once and automate. The other gets a proposal out today. Here is how to choose when the studio is just you."
      date="December 25, 2026"
      dateIso="2026-12-25"
      readTime="7 min read"
      path="/blog/dubsado-vs-signtoship-solo-designers"
      faqs={[
        {
          q: "Is there a free version of Dubsado?",
          a: "Dubsado offers a 21-day free trial with Premier features and no card required, but we found no ongoing free plan. SignToShip has a free plan with 5 proposals and 2 contracts a month.",
        },
        {
          q: "How much does Dubsado cost in 2026?",
          a: "Dubsado lists Starter at $35 a month or $335 a year, and Premier at $55 a month or $525 a year. We checked through search results on December 25, 2026. Some review sites still show older, lower prices, so use Dubsado's own pricing page.",
        },
        {
          q: "Does Dubsado Starter include scheduling and workflows?",
          a: "No. Dubsado's help center lists the scheduler, automated Flows, public proposals and Zapier as Premier features.",
        },
        {
          q: "What is a simpler Dubsado alternative for a solo designer?",
          a: "If you mainly need proposals, contracts, signatures and invoices, SignToShip is a smaller tool with less to set up. If you need clients to book their own calls or want multi-step automated workflows, stay with Dubsado.",
        },
      ]}
    >
      <p style={p}>
        A client emails on Tuesday: new logo, new website, can you send something over? You have the skills and the
        time. What you don&apos;t have is a proposal, a contract, or a quick way to ask for the deposit. By Friday the
        client has gone quiet.
      </p>
      <p style={p}>
        Dubsado and SignToShip both promise to fix that, in different ways. Dubsado is a full client management system
        that you shape around your process. SignToShip starts from the client&apos;s brief and gets you to a signed,
        paid project with fewer moving parts. We make SignToShip, so read this with that in mind. We have tried to be
        plain about where Dubsado is stronger.
      </p>

      <h2 style={h2}>The short answer</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>Choose SignToShip</strong> if every project is a bit different, writing the proposal is what slows you
          down, and you want to start free.
        </li>
        <li style={li}>
          <strong>Choose Dubsado</strong> if you sell repeatable packages, want clients to book their own calls, and will
          spend time building workflows that then run for you.
        </li>
      </ul>

      <h2 style={h2}>Dubsado vs SignToShip at a glance</h2>
      <div style={{ margin: "0 0 16px" }}>
        <ComparisonTable
          competitors={[{ name: "SignToShip", highlight: true }, { name: "Dubsado" }]}
          features={FEATURES}
        />
      </div>
      <p style={{ ...p, fontSize: 14 }}>
        Prices are in USD, checked through search results on {READ_ON}. &ldquo;Premier&rdquo; means the feature is on Dubsado&apos;s higher plan
        only. Every Dubsado entry comes from the Dubsado pages listed under Sources.
      </p>

      <h2 style={h2}>Pricing: what a studio of one pays</h2>
      <p style={p}>
        Dubsado has two plans. Starter is $35 a month or $335 a year. Premier is $55 a month or $525 a year. The trial
        lasts 21 days, includes Premier features, and does not ask for a card.
      </p>
      <p style={p}>
        The plan you need depends on one question: do you want automation? Starter covers unlimited projects and clients,
        contracts, invoicing, payment plans, forms and client portals. The scheduler, automated Flows, public proposals
        and Zapier are all on Premier. If those are the reason you are looking at Dubsado, compare against $525 a year,
        not $335.
      </p>
      <p style={p}>
        SignToShip has a free plan with 5 proposals and 2 contracts a month. Pro is $12 a month, or $108 billed yearly,
        with unlimited proposals and contracts, e-signatures and proposal open tracking. Business is $29 a month, or $264
        billed yearly, for up to 5 team members. The full list is on the <Link href="/pricing">pricing page</Link>.
      </p>
      <p style={p}>
        On yearly billing, that is $108 for SignToShip Pro against $335 for Dubsado Starter. The gap is real, but Dubsado
        does more. A lower price only helps if you don&apos;t need the extra parts.
      </p>
      <p style={p}>
        One point in Dubsado&apos;s favor: both of its plans include up to three additional users at no extra cost. If you
        bring in a virtual assistant and a junior designer, you can add them on Starter. SignToShip Pro is for one person,
        so you would move to Business.
      </p>

      <h2 style={h2}>Writing the proposal</h2>
      <h3 style={h3}>How Dubsado does it</h3>
      <p style={p}>
        Dubsado treats a proposal as a form. You build it from a template, or describe what you want or upload a PDF and
        let its form creation tool build it. You add your packages, and the client picks one.
      </p>
      <p style={p}>
        This suits designers with set offers. Say you sell three brand packages: logo only, logo plus guidelines, and the
        full identity. Build that form once, then send it again and again.
      </p>
      <h3 style={h3}>How SignToShip does it</h3>
      <p style={p}>
        SignToShip starts from the brief. You paste a job post or answer five questions, and the{" "}
        <Link href="/ai-proposal-generator">AI proposal generator</Link> drafts the scope, deliverables, pricing tiers,
        timeline and terms. You then edit any section, or regenerate it and pick from three alternatives. Nothing goes to
        the client until you send it.
      </p>
      <p style={p}>
        This suits custom work. A bakery that needs a logo, a menu and window signs does not fit a standard package. You
        can also start from templates for brand identity, UI/UX design, and print and collateral.
      </p>
      <p style={p}>
        Check any AI draft before you send it, in either tool. Look hardest at the number of concepts, the revision
        rounds and the file formats. Those are the lines clients come back to later.
      </p>

      <h2 style={h2}>From yes to deposit</h2>
      <p style={p}>
        Dubsado handles this step well. You can attach one contract to a proposal. The client chooses a package, signs the
        contract, and then reaches an invoice built from what they chose. You can add a payment plan too.
      </p>
      <p style={p}>
        In SignToShip, the proposal, contract, signature and invoice sit on one client record. The client opens a link and
        signs by typing or drawing, with no account to create. The time and IP address are recorded with{" "}
        <Link href="/features/e-signatures">each signature</Link>. A Stripe deposit link can go out with the proposal, and
        Pro adds milestone payment schedules, so you can bill a website at deposit, design approval and launch.
      </p>
      <p style={p}>
        Payment choice is a clear difference. Dubsado connects to its own Stripe-powered Dubsado Payments, Square and
        PayPal. SignToShip supports Stripe only today. If your clients insist on PayPal, that may settle it.
      </p>

      <h2 style={h2}>Setup: the cost that isn&apos;t on the pricing page</h2>
      <p style={p}>
        Dubsado is flexible, and flexible tools need decisions. You set up your forms, packages, emails and, on Premier,
        your Flows. Some reviewers on G2 and Capterra mention a steep learning curve and a slow first setup, and some say
        the time paid off afterwards. That is user opinion, not a measured result.
      </p>
      <p style={p}>
        Dubsado does offer help, including setup guides, walk-through videos and live workshops.
      </p>
      <p style={p}>
        SignToShip asks for less up front. Add your logo, colors and font, paste a brief, and edit the draft. The trade-off
        is that you get less to customize. Its automations are simple rules, such as an alert when an invoice goes
        overdue. They are not a replacement for a full Dubsado Flow.
      </p>

      <h2 style={h2}>Where Dubsado is the better choice</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>Clients book their own calls.</strong> Dubsado&apos;s scheduler shows your real availability and lets
          clients pick a time (Premier). In SignToShip you add bookings yourself; there is no self-booking page.
        </li>
        <li style={li}>
          <strong>You want deep automation.</strong> Flows can react to a form being submitted, a contract being signed, a
          payment arriving or a call being booked.
        </li>
        <li style={li}>
          <strong>You rely on questionnaires.</strong> Brand questionnaires and lead capture forms are a core part of
          Dubsado. Starter allows one active lead capture form; Premier removes the limit.
        </li>
        <li style={li}>
          <strong>You run more than one brand.</strong> Dubsado lets you manage extra brands under one account. Check
          its pricing page for what that costs.
        </li>
        <li style={li}>
          <strong>You need Zapier, QuickBooks or Xero.</strong> Dubsado Premier connects to them. SignToShip does not
          offer those connections.
        </li>
      </ul>

      <h2 style={h2}>Where SignToShip is the better choice</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>Most of your projects are custom.</strong> You need a new scope each time, not a package picker.
        </li>
        <li style={li}>
          <strong>You send a few proposals a month.</strong> The free plan may be enough while you find your feet.
        </li>
        <li style={li}>
          <strong>You want to know when to follow up.</strong> Pro tells you when a client opens your proposal. Our guide
          to <Link href="/blog/how-to-follow-up-on-a-proposal">following up on a proposal</Link> covers what to say next.
        </li>
        <li style={li}>
          <strong>You don&apos;t want a setup project.</strong> You need the paperwork done, not a system to maintain.
        </li>
      </ul>

      <h2 style={h2}>How to decide in one afternoon</h2>
      <p style={p}>
        Take the last real brief you received and run it through both tools. Dubsado&apos;s trial and SignToShip&apos;s
        free plan both let you do this without a card. For each one, ask:
      </p>
      <ol style={ul}>
        <li style={li}>How long did it take to get to a proposal I would put my name on?</li>
        <li style={li}>Did the client view look right on my phone?</li>
        <li style={li}>Could a client say yes and pay the deposit without emailing me a question?</li>
        <li style={li}>Which features did I use, and which did I only admire?</li>
      </ol>
      <p style={p}>
        The last question matters most. If you spent the afternoon planning workflows and enjoyed it, Dubsado is probably
        your tool. If you just wanted the proposal gone, it probably isn&apos;t.
      </p>

      <h2 style={h2}>Try it with your next brief</h2>
      <p style={p}>
        Turn your next client brief into a proposal, contract, signature request and payment link. Start free at{" "}
        <a href="https://www.signtoship.com">https://www.signtoship.com</a>.
      </p>
      <div style={{ margin: "8px 0 28px" }}>
        <ButtonLink href="/sign-up?source=dubsado-vs-signtoship">Start free</ButtonLink>
      </div>

      <h2 style={h2}>Sources</h2>
      <p style={p}>
        We did not open these pages directly. The facts come from search result summaries of them, checked on{" "}
        {READ_ON}. Prices and plans change, so check the live page before you buy. SignToShip details come from our own product and pricing page.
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
