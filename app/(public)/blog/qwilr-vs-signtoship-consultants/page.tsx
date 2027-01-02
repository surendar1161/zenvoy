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

const READ_ON = "January 2, 2027";

const SOURCES = [
  { name: "Qwilr: Pricing", href: "https://qwilr.com/pricing/" },
  { name: "Qwilr: Three plans, Starter, Growth and Scale (announcement)", href: "https://qwilr.com/blog/new-qwilr-now-comes-in-three-plans/" },
  { name: "Qwilr Help: Managing your subscription", href: "https://help.qwilr.com/article/134-billing-faqs" },
  { name: "Qwilr: How credits work", href: "https://qwilr.com/blog/how-credits-work-in-qwilr/" },
  { name: "Qwilr Help: Smart Proposal Engine", href: "https://help.qwilr.com/article/857-smart-proposal-engine-personalised-proposals-in-minutes" },
  { name: "Qwilr Help: Analytics", href: "https://help.qwilr.com/article/156-analytics-insights" },
  { name: "Qwilr Help: Accept Blocks (e-signature)", href: "https://help.qwilr.com/article/175-getting-documents-accepted" },
  { name: "Qwilr Help: QwilrPay", href: "https://help.qwilr.com/article/843-qwilrpay-101" },
  { name: "Qwilr Help: QwilrPay partial payments", href: "https://help.qwilr.com/article/853-qwilrpay-partial-payments" },
  { name: "Qwilr: Contracts", href: "https://qwilr.com/welcome/contracts/" },
  { name: "Qwilr: Consulting agreement template", href: "https://qwilr.com/templates/consulting-agreement-template/" },
  { name: "Qwilr Help: ROI calculator", href: "https://help.qwilr.com/article/701-adding-an-roi-calculator" },
  { name: "Qwilr Help: Embed Blocks", href: "https://help.qwilr.com/article/173-embedding-content" },
  { name: "Qwilr Help: 14-day trial", href: "https://help.qwilr.com/article/67-14-day-trial" },
  { name: "Qwilr Help: Canceling your account", href: "https://help.qwilr.com/article/135-cancelling-your-account" },
  { name: "G2: Qwilr reviews (user opinion only)", href: "https://www.g2.com/products/qwilr/reviews" },
  { name: "Capterra: Qwilr reviews (user opinion only)", href: "https://www.capterra.com/p/143254/Qwilr/reviews/" },
];

const FEATURES = [
  { name: "Free plan", values: { SignToShip: "Yes: 5 proposals and 2 contracts a month", Qwilr: "None found; 14-day trial" } },
  { name: "One person, billed monthly", values: { SignToShip: "$12 a month (Pro)", Qwilr: "$49 a month (Starter)" } },
  { name: "One person, billed yearly", values: { SignToShip: "$108 a year (Pro)", Qwilr: "$420 a year (Starter, $35 a month)" } },
  { name: "AI draft from your client's brief", values: { SignToShip: "Every plan", Qwilr: "Smart Proposal Engine, Scale plan only" } },
  { name: "ROI calculator the client can use", values: { SignToShip: false, Qwilr: true } },
  { name: "Video and other embeds on the page", values: { SignToShip: "Not offered", Qwilr: "Loom, YouTube, Calendly, Typeform and more" } },
  { name: "Time spent on each section", values: { SignToShip: "Not claimed", Qwilr: true } },
  { name: "E-signatures", values: { SignToShip: "Listed from Pro", Qwilr: "Accept Block, one or more signers" } },
  { name: "Ready-made contract types", values: { SignToShip: "15, including NDA and retainer", Qwilr: "Templates, including consulting and retainer agreements" } },
  { name: "Payment with the proposal", values: { SignToShip: "You paste in your own Stripe link", Qwilr: "QwilrPay, through Stripe" } },
  { name: "Invoices and time tracking", values: { SignToShip: true, Qwilr: "QuickBooks and FreshBooks links; time tracking not found" } },
  { name: "HubSpot, Pipedrive and Zoho", values: { SignToShip: false, Qwilr: "Starter and up" } },
];

