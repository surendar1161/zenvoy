/**
 * Content of the free "Client proposal pack" lead magnet.
 *
 * Shown on /resources/proposal-pack (unlocked after the visitor leaves an email
 * in components/home/LeadMagnet.tsx) and linked from the delivery email.
 * Plain data only, so the page, the email and tests share one source.
 * Every item is general advice: no invented market rates or statistics.
 */

export const PACK_PATH = "/resources/proposal-pack";

export type PackTemplate = {
  id: string;
  title: string;
  forWho: string;
  sections: { heading: string; body: string }[];
};

export const PACK_TEMPLATES: PackTemplate[] = [
  {
    id: "website-build",
    title: "Website design & build",
    forWho: "Web and digital agencies",
    sections: [
      { heading: "Where you are today", body: "[Client] has a site that [main problem: slow, hard to update, not converting]. You want [goal: more enquiries, a site the team can edit, a new brand look] by [date]." },
      { heading: "What we will deliver", body: "Discovery workshop and sitemap · Design for up to [N] page templates · Build on [platform] · Content migration for [N] pages · Basic on-page SEO · Training session for your team." },
      { heading: "Not included", body: "Copywriting for new pages, photography, paid plugins and hosting fees, ongoing maintenance (available as a monthly plan)." },
      { heading: "Timeline", body: "Week 1 discovery · Weeks 2–3 design and one round of revisions · Weeks 4–6 build · Week 7 testing and launch." },
      { heading: "Investment", body: "[Fixed fee] in three payments: 40% to start, 40% at design sign-off, 20% at launch." },
      { heading: "Next step", body: "Approve and sign below. We book the discovery workshop within 3 working days of the first payment." },
    ],
  },
  {
    id: "brand-identity",
    title: "Brand identity",
    forWho: "Design and branding studios",
    sections: [
      { heading: "The goal", body: "Give [Client] a brand that [goal: looks as established as the work they do, stands apart from (competitor)], ready for [launch / rebrand date]." },
      { heading: "What we will deliver", body: "Brand discovery session · 2 logo directions, 1 refined to final · Colour palette and type system · Brand guidelines (PDF) · Social and stationery templates · All source files." },
      { heading: "Revisions", body: "Two rounds of revisions at each stage. Extra rounds are billed at [day rate]." },
      { heading: "Timeline", body: "Discovery in week 1 · Concepts in week 3 · Final identity in week 5 · Guidelines in week 6." },
      { heading: "Investment", body: "[Fixed fee], 50% to start and 50% before final files are released." },
      { heading: "Next step", body: "Sign below to hold your start date of [date]." },
    ],
  },
  {
    id: "marketing-retainer",
    title: "SEO & marketing retainer",
    forWho: "Marketing and SEO agencies",
    sections: [
      { heading: "What you want", body: "[Client] wants [goal: more qualified leads from search, lower cost per lead] over the next [6/12] months." },
      { heading: "Monthly scope", body: "[N] hours a month covering technical fixes, [N] articles, link outreach and a monthly report with a 30-minute review call." },
      { heading: "How we measure progress", body: "We agree 3 numbers in month one (for example organic leads, rankings for [N] target terms, conversion rate) and report on them every month." },
      { heading: "Terms", body: "[Monthly fee] billed in advance. 3-month minimum, then rolling with 30 days' notice. Unused hours do not roll over." },
      { heading: "Next step", body: "Sign below and we start the audit in the first week." },
    ],
  },
  {
    id: "consulting-engagement",
    title: "Consulting engagement",
    forWho: "Consultancies and independent advisers",
    sections: [
      { heading: "The question we will answer", body: "[One sentence: e.g. Which two markets should [Client] enter next, and what will it take?]" },
      { heading: "Approach", body: "Weeks 1–2 interviews with [N] stakeholders and data review · Weeks 3–4 analysis and options · Week 5 recommendation workshop with your leadership team." },
      { heading: "What you receive", body: "A written recommendation, the supporting analysis, and a 90-day action plan with owners." },
      { heading: "What we need from you", body: "A named sponsor, access to [data] by week 1, and 60 minutes with each interviewee." },
      { heading: "Fees", body: "[Fixed fee] or [day rate] × [N] days, invoiced monthly. Expenses at cost, agreed in advance." },
      { heading: "Next step", body: "Sign below and we schedule the kick-off call." },
    ],
  },
  {
    id: "content-production",
    title: "Content & copywriting project",
    forWho: "Content, copy and video teams",
    sections: [
      { heading: "The brief", body: "[N] pieces of [content type] for [audience], to [goal: support the launch of X, fill the blog calendar for Q2]." },
      { heading: "Process", body: "Kick-off call · Outline for each piece for approval · First draft · One round of edits · Final, formatted and ready to publish." },
      { heading: "Deliverables", body: "[List each piece with word count or length]. Delivered in [Google Docs / your CMS]." },
      { heading: "Timeline", body: "First pieces in [N] working days after outlines are approved, then [N] a week." },
      { heading: "Investment", body: "[Price per piece] × [N] = [total], 50% upfront and 50% on delivery." },
      { heading: "Next step", body: "Approve below and send the brand guidelines or past examples you want us to match." },
    ],
  },
];

