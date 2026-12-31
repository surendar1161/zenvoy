import type { Metadata } from "next";
import { GENERATORS } from "@/lib/generators";
import { BLOG_POSTS } from "@/lib/blog";
import { GUIDES } from "@/lib/guides";
import { SAME_AS } from "@/lib/directory-listings";
import { PROPOSAL_TOOLS, isIndexableProposalTool } from "@/lib/proposal-catalog";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://dealpilot.co.in";
const APP_NAME = "SignToShip";

/** Page-level openGraph/twitter objects replace the file-based image, so reference it explicitly. */
export const OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: `${APP_NAME}: AI proposal software for freelancers` };

/** Public profiles (G2, Capterra, Product Hunt, socials). Fill after each listing is live. */
export { SAME_AS };

export type SeoPage = {
  path: string;
  title: string;
  description: string;
  keywords?: string[];
  changeFrequency?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: number;
  /** Date the content last changed (YYYY-MM-DD). Set it only when it is known and shown on the page. */
  lastModified?: string;
};

export const SEO_PAGES: SeoPage[] = [
  // Core
  { path: "/", title: "AI Proposal Software for Freelancers & Agencies", description: "Turn a client brief into a proposal, contract and payment link with AI. Send for e-signature and get paid. Free plan, no credit card needed.", keywords: ["freelance proposal software", "AI proposal generator"], changeFrequency: "weekly", priority: 1.0 },
  { path: "/pricing", title: "Pricing: Free, Pro $12/mo & Business $29/mo", description: "Start free with 5 proposals a month. Pro is $12/mo ($9/mo billed yearly) and Business is $29/mo for up to 5 team members. No per-user fees.", changeFrequency: "monthly", priority: 0.9 },
  { path: "/privacy", title: "Privacy Policy", description: "How SignToShip collects, uses and protects your data, including AI processing, payments and e-signature records.", changeFrequency: "yearly", priority: 0.3, lastModified: "2026-12-01" },
  { path: "/delete-account", title: "Delete Your SignToShip Account", description: "How to ask SignToShip to delete your account and data from the website or the Android and iOS apps, what is deleted and what may be kept.", changeFrequency: "yearly", priority: 0.2, lastModified: "2026-12-01" },
  { path: "/terms", title: "Terms of Service", description: "The terms that govern your use of SignToShip, including plans, billing, AI-generated content and e-signatures.", changeFrequency: "yearly", priority: 0.3, lastModified: "2026-12-01" },
  { path: "/sign-up", title: "Sign Up Free", description: "Create your free SignToShip account. Generate AI proposals, contracts, and payment links in minutes. No credit card required.", changeFrequency: "monthly", priority: 0.7 },
  { path: "/sign-in", title: "Sign In", description: "Sign in to your SignToShip account to manage proposals, contracts, clients, and invoices.", changeFrequency: "monthly", priority: 0.4 },

  // Product landing pages
  { path: "/ai-proposal-generator", title: "AI Proposal Generator: Job Post to Proposal", description: "Paste a client's job post, pick a tone and get a complete proposal in minutes. Edit it, send it and collect e-signatures. Free to start.", keywords: ["AI proposal generator", "automated proposal writing"], changeFrequency: "monthly", priority: 0.9 },
  { path: "/free-proposal-maker", title: "Free Proposal Maker: 5 Proposals a Month", description: "Create professional freelance proposals for free. 5 proposals per month, templates, AI generation, and Stripe payment links.", changeFrequency: "monthly", priority: 0.85 },
  { path: "/proposal-software-for-freelancers", title: "Proposal Software for Freelancers", description: "All-in-one proposal software built for solo freelancers — AI generation, e-signatures, invoicing, and client portals.", changeFrequency: "monthly", priority: 0.9 },
  { path: "/proposal-templates", title: "Freelance Proposal Templates (19+ Industries)", description: "19+ proposal templates for designers, developers, consultants and agencies. Customize any of them with AI and send in minutes.", changeFrequency: "monthly", priority: 0.8 },
  { path: "/freelance-crm", title: "Freelance CRM — Clients, Proposals & Invoices", description: "Lightweight CRM for freelancers. Track clients, proposals, contracts, invoices, and project pipeline in one place.", changeFrequency: "monthly", priority: 0.8 },
  { path: "/compare/proposal-software", title: "Best Proposal Software Compared (2026)", description: "Compare SignToShip vs Proposify, PandaDoc, HoneyBook, Bonsai, Better Proposals, Qwilr, and Dubsado.", keywords: ["proposal software comparison", "best proposal software"], changeFrequency: "monthly", priority: 0.9 },
  { path: "/ai-generators", title: "AI Proposal Generators for Freelancers", description: "Free AI proposal generators for freelance, design, web, consulting, copywriting, marketing, and video work. Paste a brief, send tonight.", keywords: ["AI proposal generator", "freelance proposal generator"], changeFrequency: "weekly", priority: 0.9 },
  { path: "/guides", title: "SignToShip Help Guides — Proposals, Contracts, Payments", description: "Step-by-step help: generate, edit, send, and sign proposals; set up your brand kit, contracts, payment links, invoices, and client portal.", changeFrequency: "monthly", priority: 0.75 },

  // Competitor alternatives
  { path: "/alternative/proposify", title: "Proposify Alternative for Freelancers ($12/mo)", description: "SignToShip vs Proposify — AI-generated proposals, unlimited sends, and $12/mo instead of $49/user/mo.", keywords: ["proposify alternative"], changeFrequency: "monthly", priority: 0.85 },
  { path: "/alternative/pandadoc", title: "PandaDoc Alternative for Freelancers", description: "SignToShip vs PandaDoc — built for freelancers, not enterprise sales teams. AI proposals from $12/mo.", keywords: ["pandadoc alternative"], changeFrequency: "monthly", priority: 0.85 },
  { path: "/alternative/honeybook", title: "HoneyBook Alternative with AI Proposals", description: "SignToShip vs HoneyBook — AI-first proposals, contracts, and client portals for freelancers.", keywords: ["honeybook alternative"], changeFrequency: "monthly", priority: 0.85 },
  { path: "/alternative/rocketlane", title: "Rocketlane Alternative for Small Teams", description: "Rocketlane is a professional-services platform priced per user. SignToShip is a self-serve option for freelancers and agencies of up to five people. How they differ and who should pick which.", keywords: ["rocketlane alternative", "rocketlane alternative for small agencies"], changeFrequency: "monthly", priority: 0.8 },
  { path: "/alternative/bonsai", title: "Bonsai Alternative for Freelancers", description: "SignToShip vs Bonsai vs HoneyBook — AI proposal generation, e-signatures, and flat-rate pricing.", keywords: ["bonsai alternative"], changeFrequency: "monthly", priority: 0.85 },

  // Features
  { path: "/features/e-signatures", title: "E-Signatures for Proposals & Contracts", description: "Built-in digital e-signatures for proposals and contracts. No DocuSign needed. Type or draw signatures.", changeFrequency: "monthly", priority: 0.75 },
  { path: "/features/contracts", title: "AI Contract Generator", description: "Generate 15 types of freelance contracts with AI. NDAs, SOWs, retainer agreements, and more.", changeFrequency: "monthly", priority: 0.75 },
  { path: "/features/client-portal", title: "Client Portal for Freelancers", description: "Branded client portals with files, invoices, chat, and project updates. White-label on Pro.", changeFrequency: "monthly", priority: 0.75 },
  { path: "/features/invoicing", title: "Freelance Invoicing with Stripe Payment Links", description: "Create invoices, recurring billing, and Stripe payment links. Connected to your proposals and clients.", changeFrequency: "monthly", priority: 0.75 },

  // Vertical landing pages
  { path: "/for/designers", title: "Proposal Software for Designers", description: "AI proposals, contracts, and client portals built for freelance designers and creative professionals.", changeFrequency: "monthly", priority: 0.7 },
  { path: "/for/web-developers", title: "Proposal Software for Web Developers", description: "Win more dev projects with AI-generated proposals, milestone billing, and scope-of-work contracts.", changeFrequency: "monthly", priority: 0.7 },
  { path: "/for/consultants", title: "Proposal Software for Consultants", description: "Professional proposals and SOWs for independent consultants. AI-generated, e-sign ready.", changeFrequency: "monthly", priority: 0.7 },
  { path: "/for/copywriters", title: "Proposal Software for Copywriters", description: "Pitch faster with AI proposals tailored for copywriters, content strategists, and writers.", changeFrequency: "monthly", priority: 0.7 },
  { path: "/for/small-agencies", title: "Proposal to Paid Project for Small Agencies", description: "One link takes a small agency from proposal to signature to payment. Then projects, time tracking and a client portal. Free plan, Business plan for up to 5 team members.", keywords: ["proposal software for agencies", "small agency client portal"], changeFrequency: "monthly", priority: 0.8 },
  { path: "/for/marketing-agencies", title: "Proposal Software for Marketing Agencies", description: "Proposals, contracts, and client portals for small marketing agencies and freelancers.", changeFrequency: "monthly", priority: 0.7 },
  { path: "/for/video-production", title: "Proposal Software for Video Production", description: "AI proposals with milestone schedules for videographers and production freelancers.", changeFrequency: "monthly", priority: 0.7 },

  // Blog
  { path: "/blog", title: "Freelance Business Blog", description: "Guides on writing proposals, pricing projects, following up with clients, and closing more freelance deals.", changeFrequency: "weekly", priority: 0.8 },
  { path: "/blog/better-proposals-vs-signtoship-web-agencies", title: "Better Proposals vs SignToShip for Web Agencies", description: "Better Proposals vs SignToShip for small web agencies: 2026 prices, AI drafting, deposits and care plans, plus where Better Proposals wins.", keywords: ["Better Proposals vs SignToShip", "Better Proposals alternative", "Better Proposals pricing 2026"], changeFrequency: "monthly", priority: 0.8 },
  { path: "/blog/dubsado-vs-signtoship-solo-designers", title: "Dubsado vs SignToShip for Solo Designers", description: "Dubsado vs SignToShip for solo designers: 2026 prices, proposals, contracts, deposits and setup, plus where Dubsado is the better choice.", keywords: ["Dubsado vs SignToShip", "Dubsado alternative for designers", "Dubsado pricing 2026"], changeFrequency: "monthly", priority: 0.8 },
  { path: "/blog/how-to-write-a-freelance-proposal", title: "How to Write a Freelance Proposal That Wins", description: "Step-by-step guide to writing proposals that close deals — structure, tone, pricing, and psychology.", changeFrequency: "monthly", priority: 0.75 },
  { path: "/blog/how-to-price-freelance-projects", title: "How to Price Freelance Projects", description: "Hourly vs project-based vs value pricing. How to present rates clients respect.", changeFrequency: "monthly", priority: 0.75 },
  { path: "/blog/how-to-follow-up-on-a-proposal", title: "How to Follow Up on a Proposal", description: "Timing, templates, and strategy for following up without being annoying.", changeFrequency: "monthly", priority: 0.75 },
  { path: "/blog/freelance-proposal-examples", title: "7 Freelance Proposal Examples", description: "Real proposal breakdowns for web dev, design, copywriting, and consulting — with annotations.", changeFrequency: "monthly", priority: 0.75 },
  { path: "/blog/best-ai-proposal-writers", title: "13 Best AI Proposal Writers in 2026 (Compared)", description: "13 AI proposal writers compared, from ChatGPT and Claude to Proposify, PandaDoc, HoneyBook and SignToShip, with who each one suits best.", keywords: ["best AI proposal writer", "AI proposal generator comparison"], changeFrequency: "monthly", priority: 0.9 },
  { path: "/blog/best-ai-proposal-generators", title: "11 Best AI Proposal Generators in 2026", description: "11 AI proposal generators by niche, including freelance, graphic design, web design, copywriting and UI/UX. Each one opens its own generator.", keywords: ["best AI proposal generator", "freelance proposal generator"], changeFrequency: "monthly", priority: 0.9 },
  { path: "/generate/library", title: "Generate a Proposal", description: "Public SignToShip generators for the document you need to send. Proposal, quote, estimate, and retainer tools.", changeFrequency: "weekly", priority: 0.85 },
  { path: "/generate/proposal", title: "Proposal Generators", description: "Browse every SignToShip proposal generator by niche. Paste a brief and send a scoped proposal, quote, estimate, or retainer.", changeFrequency: "weekly", priority: 0.9 },
  ...GENERATORS.map((generator) => ({
    path: `/ai-generators/${generator.slug}`,
    title: generator.seoTitle,
    description: generator.seoDescription,
    changeFrequency: "monthly" as const,
    priority: 0.8,
  })),
  ...GUIDES.map((guide) => ({
    path: `/guides/${guide.slug}`,
    title: guide.seoTitle,
    description: guide.seoDescription,
    changeFrequency: "monthly" as const,
    priority: 0.7,
    lastModified: guide.dateIso,
  })),
];

