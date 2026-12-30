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

const READ_ON = "December 30, 2026";

const SOURCES = [
  { name: "Zoom: Zoom acquires Bonsai to empower small businesses", href: "https://www.zoom.com/en/blog/zoom-acquires-bonsai/" },
  { name: "Bonsai: Zoom to acquire Bonsai", href: "https://www.hellobonsai.com/blog/zoom-acquires-bonsai" },
  { name: "Zoom: Client management software for business owners (bundle price)", href: "https://www.zoom.com/en/products/workplace/business-owners/" },
  { name: "Zoom: Zoom and Claude for small business (bundle terms)", href: "https://www.zoom.com/en/products/collaboration-tools/claude/" },
  { name: "Zoom: Bonsai by Zoom MCP connector", href: "https://news.zoom.com/bonsai-by-zoom-mcp-connector/" },
  { name: "Bonsai: Pricing", href: "https://www.hellobonsai.com/pricing" },
  { name: "Bonsai: Architecture invoicing software, 2026 prices compared (plans, fees, e-signing)", href: "https://www.hellobonsai.com/blog/architecture-invoicing-software" },
  { name: "Bonsai Help: Signing in to Bonsai with your Zoom account", href: "https://help.hellobonsai.com/en/articles/14112041-signing-in-to-bonsai-with-your-zoom-account" },
  { name: "Bonsai Help: Managing a subscription purchased through Zoom", href: "https://help.hellobonsai.com/en/articles/15184170-managing-your-bonsai-subscription-that-was-purchased-through-zoom" },
  { name: "Bonsai Help: How to export your account data", href: "https://help.hellobonsai.com/en/articles/1295803-how-to-export-your-account-data-from-bonsai" },
  { name: "Bonsai Help: What you can do on the free Limited plan", href: "https://help.hellobonsai.com/en/articles/2683127-what-you-can-do-on-a-free-limited-subscription-plan" },
  { name: "Bonsai Help: Pausing or cancelling your subscription", href: "https://help.hellobonsai.com/en/articles/1867485-pausing-or-cancelling-your-bonsai-subscription" },
  { name: "Bonsai Help: How to stop a recurring invoice series", href: "https://help.hellobonsai.com/en/articles/1866372-how-to-stop-a-recurring-invoice-series" },
];

const FEATURES = [
  { name: "Free plan for new work", values: { SignToShip: "Yes: 5 proposals and 2 contracts a month", Bonsai: "No, a 7-day trial" } },
  { name: "Lowest paid plan with proposals and contracts", values: { SignToShip: "Pro: $12 a month, or $108 a year", Bonsai: "Essentials: $25 per user a month, or $19 billed yearly" } },
  { name: "E-signing without a client account", values: { SignToShip: "Yes; e-signatures listed from Pro", Bonsai: "Yes" } },
  { name: "Client payments", values: { SignToShip: "Stripe", Bonsai: "Bonsai Payments (cards and ACH)" } },
  { name: "Time tracking", values: { SignToShip: true, Bonsai: true } },
  { name: "Client portal", values: { SignToShip: true, Bonsai: "Essentials and up" } },
  { name: "Clients book their own calls", values: { SignToShip: "Through your own Calendly or Cal.com link", Bonsai: "Built in, Essentials and up" } },
  { name: "Zoom meeting sync", values: { SignToShip: false, Bonsai: true } },
  { name: "Connector for AI assistants", values: { SignToShip: false, Bonsai: "Yes, on paid subscriptions" } },
];

