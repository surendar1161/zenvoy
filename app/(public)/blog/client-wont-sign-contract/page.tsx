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

const READ_ON = "December 29, 2026";

const SOURCES = [
  { name: "Docusign Support: Set reminders and expirations", href: "https://support.docusign.com/s/document-item?language=en_US&bundleId=evk1581360654067&topicId=rtd1581360640498.html&_LANG=enus" },
  { name: "Docusign: Plans and pricing explained (2026)", href: "https://www.docusign.com/blog/docusign-plans-and-pricing" },
  { name: "Dropbox Help: Dropbox Sign profile settings", href: "https://help.dropbox.com/account-settings/dropbox-sign-profile-settings" },
  { name: "Dropbox Help: Send a reminder for a signature request", href: "https://help.dropbox.com/share/how-to-send-a-reminder-for-a-signature-request" },
  { name: "Dropbox Sign: Plans and pricing", href: "https://sign.dropbox.com/products/dropbox-sign/pricing" },
  { name: "PandaDoc: Automated document reminders", href: "https://www.pandadoc.com/recipes/automated-document-reminders/" },
  { name: "PandaDoc Help: Auto expirations", href: "https://support.pandadoc.com/en/articles/9714665-auto-expirations" },
  { name: "PandaDoc: Pricing", href: "https://www.pandadoc.com/pricing/" },
  { name: "SignWell: Free e-signature software, plans and limits", href: "https://www.signwell.com/resources/best-free-esignature-software/" },
  { name: "HoneyBook: Automations", href: "https://www.honeybook.com/product/automations" },
  { name: "HoneyBook Help: Expire or reactivate a smart file", href: "https://help.honeybook.com/en/articles/6252226-expire-or-reactivate-a-smart-file-with-the-app" },
  { name: "HoneyBook Help: What's included in each plan", href: "https://help.honeybook.com/en/articles/2418282-what-s-included-in-each-honeybook-membership-plan" },
  { name: "Bonsai Help: Automatic notifications and reminders", href: "https://help.hellobonsai.com/en/articles/664717-turning-off-automatic-notifications-and-reminders-for-your-project" },
  { name: "Bonsai: Pricing", href: "https://www.hellobonsai.com/pricing" },
  { name: "Nolo: What constitutes acceptance of a contract offer?", href: "https://www.nolo.com/legal-encyclopedia/acceptance-of-contract-offers-32651.html" },
  { name: "New York Court of Appeals: Flores v. Lower East Side Service Center (2005), on unsigned contracts", href: "https://www.law.cornell.edu/nyctap/I05_0049.htm" },
  { name: "NYC DCWP: Freelance worker rights", href: "https://www.nyc.gov/site/dca/workers/workersrights/freelancer-workers.page" },
  { name: "New York State Senate: Bill S5026 (freelance workers)", href: "https://www.nysenate.gov/legislation/bills/2023/S5026" },
];

const COLUMNS = ["Tool", "Reminds the client for you", "Request can expire", "Plan and price"];

const TOOLS = [
  ["Docusign", "Yes, you set the first and repeat reminders", "Yes, 120 days by default", "Personal from $10/mo billed yearly; reminders on this plan not confirmed"],
  ["Dropbox Sign", "Yes, on day 3 and day 7 only", "Could not verify", "Essentials $15/mo billed yearly; plan needed for reminders not confirmed"],
  ["PandaDoc", "Yes, you set the timing", "Yes, 60 days by default", "Business: $49/seat/mo billed yearly, or $65 monthly"],
  ["SignWell", "Yes, described as limited on Free", "Could not verify", "Free for 3 documents a month"],
  ["HoneyBook", "Yes, if you build an automation", "Yes, set per file", "Essentials: $49/mo billed yearly, or $59 monthly"],
  ["Bonsai", "Yes, on by default", "Could not verify", "Essentials: $19/user/mo billed yearly, or $25 monthly"],
  ["SignToShip", "No, you send it yourself", "Write the date into the document", "Free plan, or Pro at $12/mo"],
];