export const PACK_CHECKLIST: string[] = [
  "The first paragraph is about the client's problem, not about your agency.",
  "The outcome is stated in their words and, where possible, with a number.",
  "Every deliverable is something they can point to when it arrives.",
  "What is not included is written down.",
  "The number of revision rounds is stated.",
  "Each milestone has a date or a week number.",
  "The price is one clear figure or a short set of options, not a puzzle.",
  "The payment schedule says how much and when.",
  "You say what you need from the client and by when.",
  "There is one obvious next step, ideally sign and pay on the same page.",
  "It has an expiry date, so the price is not open forever.",
  "You have read it on a phone, because that is where many clients open it first.",
];

export const PACK_PRICING_STEPS: { step: string; detail: string }[] = [
  { step: "Estimate the hours", detail: "Break the work into tasks and estimate each one. Add 15–25% for meetings, feedback and the things nobody plans for." },
  { step: "Know your cost per hour", detail: "Monthly costs (salaries, tools, rent, your own pay) divided by the hours your team can actually bill in a month." },
  { step: "Add your margin", detail: "Price = hours × cost per hour × (1 + target margin). Decide the margin before you look at what the client might pay." },
  { step: "Sense-check the value", detail: "Compare the price with what the outcome is worth to the client. If the value is far higher, offer a fixed price rather than hours." },
  { step: "Offer options", detail: "A core option, a fuller option and, if useful, a smaller first phase. Clients compare your options instead of comparing you with competitors." },
];

export const PACK_FOLLOW_UPS: { when: string; subject: string; body: string }[] = [
  { when: "2 days after sending", subject: "Any questions on the proposal?", body: "Hi [Name], just checking the proposal came through. Happy to walk through it on a 15-minute call if that is easier than email. Would [day] work?" },
  { when: "5 days, no reply", subject: "One thing I should have mentioned", body: "Hi [Name], one detail I left out: [a useful point, e.g. we can start on (date) if you confirm this week]. Let me know if anything in the scope needs changing." },
  { when: "They said it is too expensive", subject: "Re: the proposal", body: "Thanks for being straight with me. Would it help if we started with [smaller first phase] at [price], and decided on the rest once you have seen the results?" },
  { when: "10 days, still quiet", subject: "Should I close this off?", body: "Hi [Name], I have not heard back, so I will assume the timing is not right and close the proposal on [date]. If it is still on your list, just reply and I will hold the slot." },
  { when: "After a no", subject: "Thanks, and one question", body: "Thanks for letting me know. So I can improve: was it price, timing, or the scope? No pitch, I would just value the answer." },
];