export default function BonsaiZoomAcquisitionPage() {
  return (
    <BlogArticle
      tag="News"
      title="Zoom Bought Bonsai: What It Means for Freelancers"
      subtitle="What has changed, what hasn't, and how to protect your client records whether you stay or go."
      date="December 30, 2026"
      dateIso="2026-12-30"
      readTime="7 min read"
      path="/blog/bonsai-zoom-acquisition-freelancers"
      faqs={[
        {
          q: "Did Zoom buy Bonsai?",
          a: "Yes. Zoom announced the deal in November 2025, and Zoom's own blog says it closed in December 2025.",
        },
        {
          q: "Is Bonsai shutting down?",
          a: "We found no announcement of a shutdown. Zoom says Bonsai will remain a standalone platform with its own brand, and that its capabilities will be incorporated into Zoom over time. We found no public timeline for that.",
        },
        {
          q: "How much does Bonsai cost in 2026?",
          a: "Bonsai lists Basic at $15, Essentials at $25, Premium at $39 and Elite at $59 per user a month, or $9, $19, $29 and $49 billed yearly. We checked through search results on December 30, 2026, so confirm on Bonsai's pricing page.",
        },
        {
          q: "Can I export my data from Bonsai?",
          a: "Yes. Bonsai's help center lists CSV exports for invoices, projects, tasks, expenses, companies, company addresses and time tracked. Proposals and contracts are not on that list, so save copies of those separately.",
        },
        {
          q: "What is a good Bonsai alternative for freelancers?",
          a: "It depends on what you use. If you mainly send proposals, contracts and invoices, SignToShip covers those and has a free plan. If you rely on built-in scheduling or Zoom meeting sync, Bonsai is the better fit.",
        },
      ]}
    >
      <p style={p}>
        Your contracts, invoices and client list live in Bonsai. Then you notice that Bonsai belongs to Zoom. Nothing
        looks broken, but you have a fair question: should you stay, or move before something changes?
      </p>
      <p style={p}>
        For most people the answer is not urgent. But there are a few things worth doing this week either way. We make
        SignToShip, which competes with Bonsai, so read this with that in mind. We have kept to what Zoom and Bonsai say
        themselves, and we point out where Bonsai is the better tool.
      </p>

      <h2 style={h2}>The short answer</h2>
      <ul style={ul}>
        <li style={li}><strong>Bonsai is still running</strong> as its own product, under its own name.</li>
        <li style={li}><strong>The long-term plan is to bring its features into Zoom.</strong> We found no public date.</li>
        <li style={li}><strong>Stay</strong> if Bonsai fits your work and you already use Zoom.</li>
        <li style={li}>
          <strong>Look around</strong> if you pay for parts you don&apos;t use, or don&apos;t want your client records
          tied to a larger platform.
        </li>
        <li style={li}><strong>Export your data now</strong> in both cases. It is a good habit with any tool.</li>
      </ul>

      <h2 style={h2}>What happened, and when</h2>
      <p style={p}>
        Zoom announced in November 2025 that it would buy Bonsai. Zoom&apos;s blog says the deal closed in December 2025.
      </p>
      <p style={p}>
        Both companies say the same thing about the future. Bonsai will &ldquo;remain a standalone platform&rdquo; and
        keep its brand. Over time, its capabilities will be incorporated into Zoom. That second part matters, but it is a
        direction, not a schedule. Anyone who gives you a date for Bonsai disappearing is guessing.
      </p>

      <h2 style={h2}>What has changed so far</h2>
      <h3 style={h3}>You can buy Bonsai through Zoom</h3>
      <p style={p}>
        Zoom sells a bundle of Zoom Workplace Pro and Bonsai. It lists $34.50 per user a month billed yearly, or $45
        billed monthly. Zoom says the offer is for new customers, and for Workplace Basic users without an active Bonsai
        subscription. So if you already pay for Bonsai, don&apos;t assume you can switch to it.
      </p>
      <p style={p}>
        The Zoom pages we checked did not name the Bonsai plan inside the bundle. Ask before you compare prices.
      </p>
      <h3 style={h3}>Where you buy decides who can help you</h3>
      <p style={p}>
        This one is easy to miss. If you buy Bonsai through Zoom, you manage the subscription in your Zoom account.
        Bonsai&apos;s help center says its support team cannot cancel, refund or change billing for those subscriptions.
      </p>
      <h3 style={h3}>You can sign in with Zoom</h3>
      <p style={p}>
        This is a login option only. Bonsai says it does not merge your two accounts, and that meeting sync is the only
        Zoom feature supported in Bonsai right now.
      </p>
      <h3 style={h3}>Bonsai now connects to AI assistants</h3>
      <p style={p}>
        Zoom has released a Bonsai connector that lets an assistant such as Claude create tasks, update deals and start
        projects in your account. It is open to customers with an active Bonsai subscription. The assistant is a separate
        account.
      </p>

      <h2 style={h2}>What Bonsai costs today</h2>
      <p style={p}>
        Bonsai has four plans, all priced per user. Billed monthly, they are Basic at $15, Essentials at $25, Premium at
        $39 and Elite at $59. Billed yearly, they work out at $9, $19, $29 and $49 a month.
      </p>
      <p style={p}>
        Watch the lowest price. Basic covers the CRM, tasks and time tracking. Sending proposals, contracts and invoices
        starts on Essentials. For one freelancer that is $228 for a year paid up front, or $300 paid monthly. Two people
        pay double.
      </p>

      <h2 style={h2}>Four things to do this week, even if you stay</h2>
      <ol style={ul}>
        <li style={li}>
          <strong>Export your data.</strong> In Bonsai, open Company Settings, then Data. You get one CSV file per type:
          invoices, projects, tasks, expenses, companies, company addresses and time tracked.
        </li>
        <li style={li}>
          <strong>Save your signed contracts and proposals.</strong> They are not on Bonsai&apos;s list of CSV exports.
          Keep a copy of each signed document in your own storage.
        </li>
        <li style={li}>
          <strong>Download forms and responses.</strong> Bonsai recommends doing this before you cancel, because you lose
          access to them on its free Limited plan.
        </li>
        <li style={li}>
          <strong>Check where you are billed.</strong> Find out if you pay Bonsai or Zoom, and note the renewal date.
        </li>
      </ol>

      <h2 style={h2}>Bonsai and SignToShip compared</h2>
      <p style={p}>
        If you are looking around, here is how our own tool lines up. SignToShip is smaller. It starts from a client brief
        and takes you to a proposal, contract, signature and invoice.
      </p>
      <div style={{ margin: "0 0 16px" }}>
        <ComparisonTable
          competitors={[{ name: "SignToShip", highlight: true }, { name: "Bonsai" }]}
          features={FEATURES}
        />
      </div>
      <p style={{ ...p, fontSize: 14 }}>
        Prices are in USD, checked through search results on {READ_ON}. Bonsai entries come from the Bonsai and Zoom pages
        listed under Sources.
      </p>
      <p style={p}>
        The main difference is where you begin. In SignToShip you paste a job post or answer five questions, and the{" "}
        <Link href="/ai-proposal-generator">AI proposal generator</Link> writes a first draft for you to edit. Say a
        restaurant emails you about a new menu and website. You paste that email, fix the scope and price, and send a link.
      </p>
      <p style={p}>
        The Free plan includes 5 proposals and 2 contracts a month. Pro is for one person. Business is $29 a month, or
        $264 a year, for up to 5 team members. See the <Link href="/pricing">pricing page</Link> for the full list.
      </p>

      <h2 style={h2}>Where Bonsai is the better choice</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>You want scheduling built in.</strong> Bonsai includes it from Essentials. SignToShip can show your
          Calendly or Cal.com link to clients, but you need that second tool.
        </li>
        <li style={li}>
          <strong>Your work runs on Zoom calls.</strong> Bonsai syncs your Zoom meetings. SignToShip does not.
        </li>
        <li style={li}>
          <strong>You want an AI assistant to update your records.</strong> Bonsai has a connector for that. SignToShip
          does not.
        </li>
        <li style={li}>
          <strong>You want clients to pay by ACH at a listed rate.</strong> Bonsai lists 1% for ACH, and 2.9% plus $0.30
          for cards.
        </li>
        <li style={li}>
          <strong>You prefer a large company behind the tool.</strong> Zoom has far more resources than a small
          founder-run product like ours.
        </li>
        <li style={li}>
          <strong>It already works for you.</strong> Moving costs time. A new owner alone is not a good reason to spend it.
        </li>
      </ul>

      <h2 style={h2}>If you decide to move, do it in this order</h2>
      <p style={p}>
        The risk in switching is not the new tool. It is a half-signed contract or an invoice that goes out twice.
      </p>
      <ol style={ul}>
        <li style={li}>
          <strong>Leave active projects where they are.</strong> If a client has signed and is paying in Bonsai, finish
          that project there.
        </li>
        <li style={li}>
          <strong>Start with one new client.</strong> Run a single real brief through the new tool, from proposal to paid
          invoice.
        </li>
        <li style={li}>
          <strong>Move repeat clients next.</strong> SignToShip has no Bonsai importer, so you add these by hand. For ten
          clients that is manageable. For two hundred, think hard about whether it is worth it.
        </li>
        <li style={li}>
          <strong>Stop recurring invoices yourself.</strong> Bonsai has a stop option on the latest invoice in a series.
          We could not confirm that cancelling your plan stops them for you. Then set them up again in your new{" "}
          <Link href="/features/invoicing">invoicing tool</Link>.
        </li>
        <li style={li}>
          <strong>Cancel last.</strong> Bonsai then moves you to its free Limited plan. You can still view old proposals,
          contracts and invoices, but you can&apos;t create or send new ones.
        </li>
      </ol>
      <p style={p}>
        Bonsai says you can cancel at any time without penalty. Its help pages give different refund windows, so ask
        support if you have just been charged for a year.
      </p>

      <h2 style={h2}>What to watch in 2027</h2>
      <p style={p}>
        Three signs would change our advice. The first is a date for moving Bonsai features into Zoom. The second is a
        price or plan change at your renewal. The third is a feature you depend on that starts to need a Zoom
        subscription. We found none of these announced as of {READ_ON}. Put a reminder in your calendar for a month before
        you renew, and check again then.
      </p>

      <h2 style={h2}>Try it with your next brief</h2>
      <p style={p}>
        Turn your next client brief into a proposal, contract, signature request and payment link. Start free at{" "}
        <a href="https://www.signtoship.com">https://www.signtoship.com</a>.
      </p>
      <div style={{ margin: "8px 0 28px" }}>
        <ButtonLink href="/sign-up?source=bonsai-zoom-acquisition">Start free</ButtonLink>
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