const SEO_BY_PATH = Object.fromEntries(SEO_PAGES.map((p) => [p.path, p]));

export const BLOG_FEED_PATH = "/blog/feed.xml";

/** For pages reached by a private link (proposals, contracts, portals, forms): never list them in search. */
export const PRIVATE_LINK_METADATA: Metadata = { robots: { index: false, follow: false, noarchive: true } };

export function getPageMetadata(path: string): Metadata {
  const page = SEO_BY_PATH[path];
  if (!page) {
    return { title: APP_NAME };
  }

  const url = `${APP_URL}${page.path === "/" ? "" : page.path}`;

  return {
    title: page.title,
    description: page.description,
    keywords: page.keywords,
    alternates: {
      canonical: url,
      ...(page.path === "/blog" ? { types: { "application/rss+xml": `${APP_URL}${BLOG_FEED_PATH}` } } : {}),
    },
    openGraph: {
      type: page.path.startsWith("/blog/") || page.path.startsWith("/guides/") ? "article" : "website",
      url,
      title: `${page.title} | ${APP_NAME}`,
      description: page.description,
      siteName: APP_NAME,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `${page.title} | ${APP_NAME}`,
      description: page.description,
      images: [OG_IMAGE.url],
    },
  };
}

/** Utility pages that should not be indexed or listed in the sitemap. */
const NOINDEX_PATHS = new Set(["/sign-in", "/sign-up"]);