export default function QwilrVsSignToShipPage() {
  return (
    <BlogArticle
      tag="Comparison"
      title="Qwilr vs SignToShip for Independent Consultants"
      subtitle="Qwilr changed its plans in 2026, and many pricing guides still show the old ones. Here is what one consultant pays now, and which tool fits the way you sell."
      date="January 2, 2027"
      dateIso="2027-01-02"
      readTime="8 min read"
      path="/blog/qwilr-vs-signtoship-consultants"
      faqs={[
        {
          q: "How much does Qwilr cost now?",
          a: "Qwilr lists Starter at $35 per user a month billed annually, or $49 billed monthly. Growth is $55 and Scale is $75 per user a month, both on annual billing only, with minimums of 5 and 10 users. We checked through search results on January 2, 2027.",
        },
        {
          q: "Does Qwilr have a free plan?",
          a: "We found no permanent free plan. Qwilr offers a 14-day trial. SignToShip has a free plan with 5 proposals and 2 contracts a month.",
        },
        {
          q: "What happened to Qwilr's Business plan?",
          a: "Qwilr replaced Business and Enterprise with Starter, Growth and Scale. Its help center says Business customers move to Starter at their next billing date on or after September 15, 2026, unless they choose Growth or Scale.",
        },
        {
          q: "Can Qwilr write a proposal with AI?",
          a: "Its Smart Proposal Engine fills a template from notes or call transcripts, and Qwilr says it needs the Scale plan, which starts at 10 users. SignToShip drafts a proposal from a pasted brief on every plan, including Free.",
        },
        {
          q: "What is a cheaper Qwilr alternative for one consultant?",
          a: "SignToShip Pro is $12 a month, or $108 a year, and adds contracts, invoices and time tracking. It does not have Qwilr's interactive pages, ROI calculator or CRM connections, so it is only a good swap if you don't need those.",
        },
      ]}
    >
      <p style={p}>
        The discovery call went well. The client asked for &ldquo;something in writing&rdquo; by Thursday. Now you are
        looking at four pages of rough notes, last year&apos;s proposal in a Word file, and a free evening you would
        rather keep.
      </p>
      <p style={p}>
        Qwilr and SignToShip both help here, but they fix different halves of the problem. Qwilr makes the proposal a
        better thing to read: an interactive web page. SignToShip makes it faster to write, then carries on into the
        contract and the invoice. We make SignToShip, so keep that in mind. We have tried to be plain about where Qwilr
        is stronger.
      </p>

      <h2 style={h2}>The short answer</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>Choose Qwilr</strong> if the presentation helps you win the work, you reuse a polished template, and you
          want to see which sections a buyer spent time on.
        </li>
        <li style={li}>
          <strong>Choose SignToShip</strong> if writing each proposal is the slow part, you work alone, and you want the
          contract and invoices in the same place.
        </li>
      </ul>

      <h2 style={h2}>What changed in Qwilr&apos;s pricing</h2>
      <p style={p}>
        Qwilr used to sell two plans, Business and Enterprise. It now sells three: Starter, Growth and Scale. If a guide
        quotes $59 a month for Enterprise, it is describing the old setup.
      </p>
      <ul style={ul}>
        <li style={li}>
          <strong>Starter:</strong> $35 per user a month billed annually, or $49 billed monthly. You can buy a single seat.
        </li>
        <li style={li}>
          <strong>Growth:</strong> $55 per user a month, annual billing only, with at least 5 users. That makes the lowest
          bill $3,300 a year.
        </li>
        <li style={li}>
          <strong>Scale:</strong> $75 per user a month, annual billing only, with at least 10 users. Qwilr gives the minimum
          as $9,000 a year.
        </li>
      </ul>
      <p style={p}>
        If you were on the old Business plan, check your account. Qwilr&apos;s help center says those subscriptions move to
        Starter at the next billing date on or after September 15, 2026, unless you pick another plan. It also says CRM
        automations now belong to Growth and Scale.
      </p>
      <p style={p}>
        For a consultant working alone, this is the key point: Starter is your realistic choice. Anything Qwilr keeps for
        Growth or Scale means paying for seats you will not fill.
      </p>

      <h2 style={h2}>Qwilr vs SignToShip at a glance</h2>
      <div style={{ margin: "0 0 16px" }}>
        <ComparisonTable
          competitors={[{ name: "SignToShip", highlight: true }, { name: "Qwilr" }]}
          features={FEATURES}
        />
      </div>
      <p style={{ ...p, fontSize: 14 }}>
        Prices are in USD, checked through search results on {READ_ON}. &ldquo;Not found&rdquo; means we saw no mention of
        it in Qwilr&apos;s pages, not proof that it is missing. Yearly totals are the monthly rate times twelve.
      </p>

      <h2 style={h2}>What one consultant pays in a year</h2>
      <p style={p}>
        On yearly billing, Qwilr Starter comes to $420 and SignToShip Pro is $108. Paying month by month, it is $588
        against $144. If you send five proposals a month or fewer, SignToShip&apos;s free plan may cover you, though
        e-signatures are listed from Pro. The full list is on our <Link href="/pricing">pricing page</Link>.
      </p>
      <p style={p}>
        Is the gap worth it? It can be. If a better page wins you one extra engagement a year, $420 is small. If your
        clients come from referrals and mostly check scope, dates and price, you may be paying for polish they skim past.
      </p>

      <h2 style={h2}>Getting from call notes to a draft</h2>
      <h3 style={h3}>How Qwilr does it</h3>
      <p style={p}>
        On Starter, you build from a template. You set up your page once, with your approach, your background and your
        pricing, then copy it and change the details for each client. This works well when you sell the same thing often,
        such as a fixed-price audit.
      </p>
      <p style={p}>
        Qwilr does have a feature that reads notes and call transcripts and fills in the page, called the Smart Proposal
        Engine. Qwilr says it requires the Scale plan. With a 10-user minimum, that puts it out of reach for most people
        working alone.
      </p>
      <h3 style={h3}>How SignToShip does it</h3>
      <p style={p}>
        You paste the client&apos;s brief or job post, or answer five questions. The{" "}
        <Link href="/ai-proposal-generator">AI proposal generator</Link> writes a first draft that you edit. If one section
        is off, Pro lets you regenerate just that part and pick from three versions. There are also consulting templates, such
        as a business strategy engagement with workshops and a 90-day plan.
      </p>
      <p style={p}>
        Treat the draft as a draft. The AI was not on your call. Check the scope, the number of workshops and the
        client&apos;s own words for the problem before you send it. Our guide to{" "}
        <Link href="/blog/how-to-write-a-freelance-proposal">writing a freelance proposal</Link> covers what to look for.
      </p>

      <h2 style={h2}>What your client sees</h2>
      <p style={p}>
        This is Qwilr&apos;s best argument. A Qwilr page can hold a Loom video where you explain your approach, a Calendly
        calendar, sections that fold open, and an ROI calculator where the client enters their own figures. Say you are
        proposing a project to cut support costs. Letting the finance director type in their ticket volume is more
        convincing than a paragraph about savings.
      </p>
      <p style={p}>
        SignToShip sends a branded web page with your logo, colors and font. On Pro, you can offer Good, Better and
        Best packages. It has no ROI calculator and no video blocks. Also, ask the client to confirm in writing which
        package they want. Their choice on the page is not saved with the signature today.
      </p>
      <p style={p}>
        Qwilr also shows you how long a viewer stayed and which sections held their attention. If a buyer spent most of
        their time on pricing, you know what to talk about on the next call.
      </p>

      <h2 style={h2}>From yes to signed and paid</h2>
      <p style={p}>
        <strong>Signing.</strong> In Qwilr, you add an Accept Block to the page and can ask for more than one signature,
        which helps when both a sponsor and a procurement lead must approve. In SignToShip, the client signs by typing or
        drawing, with no account needed, and the time and IP address are recorded. See{" "}
        <Link href="/features/e-signatures">how signing works</Link>. SignToShip can also draft a separate contract from 15
        types, including an NDA, an independent contractor agreement and a retainer agreement. Ask a lawyer to check
        anything high in value.
      </p>
      <p style={p}>
        <strong>Deposits.</strong> Qwilr is smoother here. QwilrPay can take a flat or percentage deposit when the client
        accepts, using your Stripe account. Starter adds a 0.09% fee on top of Stripe&apos;s own charges, which is $9 on a
        $10,000 payment. You then collect the balance in Stripe. In SignToShip, you create a payment link in Stripe and
        paste it into the proposal.
      </p>
      <p style={p}>
        <strong>After the deposit.</strong> SignToShip goes further here. You can track time, create{" "}
        <Link href="/features/invoicing">invoices</Link>, including recurring ones for a monthly retainer, and, on Pro, share a
        client portal. Recurring invoices are created on a schedule, but the client still pays each one. Qwilr
        can pass invoices to QuickBooks or FreshBooks, so it suits you if you already use one of those. We found no time
        tracking or invoicing of its own.
      </p>

      <h2 style={h2}>Where Qwilr is the better choice</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>You sell to several decision makers.</strong> A page that explains itself helps when your contact forwards
          it to people who were not on the call.
        </li>
        <li style={li}>
          <strong>Your case rests on numbers.</strong> The ROI calculator lets clients test the value themselves.
        </li>
        <li style={li}>
          <strong>You want to see what buyers read.</strong> Section-level viewing time is built in.
        </li>
        <li style={li}>
          <strong>You live in a CRM.</strong> Starter includes HubSpot, Pipedrive and Zoho connections. SignToShip has none of them.
        </li>
        <li style={li}>
          <strong>You are building a sales team.</strong> Growth and Scale are made for that. SignToShip is a better fit for
          one person.
        </li>
      </ul>
      <p style={p}>
        Reviewers on G2 and Capterra often praise how polished the pages look and how helpful support is. Some say the
        price is hard to justify for a small team, and some want more control over the design. That is user opinion, not a
        test we ran.
      </p>

      <h2 style={h2}>Where SignToShip is the better choice</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>Every engagement is different.</strong> You need a new scope each time, not a template with the name changed.
        </li>
        <li style={li}>
          <strong>You want AI drafting without buying 10 seats.</strong> It is on every plan, including Free.
        </li>
        <li style={li}>
          <strong>You want fewer tools.</strong> Proposal, contract, time and invoices sit together.
        </li>
        <li style={li}>
          <strong>You send proposals now and then.</strong> In a quiet month, the free plan costs nothing.
        </li>
      </ul>

      <h2 style={h2}>Before you switch either way</h2>
      <ol style={ul}>
        <li style={li}>
          <strong>Test with a real brief.</strong> Use your last set of call notes in both tools. Time how long it takes to
          reach something you would send.
        </li>
        <li style={li}>
          <strong>Open both results on your phone.</strong> Your client may well do the same.
        </li>
        <li style={li}>
          <strong>Save your signed documents first.</strong> Qwilr&apos;s help center says public page links stop working once
          a canceled account closes. Download copies before you leave.
        </li>
        <li style={li}>
          <strong>Check the billing term.</strong> Qwilr says that if you cancel an annual plan early, you still pay the rest of it.
          If you are unsure, start with a month at $49.
        </li>
      </ol>

      <h2 style={h2}>Try it with your next brief</h2>
      <p style={p}>
        Turn your next client brief into a proposal, contract, signature request and payment link. Start free at{" "}
        <a href="https://www.signtoship.com">https://www.signtoship.com</a>.
      </p>
      <div style={{ margin: "8px 0 28px" }}>
        <ButtonLink href="/sign-up?source=qwilr-vs-signtoship">Start free</ButtonLink>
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