export default function ClientWontSignContractPage() {
  return (
    <BlogArticle
      tag="Guide"
      title="What to Do When a Client Says Yes but Won't Sign the Contract"
      subtitle="Find out what is holding it up, send the right message, and know when to give the slot away. Plus seven tools compared on reminders."
      date="December 29, 2026"
      dateIso="2026-12-29"
      readTime="7 min read"
      path="/blog/client-wont-sign-contract"
      faqs={[
        {
          q: "How long should I wait for a client to sign a contract?",
          a: "There is no standard period. For a small project, a check-in after two working days, a second message around day five and a final date around day ten is reasonable. Allow longer if the client has told you that a legal or finance team must review it.",
        },
        {
          q: "Should I start work before the contract is signed?",
          a: "It is safer not to. Until both sides have signed, you may disagree about scope, price or who owns the work. If the client is in a hurry, offer something small that costs you little, such as a kickoff call.",
        },
        {
          q: "Is a contract valid if the client never signed it?",
          a: "Sometimes. In the US, an unsigned agreement can be enforceable if there is clear evidence that both sides meant to be bound, but some contracts must be in writing and the rules vary by place. Treat a signature as the goal and ask a lawyer about a real dispute.",
        },
        {
          q: "What do I say to a client who hasn't signed the contract?",
          a: "Keep it short: say what is waiting, ask whether anything in the contract needs changing, and give the date you need it by to keep their start date. One question and one link is enough.",
        },
      ]}
    >
      <p style={p}>
        &ldquo;Love it, let&apos;s do this!&rdquo; That was nine days ago. You sent the contract the same afternoon, you are
        holding two weeks in January, and the signature line is still blank.
      </p>
      <p style={p}>
        This is a different problem from a client who never answers your proposal. They have already said yes. Something
        small is usually in the way, and your job is to find out what it is without sounding desperate or starting work for
        free.
      </p>

      <h2 style={h2}>First, work out why they haven&apos;t signed</h2>
      <p style={p}>A reminder only fixes one of these five problems. Think about which one you have before you write.</p>
      <ul style={ul}>
        <li style={li}>
          <strong>They haven&apos;t seen it.</strong> The email is in spam, or it sits under forty others. Send the link
          again somewhere else, such as a text or your usual chat.
        </li>
        <li style={li}>
          <strong>A clause worries them.</strong> People often go quiet instead of saying &ldquo;I don&apos;t understand the
          ownership part.&rdquo; Ask directly.
        </li>
        <li style={li}>
          <strong>Someone else has to approve it.</strong> Your contact said yes, but the owner or finance team signs. Ask
          who that is and offer to answer their questions.
        </li>
        <li style={li}>
          <strong>They think &ldquo;yes&rdquo; was enough.</strong> Many small clients have never signed a freelance
          contract. Tell them what happens next, and that nothing starts until they sign.
        </li>
        <li style={li}>
          <strong>They are having second thoughts.</strong> The budget moved, or another quote arrived. A clear date brings
          this out faster than five gentle nudges.
        </li>
      </ul>

      <h2 style={h2}>What to send, and when</h2>
      <p style={p}>
        These timings suit a small project. They are our suggestion, not a rule. Stretch them if a legal team is involved.
      </p>
      <h3 style={h3}>Day 2: assume it got buried</h3>
      <p style={quote}>
        Hi Priya, here is the contract link again in case it got buried: [link]. It takes a few minutes to read. Is there
        anything in it you&apos;d like me to explain or change?
      </p>
      <p style={p}>The question matters more than the link. It gives them an easy way to admit there is a problem.</p>
      <h3 style={h3}>Day 5: ask about the blocker</h3>
      <p style={quote}>
        Hi Priya, I still have January 11 held for you. Is the contract waiting on you, or on someone else in the team? If
        someone else needs to approve it, I&apos;m happy to do a ten-minute call with them.
      </p>
      <h3 style={h3}>Day 10: set a date</h3>
      <p style={quote}>
        Hi Priya, I can hold January 11 until this Friday. If the contract is signed by then, we start as planned. If not,
        no problem: I&apos;ll release the dates, and we can find a new slot when you&apos;re ready.
      </p>
      <p style={p}>
        Then do what you said. If Friday passes, release the dates and tell them so in one line. Our guide to{" "}
        <Link href="/blog/how-to-follow-up-on-a-proposal">following up on a proposal</Link> covers the earlier stage, when
        you have no answer at all.
      </p>

      <h2 style={h2}>Should you start work without a signature?</h2>
      <p style={p}>
        Try not to. Once the client has what they need, the contract stops being urgent for them. If they are in a hurry,
        offer a kickoff call or a list of the files you will need. Keep the paid work behind the signature.
      </p>
      <p style={p}>
        An unsigned deal is not always worthless. New York&apos;s highest court has said an unsigned contract may be
        enforceable where there is objective evidence that both sides meant to be bound. But you would have to show that
        evidence in a dispute, so keep every email that confirms the scope and the price.
      </p>
      <p style={p}>
        Watch for changes, too. Nolo&apos;s legal guide explains that a reply that alters your terms is a counteroffer, not
        an acceptance. &ldquo;Yes, but can we add two pages?&rdquo; means you need to update the document, then ask again.
      </p>
      <p style={p}>
        In New York, a written contract is a legal requirement for much freelance work. City and state rules cover
        contracts worth $800 or more, including smaller jobs for the same client that add up to $800 within 120 days. That
        is a polite reason to insist: &ldquo;We both need this in writing.&rdquo; This is general information, not legal
        advice.
      </p>

      <h2 style={h2}>Make the next contract easier to sign</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>Mention it on the call.</strong> &ldquo;I&apos;ll send a proposal, then a short contract. I book your
          dates once it&apos;s signed.&rdquo; Now the contract is expected.
        </li>
        <li style={li}>
          <strong>Ask who signs.</strong> Find out before you send anything, and address it to that person.
        </li>
        <li style={li}>
          <strong>Send it the same day.</strong> The best time to ask for a signature is while they are still pleased with
          their decision.
        </li>
        <li style={li}>
          <strong>Cut the steps.</strong> For a small job, a proposal with clear scope, price and terms may be enough to
          sign on its own. For larger work, keep a separate contract.
        </li>
        <li style={li}>
          <strong>Put a date in writing.</strong> &ldquo;This price and start date are held until January 8.&rdquo; You then
          have something to point to on day ten.
        </li>
        <li style={li}>
          <strong>Tie the deposit to the signature.</strong> Ask for both together, so there is one thing left to finish,
          not two.
        </li>
      </ul>

      <h2 style={h2}>Which tools remind the client for you?</h2>
      <p style={p}>
        If you often forget to chase, software can send the first nudge. We make SignToShip, and it does not do this part, so
        read the table with that in mind.
      </p>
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
        Prices in USD, checked through search results on {READ_ON}. For PandaDoc and HoneyBook, we list the cheapest plan
        that includes automatic reminders or automations.
      </p>

      <h3 style={h3}>Signing tools: Docusign, Dropbox Sign, PandaDoc and SignWell</h3>
      <p style={p}>
        Docusign gives you control over when the first reminder goes out and how often it repeats. When a request expires,
        the client can no longer sign it. Dropbox Sign is simpler: reminders go out on the third and seventh day, and you
        cannot change that schedule. If you also send one by hand, the client must use the newest link, because older links
        stop working.
      </p>
      <p style={p}>
        PandaDoc has flexible reminders, but its help pages place them on Business and Enterprise, which is a lot to pay for
        a nudge. SignWell is the cheapest place to start. Its free plan covers three documents a month and includes
        reminders, though its own pages call them limited and don&apos;t say how.
      </p>

      <h3 style={h3}>Client management tools: HoneyBook and Bonsai</h3>
      <p style={p}>
        HoneyBook can send a follow-up only if the contract is still unsigned after three days, for example. You build that
        as an automation, and automations start on the Essentials plan. Bonsai says it emails clients about sent contracts
        automatically, and you can switch that off for a single project.
      </p>

      <h3 style={h3}>SignToShip</h3>
      <p style={p}>
        SignToShip works on the step before the chase. It drafts the proposal from the client&apos;s brief, and the client
        can sign it on the same page, by typing or drawing, without an account. If you added a Stripe payment link, the
        deposit button is on that page too. A separate contract is signed in the client&apos;s portal, which also opens from
        a link.
      </p>
      <p style={p}>
        You are told when a client opens your proposal and when they sign. That helps you choose the message: someone who
        has read it needs a question, not another link. The reminder itself is still yours to send. Open tracking and{" "}
        <Link href="/features/e-signatures">e-signatures</Link> are listed on Pro, at $12 a month or $108 billed yearly. See
        the <Link href="/pricing">pricing page</Link>.
      </p>

      <h2 style={h2}>Where the other tools are the better choice</h2>
      <ul style={ul}>
        <li style={li}>
          <strong>You want reminders without thinking about them.</strong> Choose Bonsai or Dropbox Sign.
        </li>
        <li style={li}>
          <strong>You already have a contract as a PDF.</strong> A signing tool such as SignWell or Docusign fits better.
          SignToShip does not take an uploaded file for signature.
        </li>
        <li style={li}>
          <strong>You want a different follow-up for each case.</strong> HoneyBook&apos;s automations can branch on whether
          the contract was signed.
        </li>
        <li style={li}>
          <strong>Requests must close on a set date.</strong> Docusign, PandaDoc and HoneyBook all document expiry settings.
        </li>
      </ul>

      <h2 style={h2}>Make it easy to say yes and sign</h2>
      <p style={p}>
        Chasing works best when there is little left to do. Turn your next client brief into a proposal, contract, signature
        request and payment link. Start free at <a href="https://www.signtoship.com">https://www.signtoship.com</a>.
      </p>
      <div style={{ margin: "8px 0 28px" }}>
        <ButtonLink href="/sign-up?source=client-wont-sign">Start free</ButtonLink>
      </div>

      <h2 style={h2}>Sources</h2>
      <p style={p}>
        We did not open these pages directly. The facts come from search result summaries of them, checked on {READ_ON}.
        Prices and plans change, so check the live page before you choose. SignToShip details come from our own product.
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