const latestDate = (dates: string[]) => dates.reduce((a, b) => (a > b ? a : b));

/** Last-changed dates that come from content data: each post, and the two index pages that list it. */
const CONTENT_DATES: Record<string, string> = {
  ...Object.fromEntries(BLOG_POSTS.map((post) => [`/blog/${post.slug}`, post.dateIso])),
  "/blog": latestDate(BLOG_POSTS.map((post) => post.dateIso)),
  "/guides": latestDate(GUIDES.map((guide) => guide.dateIso)),
};

const lastModifiedOf = (page: SeoPage) => page.lastModified ?? CONTENT_DATES[page.path];

export function getSitemapEntries() {
  const pages: SeoPage[] = [
    ...SEO_PAGES,
    ...PROPOSAL_TOOLS.filter(isIndexableProposalTool).map((tool) => ({
      path: tool.path,
      title: tool.seoTitle,
      description: tool.seoDescription,
      changeFrequency: "monthly" as const,
      priority: 0.64,
    })),
  ];
  // lastModified is sent only for pages with a real recorded date. Stamping every URL with the
  // generation time teaches search engines to ignore the field.
  return pages.filter((page) => !NOINDEX_PATHS.has(page.path)).map((page) => ({
    url: `${APP_URL}${page.path === "/" ? "" : page.path}`,
    changeFrequency: page.changeFrequency ?? "monthly",
    priority: page.priority ?? 0.5,
    ...(lastModifiedOf(page) ? { lastModified: lastModifiedOf(page) } : {}),
  }));
}
