import { NextResponse } from "next/server";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://dealpilot.co.in";

export async function GET() {
  const body = `# SignToShip

> AI proposal and contract software for freelancers. Generate proposals with AI, collect e-signatures, send Stripe payment links, and manage clients in one place.

## Product

- Website: ${APP_URL}
- Pricing: ${APP_URL}/pricing
- Sign up (free): ${APP_URL}/sign-up
- Privacy Policy: ${APP_URL}/privacy
- Terms of Service: ${APP_URL}/terms
- Delete your account: ${APP_URL}/delete-account

## Key pages

- AI Proposal Generator: ${APP_URL}/ai-proposal-generator
- AI Generators hub: ${APP_URL}/ai-generators
- Generate library: ${APP_URL}/generate/library
- Proposal generators: ${APP_URL}/generate/proposal
- Freelance proposal generator: ${APP_URL}/generate/proposal/freelance-proposal
- 11 best AI proposal generators: ${APP_URL}/blog/best-ai-proposal-generators
- Graphic design proposal generator: ${APP_URL}/ai-generators/graphic-design-proposal
- Free Proposal Maker: ${APP_URL}/free-proposal-maker
- For small agencies: ${APP_URL}/for/small-agencies
- Proposal Software Comparison: ${APP_URL}/compare/proposal-software
- Best AI proposal writers (2026): ${APP_URL}/blog/best-ai-proposal-writers
- Better Proposals vs SignToShip for small web agencies: ${APP_URL}/blog/better-proposals-vs-signtoship-web-agencies
- Dubsado vs SignToShip for solo designers: ${APP_URL}/blog/dubsado-vs-signtoship-solo-designers
- Guides: ${APP_URL}/guides
- Blog: ${APP_URL}/blog
- Blog RSS feed: ${APP_URL}/blog/feed.xml

## Alternatives

- Proposify Alternative: ${APP_URL}/alternative/proposify
- PandaDoc Alternative: ${APP_URL}/alternative/pandadoc
- HoneyBook Alternative: ${APP_URL}/alternative/honeybook
- Bonsai Alternative: ${APP_URL}/alternative/bonsai
- Rocketlane Alternative (for small teams): ${APP_URL}/alternative/rocketlane

## Features

- E-signatures: ${APP_URL}/features/e-signatures
- AI Contracts: ${APP_URL}/features/contracts
- Client Portal: ${APP_URL}/features/client-portal
- Invoicing: ${APP_URL}/features/invoicing

## Plans

- Free: 5 proposals/month, 2 contracts/month
- Pro: $12/mo — unlimited proposals, e-signatures, analytics, client portals
- Business: $29/mo — everything in Pro + up to 5 team members

## Contact

Built for freelancers, consultants, designers, developers, and agencies.
`;

  return new NextResponse(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
