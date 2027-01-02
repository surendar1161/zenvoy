"use client";

import Link from "next/link";
import BlogArticle from "@/components/marketing/BlogArticle";
import { ButtonLink } from "@/components/site/ui";

const p = { fontSize: 16, color: "#334155", lineHeight: 1.8, margin: "0 0 20px" } as const;
const h2 = { fontSize: 28, fontWeight: 800, color: "#0f172a", margin: "48px 0 16px", letterSpacing: "-0.3px" } as const;
const h3 = { fontSize: 20, fontWeight: 700, color: "#0f172a", margin: "28px 0 12px" } as const;
const ul = { fontSize: 16, color: "#334155", lineHeight: 1.8, paddingLeft: 20, margin: "0 0 24px" } as const;
const li = { margin: "0 0 10px" } as const;
const quote = { ...p, borderLeft: "3px solid #0ea5e9", background: "#f8fafc", padding: "14px 18px", borderRadius: 8 } as const;

const READ_ON = "December 27, 2026";

const SOURCES = [
  { name: "Stripe: Create a payment link", href: "https://docs.stripe.com/payment-links/create" },
  { name: "Stripe: Customize checkout for Payment Links", href: "https://docs.stripe.com/payment-links/customize" },
  { name: "Stripe: Guide to using payment links", href: "https://stripe.com/resources/more/payment-links" },
  { name: "Stripe: Pricing", href: "https://stripe.com/pricing" },
  { name: "Stripe Support: Fees for refunded payments", href: "https://support.stripe.com/questions/understanding-fees-for-refunded-payments" },
  { name: "Square: Invoices pricing and plans", href: "https://squareup.com/us/en/invoices/pricing" },
  { name: "Square Support: Manage invoice deposits and payment schedules", href: "https://squareup.com/help/us/en/article/6581-request-deposits-with-square-invoices" },
  { name: "Square Support: Square Invoices fees", href: "https://squareup.com/help/us/en/article/7201-square-invoices-fees" },
  { name: "PayPal: Business fees", href: "https://www.paypal.com/us/business/paypal-business-fees" },
  { name: "PayPal: Invoicing", href: "https://www.paypal.com/us/business/accept-payments/invoice" },
  { name: "PayPal Help: How much does PayPal Invoicing cost?", href: "https://www.paypal.com/us/cshelp/article/how-much-does-it-cost-to-use-paypal-invoicing-help311" },
  { name: "HoneyBook Help: What's included in each plan", href: "https://help.honeybook.com/en/articles/2418282-what-s-included-in-each-honeybook-membership-plan" },
  { name: "HoneyBook: Plans and fees explained", href: "https://www.honeybook.com/blog/honeybook-payment-fees" },
  { name: "HoneyBook Help: Creating and sending a proposal", href: "https://help.honeybook.com/using-honeybook-files/sending-and-managing-files/creating-and-sending-a-proposal" },
  { name: "HoneyBook Help: Understanding and managing autopay", href: "https://help.honeybook.com/en/articles/2209040-understanding-and-managing-autopay" },
  { name: "Bonsai: Pricing", href: "https://www.hellobonsai.com/pricing" },
  { name: "Bonsai Help: Upfront payments (deposits) with proposals", href: "https://help.hellobonsai.com/en/articles/8021691-taking-upfront-payments-deposits-with-proposals" },
  { name: "Bonsai Help: Online payment methods and fees", href: "https://help.hellobonsai.com/en/articles/452273-understanding-online-payment-methods-and-fees-at-bonsai" },
  { name: "Bonsai: Client contract template", href: "https://www.hellobonsai.com/contract-template/client" },
];

const COLUMNS = ["Tool", "How you ask for the deposit", "Plan cost", "US card fee", "Fee on $1,000"];

