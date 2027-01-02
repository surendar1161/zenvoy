# CLAUDE.md — Long-Term Project Memory

Persistent context for this repo. Claude Code auto-loads this file each session. Keep it accurate; update when architecture or conventions change. (Last reviewed: 2026-11-09.)

## What this is

**DealPilot** (repo folder `zenvoy`, npm name `@dealpilot/app`, live at https://dealpilot.co.in) — an AI-powered proposal, contract, and client-work platform for freelancers and small agencies. Flow: generate a proposal/contract with AI → edit in a rich editor → send via web link → client views/e-signs/pays → project, invoicing, time tracking, client portal.

## Repo layout (monorepo, but the ROOT is the real app)

| Path | Status | Notes |
|---|---|---|
| `app/`, `components/`, `lib/`, `middleware.ts` | **Active** | Next.js 14 App Router app at repo root, deployed on Vercel |
| `supabase/` | **Active** | `migrations.sql` (base) + `update-01…26-*.sql` applied manually in order in Supabase SQL editor |
| `native/` | Active (untracked/new) | Capacitor Android/iOS thin shells around the live site; not part of Vercel build. `npm run native:*` |
| `tests/` | Active | Vitest integration tests (01–10) hitting Supabase; `tests/README.md` |
| `scripts/` | Active | `seed-demo.ts`, `open-directory-listings.mjs` (SEO directory submissions) |
| `frontend/`, `backend/` | **Legacy** | Old Vite + Supabase Edge Functions version described in `README.md`. Don't extend. |
| `mobile/` | Prototype | Expo app; superseded by `native/` |
| `packages/shared` | Minor | Shared types |
| Root `*_COMPLETE.md`, `FIXES_APPLIED.md`, `UX_AUDIT_REPORT.md`, etc. | Historical | Past implementation reports; reference only |

## Stack

- Next.js 14 (App Router), React 18, TypeScript (strict-ish; `tsconfig.tsbuildinfo` is committed and churns — don't hand-edit)
- UI: Ant Design 6 + Tailwind 3; design system "Calm Flight" (`lib/design-tokens.ts`, `lib/theme.ts`, `components/site/*`, `components/ui`)
- Editor: TipTap 3 (`components/RichEditor.tsx`, `DocumentEditor.tsx`)
- Backend: Supabase (Postgres, Auth, RLS) via `@supabase/ssr`; clients in `lib/supabase/`
- AI: `lib/ai-client.ts` — OpenAI `gpt-4o` primary (raw fetch, if `OPENAI_API_KEY` set), falls back to Anthropic (`claude-opus-4-6`)
- Billing: **Chargebee** (primary; `lib/chargebee.ts`, `app/api/chargebee/*`) with Stripe for client payment links/milestones (`create-payment-link`, `stripe-webhook`)
- Email: `lib/email.ts`, `lib/email-templates.ts`; PDF: `lib/pdf/`; Analytics: Vercel Analytics + `lib/analytics.ts`
- Tests: Vitest (`npm test`). Install uses `--legacy-peer-deps` (see `vercel.json`).
- Vercel crons: `/api/cron/recurring-invoices` (06:00), `/api/cron/proposal-follow-ups` (07:00)

## Commands

```bash
npm run dev            # next dev
npm run build / start
npm run lint
npm test               # vitest run (needs real Supabase env in .env.test)
npm run seed:demo      # demo data
npm run listings       # SEO directory listings helper
npm run native:sync | native:android | native:ios
```

## Environment variables (see `.env.local.example`)

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, (`OPENAI_API_KEY` optional), `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `CHARGEBEE_*` (site, API key, plan price-point IDs, webhook password; Product Catalog 2.0 only), `NEXT_PUBLIC_APP_URL`, `GOOGLE_SITE_VERIFICATION`. Never commit `.env*` secrets.

## App architecture

Route groups under `app/`:
- `(public)` — marketing/SEO: home, `pricing`, `features/*`, `for/<niche>`, `alternative/<competitor>` (bonsai, honeybook, pandadoc, proposify), `compare`, `blog/*`, `guides/[slug]`, `ai-generators/[slug]`, `proposal-templates`, `free-proposal-maker`, `ai-proposal-generator`, `freelance-crm`, **`generate/{proposal,library}`** (public, no-login proposal tool)
- `(auth)` — sign-in/up, forgot/reset password; `auth/callback`
- `(dashboard)` — freelancer app: dashboard, proposals, contracts, clients, projects, pipeline, invoices, expenses, time-tracking, capacity, automations, bookings, templates, content-library, brand, portals, analytics, website-analyzer, subscription, settings, generate
- `(client)/my-portal`, `portal/[token]` — client-facing portal
- `proposal/[id]`, `contract/[id]` — public client view/sign pages; `editor/{proposal,contract}/[id]` — editors
- `api/*` — route handlers: generate-proposal/contract/section-content, regenerate-section, parse-job-post, analyze-website, sign-document, accept-document, track-view, pdf, portal/*, bookings, automations, notifications, usage, lead-magnet, cron/*, chargebee/*, stripe-webhook, seed/delete-demo, unsubscribe

`middleware.ts`: Supabase session check; **role split** — freelancer-only route list (`FREELANCER_ONLY`) redirects clients to `/my-portal`; unauthenticated users go to sign-in. Skips auth entirely if Supabase URL is a placeholder. `/generate/library` and `/generate/proposal*` are explicitly public (the `/generate` prefix is otherwise freelancer-only) — keep that exception when editing.

Key `lib/` modules: `plans.ts` (Free 5 proposals/2 contracts; Pro $12/mo ($9 yearly), Business $29/mo, 5 seats), `usage.ts`/`trial.ts` (limits & trial), `generators.ts`/`guides.ts`/`blog.ts`/`proposal-catalog.ts` (programmatic SEO content data), `templates*.ts`, `contract-types.ts` (15 contract types), `automations/` (engine, actions, templates), `recurring.ts` (recurring invoices), `sanitize.ts` + `isomorphic-dompurify` (sanitize all user/AI HTML), `brand.ts` (brand kit; localStorage key `dealpilot_brand`).

## SEO subsystem (heavy recent focus)

`lib/seo.ts` (page metadata + sitemap source), `lib/json-ld.ts` (schema.org), `lib/directory-listings.ts` (G2/Capterra/PH `SAME_AS` profiles), `app/sitemap.ts`, `app/robots.txt/route.ts`, `app/llms.txt/route.ts`, `app/agents.md`. When adding a public page: add it to `lib/seo.ts` page list/sitemap, add JSON-LD, add to `llms.txt`, and link from Footer/Nav as appropriate. Programmatic pages are driven by data files (`proposal-catalog.ts` → `ProposalToolPage.tsx`; `generators.ts` → `GeneratorLanding.tsx`; `guides.ts` → `GuideArticle.tsx`; `blog.ts` → `BlogArticle.tsx`).

## Domain rules worth remembering

- **Signed contracts are immutable**: editor blocks edits UI-side; DB trigger in `update-24`. Late edits to sent proposals are tracked (`update-25`: `last_edited_at`, `edit_count`, `edited_after_sent`). Tests 08/09 cover this and handle DBs with/without those migrations.
- **Chrome extension hand-off (2027-01-02).** The extension (separate repo folder `~/Documents/signtoship-chrome-extension`) opens `/from-extension#<base64url JSON>`. That route handler loads no analytics or ad tags on purpose, moves the text to `sessionStorage` and goes to `/generate` (`lib/extension-handoff.ts`, read once by `ProposalFormSimple`). Never move the text to a query string, and never turn the route into a page: the root layout's Google and Vercel tags would receive clients' text, which breaks the store's Limited Use rules and the `/privacy` text. Tests: `tests/50-extension-handoff.test.ts`.
- Free plan lacks e-signatures, analytics/tracking, password protection, expiry, content library, **on paper only** (`lib/plans.ts`). As of 2026-11-16 the sign/accept API routes (`app/api/sign-document`, `app/api/accept-document`) have no plan check, and a client signed a proposal sent from a Free account in a live test. Only the monthly proposal and contract counts are enforced in code. Interim decision: do not start enforcing e-signature gating without a pricing decision, because it would stop clients from signing deals that are already out. Either enforce it deliberately or change the Free plan text.
- **Client portal = secret link, served by a token API (2026-11-16).** `/portal/[token]` is public by link: the page loads through `GET /api/portal/data?token=` and sends messages through `POST /api/portal/message` (`lib/portal-server.ts` uses the service-role key and fails closed with 503 if `SUPABASE_SERVICE_ROLE_KEY` is missing). The portal tables must be closed to anonymous visitors. `update-07-roles.sql` was meant to do that but was found not applied in production on 2026-12-29 (`profiles.role` does not exist there either); `supabase/update-37-close-public-data-rules.sql` does it, and must run only after the app code that uses `/api/public-document` is live. **Never re-add a public read policy** (`USING (TRUE)`): it would let anyone list every portal through the anon API. New server code for the portal must go through `lib/portal-server.ts` and must not return `user_id`, `client_email` or `storage_path`. New messages reach the client by polling (8 s), not realtime. `/api/portal/contracts` and `/api/portal/proposals` use the same helper too: they match the portal's client by exact, case-insensitive name, because no `client_id` column links portals, proposals or contracts (two clients with one name under one freelancer would see each other's items). Known gaps: `/api/portal/upload` still falls back to the anon key when the service-role key is missing (it returns 404 instead of failing loudly), and the realtime freelancer side is unchanged. `app/(auth)/sign-up` still has no client-role or invite path, so a signed-in client account defaults to the freelancer role (`/my-portal` is only for role `client`).
- **Client view of proposals and contracts = server only (2026-12-29).** `/proposal/[id]` and `/contract/[id]` load through `POST /api/public-document` (`lib/public-document.ts` holds the list of public fields and checks expiry and password). Signing and accepting use the service-role key and return 503 without it. **Never add a public read or update policy on `proposals` or `contracts`**: it exposes every row to every visitor and to every signed-in account, because the dashboard lists rely on row-level security and do not filter by `user_id`.
- **API sign-in for the mobile app (2027-01-02, branch `feature/mobile-api`).** `requireAuth` accepts the website cookie or an `Authorization: Bearer` token and returns `{ user, db, error }`. Use that `db` in any route the app calls: `createClient()` from `lib/supabase/server` only knows the cookie, so with a token it returns no rows. `update-39-protect-plan-and-trial.sql` stops users changing their own plan or trial date; plans are written only with the service role. Monthly limits are checked when AI writes a document (`lib/plan-limit.ts`); saving one without AI is not limited. Limit messages must not contain prices or links (app store rules); the website adds its upgrade hint in `lib/generation-error.ts`. Tests: `tests/51-mobile-api.test.ts`.
- **Custom fields for projects and tasks (2026-11-16).** Definitions live in `custom_field_definitions` (per user, `entity` is `project` or `task`; types text, number, date, dropdown, checkbox). Values live in the `custom_fields` jsonb column on `projects` and `tasks`, keyed by definition id. Shared logic is in `lib/custom-fields.ts` (pure, unit tested), data access in `lib/use-custom-fields.ts`, UI in `components/custom-fields/`. Free plan = 3 fields per type, enforced by the database trigger `enforce_custom_field_limit` (pro, business and trial users are unlimited); `customFieldsPerType` in `lib/plans.ts` only drives the messages. Deleting a definition strips its values via a trigger. **Custom field values are private to the owner: client-facing code must never `select("*")` on `projects` or `tasks`** (the client portal selects explicit columns). Not built yet: filtering or sorting by field, multi-select and URL types, showing fields in the client portal, time tracking or exports.
- **Invoice advance and bank details (`supabase/update-36-invoice-advance-bank-details.sql`, apply before deploying).** Saved details live in `profiles.invoice_details` (edited in Settings → Payments) and are copied to `invoices.payment_details` when an invoice is created, so later edits never change old invoices. `invoices.amount_paid` is the advance; always use `balanceDue` / `amountCollected` from `lib/invoice-payments.ts` instead of `total` for money owed or received. Never return these columns from a client-facing API. Tests: `tests/43-invoice-payments.test.ts`.
- **Affiliate program, in-house (2026-12-12, branch `feature/partner-program`).** Builds on the referral code (`lib/referrals.ts`, `dp_ref` cookie, 60 days, last click wins; an account keeps one referrer for life). Rules and pure logic live in `lib/affiliates.ts` (25% of each payment excluding tax, for 12 months from the first payment, 30-day hold, a refund reverses only what its own payment earned, matched on Chargebee `refunded_txn_id`, and never takes a customer's total below zero, payout minimum USD 50 / INR 4,000, currencies never mixed); `/partners` shows the same numbers from those constants. Only `approved` affiliates earn: users apply on `/referrals` (`POST /api/affiliates/apply`), the owner approves and records payouts on `/admin/affiliates` (`/api/admin/affiliates`, gated by the `ADMIN_EMAILS` env var, fails closed with 404). Commission rows are written by the Chargebee webhook on `payment_succeeded` / `payment_refunded`, idempotent on the transaction id. The webhook returns 401 in production unless `CHARGEBEE_WEBHOOK_PASSWORD` is set (Chargebee basic auth, empty username). Tables in `supabase/update-33-affiliate-program.sql` (needs `update-31-referrals.sql` first); users can only read their own rows. Payouts are manual (PayPal or Wise), not automated. Tests: `tests/24-referrals.test.ts`, `tests/30-affiliates.test.ts`.
- **Notification emails (2027-01-02).** `lib/email.ts` sends through Resend; templates are in `lib/email-templates.ts` and must pass everything a person typed through `escapeHtml`. Always `await` `sendNotificationEmail` and `executeAutomations` in routes: the server can stop once the response is returned. Insert the in-app notification before sending, because sending marks it `email_sent`. A new email type needs a column in `notification_preferences` and an entry in `lib/unsubscribe-types.ts`; without one its unsubscribe link turns off all emails. Portal clients opt out through `client_portals.client_emails_enabled` (update-38). `/api/portal/notify` is only for the signed-in portal owner. Proposal reminders need `proposals.sent_at`, set when the status is changed to Sent. Tests: `tests/49-notification-emails.test.ts`.
- Supabase schema changes = add a new numbered `supabase/update-NN-*.sql`; they are applied by hand, not by a migration runner (update-27 was applied through the Supabase connection with the owner's approval).

## Git / workflow notes

- Branch `main`; commit style is sentence-style summaries of outcome (e.g. "Ship the SEO pages and schema…") alongside older `feat:` prefixes.
- At time of writing, uncommitted work: SEO/GEO changes (`llms.txt`, `robots.txt`, `seo.ts`, `json-ld.ts`, `blog.ts`, Footer, middleware), new `app/(public)/generate/`, `blog/best-ai-proposal-generators/`, `ProposalToolPage.tsx`, `lib/proposal-catalog.ts`, and `native/`.
- Don't commit/push unless asked.

## Known gotchas

- Many root-level `.md` status reports are stale narrative, not specs; trust the code.
- `README.md` describes the legacy Vite/`frontend` setup, not the current Next.js app.
- AI model IDs in `lib/ai-client.ts` (`gpt-4o`, `claude-opus-4-6`) are hard-coded; update there if models change.
- Tests are integration tests needing live Supabase credentials — they'll fail without `.env.test`.