const TOOLS = [
  ["SignToShip", "Paste a Stripe link into the proposal", "Free plan, or Pro at $12 a month", "Stripe's 2.9% + 30¢", "$29.30"],
  ["Stripe Payment Links", "Send a link for a fixed amount", "No monthly fee", "2.9% + 30¢", "$29.30"],
  ["Square Invoices", "Deposit request on the invoice, as % or $", "Free, or Plus at $49 a month", "3.3% + 30¢ on Free", "$33.30"],
  ["PayPal Invoicing", "Partial payment with a minimum due", "No monthly fee", "2.99% + 49¢ (card)", "$30.39"],
  ["HoneyBook", "Payment schedule inside the proposal", "From $36 monthly, or $29 a month billed yearly", "2.9% + 25¢ (Visa, Mastercard)", "$29.25"],
  ["Bonsai", "Deposit % on the proposal or contract", "Essentials: $25 monthly, or $19 a month billed yearly", "2.9% + 30¢", "$29.30"],
];

export default function HowToCollectADepositPage() {
  return (
    <BlogArticle
      tag="Guide"
      title="How to Collect a Deposit From a Client Before Work Starts"
      subtitle="What to charge, what to write, and six ways to take the payment, with the fees worked out."
      date="December 27, 2026"
      dateIso="2026-12-27"
      readTime="7 min read"
      path="/blog/how-to-collect-a-deposit-from-a-client"
      faqs={[
        {
          q: "How much deposit should a freelancer ask for?",
          a: "There is no fixed rule. SignToShip's own proposal templates start between 30% and 50%, and Bonsai's client contract template uses 25% at signature. Pick a figure that covers the work you would lose if the client disappeared after the first stage.",
        },
        {
          q: "Should the client sign the contract or pay the deposit first?",
          a: "Ask for the signature first, then the payment, ideally in the same sitting. The signed terms explain what the money is for and what happens if either side cancels. Start work only when you have both.",
        },
        {
          q: "Is a freelance deposit refundable?",
          a: "That depends on your contract and on the law where you and your client are. Write the refund terms down before you take the money, and ask a lawyer if the amount matters.",
        },
        {
          q: "What is the cheapest way to take a deposit online?",
          a: "Among the card rates we compared, most tools cost around $29 to $33 on a $1,000 deposit, so the monthly plan matters more than the card fee. A Stripe payment link has no monthly fee. Bank transfer can cost less where your tool and client support it.",
        },
      ]}
    >
      <p style={p}>
        The client said yes on the call. You cleared next week, turned down another job and started sketching. Ten days
        later the deposit still hasn&apos;t arrived, and now you have to chase money from someone you were hoping to
        impress.
      </p>
      <p style={p}>
        The fix is mostly about order. Ask for the deposit in the proposal, make it payable in one click, and don&apos;t
        start until it lands. Here is how to do that, plus six tools that handle the payment. We make one of them,
        SignToShip, so we have also said where the others do the job better.
      </p>

      <h2 style={h2}>How much deposit should you ask for?</h2>
      <p style={p}>
        No percentage is right for everyone. As reference points, the proposal templates in SignToShip start at 30% to
        50%, and Bonsai&apos;s client contract template sets 25% at signature.
      </p>
      <p style={p}>A better way to choose is to ask what you lose if the client vanishes after the first stage:</p>
      <ul style={ul}>
        <li style={li}>
          <strong>Small, quick jobs:</strong> ask for all of it up front. Splitting a $300 job into two payments gives you
          two things to chase.
        </li>
        <li style={li}>
          <strong>Projects of a few weeks:</strong> 50% up front and 50% before you hand over the final files is easy to
          explain.
        </li>
        <li style={li}>
          <strong>Long projects:</strong> take a smaller deposit, then bill at milestones. On a $10,000 website, that could
          be 30% to start, 40% when the design is approved and 30% before launch.
        </li>
        <li style={li}>
          <strong>Jobs with outside costs:</strong> the deposit should at least cover what you will spend on printing,
          travel, stock or subcontractors.
        </li>
      </ul>
      <p style={p}>
        If you are still working out the total, start with our guide to{" "}
        <Link href="/blog/how-to-price-freelance-projects">pricing freelance projects</Link>.
      </p>

      <h2 style={h2}>Five steps to get paid before you start</h2>
      <h3 style={h3}>1. Say it on the call</h3>
      <p style={p}>
        The deposit should never be a surprise in a document. One sentence is enough: &ldquo;I take 50% to book the dates,
        and the rest before I send the final files.&rdquo; Say it, then move on. If the client has a problem with it, you
        want to know today.
      </p>
      <h3 style={h3}>2. Put the amount in the proposal</h3>
      <p style={p}>
        Write the figure, not only the percentage. &ldquo;Deposit to begin: $2,000&rdquo; is easier to approve than
        &ldquo;50% due on acceptance&rdquo;. Add what it buys, such as your start date.
      </p>
      <h3 style={h3}>3. Write the terms into the contract</h3>
      <p style={p}>Cover four points in plain words:</p>
      <ul style={ul}>
        <li style={li}>how much is due, and when</li>
        <li style={li}>that work starts, and dates are held, only once it is paid</li>
        <li style={li}>that it counts toward the total price</li>
        <li style={li}>what happens to it if you or the client cancels</li>
      </ul>
      <p style={p}>
        Be careful with the last one. Calling a deposit &ldquo;non-refundable&rdquo; may not settle the matter everywhere,
        so have a lawyer check your wording if the sums are large.
      </p>
      <h3 style={h3}>4. Make paying part of saying yes</h3>
      <p style={p}>
        If the client signs today and gets an invoice on Friday, you have built in a gap. Put the payment button next to
        the signature, or send the link within minutes of the reply.
      </p>
      <h3 style={h3}>5. Hold the start date, not the work</h3>
      <p style={p}>
        Check that the payment has arrived in your account before you open a blank file. If it hasn&apos;t, send something
        like this:
      </p>
      <p style={quote}>
        Hi Sam, thanks for signing. I have January 12 pencilled in for you. The $2,000 deposit confirms it, and you can pay
        here: [link]. If it arrives by Thursday, we start on time. After that I&apos;d need to offer you the next opening.
      </p>
      <p style={p}>
        It is polite, it gives a date, and the consequence is true. Only write it if you will stick to it.
      </p>

      <h2 style={h2}>Six ways to take the deposit, compared</h2>
      <div className="mb-4 overflow-x-auto rounded-3xl border border-line bg-white shadow-soft">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr className="border-b border-line">
              {COLUMNS.map((column) => (
                <th key={column} scope="col" className="px-3 py-4 text-left text-[13px] font-bold text-ink-500">{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {TOOLS.map(([name, ...cells], i) => (
              <tr key={name} className={i < TOOLS.length - 1 ? "border-b border-line/80" : ""}>
                <th scope="row" className="px-3 py-3.5 text-left text-[14px] font-bold text-ink">{name}</th>
                {cells.map((cell, j) => (
                  <td key={COLUMNS[j + 1]} className="px-3 py-3.5 text-[13px] text-ink-600">{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ ...p, fontSize: 14 }}>
        US prices in USD, checked through search results on {READ_ON}. The last column is our own arithmetic for a domestic
        card payment. International cards and other payment methods can cost more or less.
      </p>

      <h3 style={h3}>SignToShip</h3>
      <p style={p}>
        You set a deposit percentage and SignToShip works out the amount. You then create a payment link for that amount in
        your own Stripe account and paste it in. Your client sees a Pay Deposit button on the same page as the proposal,
        and the money goes straight to your Stripe account.
      </p>
      <p style={p}>
        Know the limits. You make the Stripe link yourself. The client can pay before signing, because the page does not
        force an order. And a payment does not mark anything as paid in SignToShip, so watch for Stripe&apos;s
        confirmation. One link also carries one amount, so if you offer three packages, confirm the choice before sending
        the link.
      </p>
      <p style={p}>
        Payment links are on the free plan, with 5 proposals and 2 contracts a month. Pro lists{" "}
        <Link href="/features/e-signatures">e-signatures</Link> and unlimited proposals for $12 a month, or $108 billed
        yearly. See the <Link href="/pricing">pricing page</Link>.
      </p>

      <h3 style={h3}>Stripe Payment Links</h3>
      <p style={p}>
        This is the simplest option if you already have a proposal and contract you like. You create a link in the Stripe
        dashboard, with no code, and paste it into an email. Stripe says links cost nothing extra beyond its standard
        fees. Set the limit on the number of payments to one, and the link turns itself off after your client pays.
      </p>

      <h3 style={h3}>Square Invoices</h3>
      <p style={p}>
        Square has a proper deposit setting. You ask for a percentage or a dollar amount, and give the deposit its own due
        date. Deposits work on the free plan. Splitting the balance into milestones needs a paid plan. Square&apos;s pages
        did not agree on the free plan&apos;s deposit fee: its pricing page says 3.3% + 30¢ and a fees article says 2.9% +
        30¢. We used the higher one.
      </p>

      <h3 style={h3}>PayPal Invoicing</h3>
      <p style={p}>
        PayPal lets you allow partial payment on an invoice and set a minimum. Send the full $4,000 invoice, set the
        minimum to $2,000, and the invoice shows as partially paid until the rest arrives. Its invoicing page lists cards at
        2.99% + 49¢. Payments from a PayPal or Venmo balance are listed at 3.49% + 49¢, which is $35.39 on $1,000.
      </p>

      <h3 style={h3}>HoneyBook</h3>
      <p style={p}>
        A HoneyBook proposal joins the contract and the invoice in one file, so the client can sign and pay in one place.
        You can build a schedule with a deposit and later installments, and require autopay for the payments that follow.
      </p>

      <h3 style={h3}>Bonsai</h3>
      <p style={p}>
        You set the deposit as a percentage on a proposal or a contract, and Bonsai creates the deposit invoice for you.
        This only works with Bonsai Payments, which it lists for the US, UK, Canada and Australia. Proposals, contracts and
        invoicing start on the Essentials plan.
      </p>

      <h2 style={h2}>Where the other tools are the better choice</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>You want the balance collected automatically.</strong> Choose HoneyBook. Its autopay charges later
          installments on their due dates. SignToShip does not do this.
        </li>
        <li style={li}>
          <strong>You don&apos;t want to create payment links by hand.</strong> Bonsai and HoneyBook build the deposit into
          the document.
        </li>
        <li style={li}>
          <strong>You want the deposit and balance on one invoice.</strong> Square and PayPal both do this without a
          monthly fee.
        </li>
        <li style={li}>
          <strong>Your client only pays through PayPal.</strong> Use PayPal. SignToShip&apos;s deposit button is built
          around Stripe links.
        </li>
      </ul>
      <p style={p}>
        SignToShip fits best when the slow part is earlier: turning a brief into a proposal with the price, the deposit and
        the terms already in it. You can try the{" "}
        <Link href="/ai-proposal-generator">AI proposal generator</Link> with a real brief.
      </p>

      <h2 style={h2}>What if the client pushes back?</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>&ldquo;We don&apos;t pay up front.&rdquo;</strong> Offer a smaller first milestone with something to show
          for it, such as a paid discovery week. They get a result, and you are not working for free.
        </li>
        <li style={li}>
          <strong>&ldquo;Our accounts team pays in 30 days.&rdquo;</strong> Fine. Invoice now and set the start date for
          after the payment arrives.
        </li>
        <li style={li}>
          <strong>&ldquo;Can you start while we sort it out?&rdquo;</strong> Offer something that costs you little, such as
          a kickoff call. Keep the real work behind the deposit.
        </li>
      </ul>
      <p style={p}>
        If you refund a deposit, check who pays the fee. Stripe, for example, does not give back its original processing
        fee. On a $1,000 card payment, that leaves you $29.30 out of pocket.
      </p>

      <h2 style={h2}>Put the deposit in your next proposal</h2>
      <p style={p}>
        Turn your next client brief into a proposal, contract, signature request and payment link. Start free at{" "}
        <a href="https://www.signtoship.com">https://www.signtoship.com</a>.
      </p>
      <div style={{ margin: "8px 0 28px" }}>
        <ButtonLink href="/sign-up?source=collect-a-deposit">Start free</ButtonLink>
      </div>

      <h2 style={h2}>Sources</h2>
      <p style={p}>
        We did not open these pages directly. The facts come from search result summaries of them, checked on {READ_ON}.
        Prices and fees change, so check the live page before you choose. SignToShip details come from our own product.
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
