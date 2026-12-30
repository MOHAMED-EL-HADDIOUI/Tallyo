<div align="center">

  <img src="public/icon.svg" width="88" height="88" alt="Tallyo app icon" />

  <h1>Tallyo</h1>
  <p><strong>From job-site notes to paid invoices — with your price book in control.</strong></p>
  <p>AI-assisted estimating and quote-to-cash workflows for independent trade contractors.</p>

  [![CI](https://github.com/MOHAMED-EL-HADDIOUI/Tallyo/actions/workflows/ci.yml/badge.svg)](https://github.com/MOHAMED-EL-HADDIOUI/Tallyo/actions/workflows/ci.yml)
  ![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs)
  ![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
  ![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
  ![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3FCF8E?logo=supabase&logoColor=white)

  **Price-book-backed AI drafts** · **Multi-tenant RLS** · **Public proposals** · **Optional Stripe deposits**

</div>

---

## Spend less time writing quotes. Spend more time doing the work.

For a small trade business, the job does not end when the work is finished. Someone still has to turn site notes into line items, check quantities and prices, prepare a proposal, follow up, issue an invoice, and record payment.

**Tallyo connects those steps in one contractor workspace.** It helps turn typed or dictated job notes into an editable estimate draft, uses the contractor's own price book for pricing, and carries approved estimates through customer proposals, invoices, and payment records.

> **The principle:** AI can help organize the job. Your catalog and your review remain in control of the money.

## The quote-to-cash workflow

    Job-site notes
          |
          v
    Typed notes or browser dictation
          |
          v
    AI extracts draft line items
          |
          v
    Match approved price-book IDs
          |
          v
    Application looks up prices and computes totals
          |
          v
    Contractor reviews quantities and totals
          |
          v
    Customer proposal link
          |
       +--+-----------------+
       |                    |
       v                    v
    Customer accepts    Optional Stripe deposit
       |                    |
       +---------+----------+
                 v
             Invoice
                 |
                 v
           Payment record

Photos and documents can be attached to an estimate as job context. In the current implementation, the AI draft call receives text notes and a filtered list of price-book item IDs/names/units — photo contents are not sent to the model.

## What is in the workspace

| Area | Capability |
| --- | --- |
| **Customers** | Keep customer contact and job details alongside estimates. |
| **Price book** | Maintain account-specific items, units, and prices; import catalog items from CSV. |
| **Estimate builder** | Create editable line items with quantities, tax, deposits, and calculated totals. |
| **AI drafting** | Extract structured draft lines, assumptions, and follow-up questions from typed or dictated notes. |
| **Job attachments** | Upload photos and PDF files to an estimate. |
| **Customer proposals** | Send a branded, tokenized public link for review, acceptance, or decline. |
| **Invoices & payments** | Convert accepted work into invoices and track manual or Stripe-backed payments. |
| **Business settings** | Manage account details, trade, currency, tax defaults, deposit percentage, and Stripe Connect onboarding. |

Browser dictation uses the Web Speech API where supported; typed notes remain available as the fallback. It is not a server-side audio transcription pipeline.

## AI with a pricing boundary

The AI's job is to structure the contractor's notes — **not to decide what the work costs**.

1. The service loads up to 150 active price-book items for the account (the current MVP pre-filter is a bounded name-ordered list).
2. Claude receives the note text and the permitted item IDs, names, and units.
3. The response is parsed against a strict Zod schema.
4. The mapper accepts only IDs from the supplied price-book allowlist.
5. The application looks up unit prices and computes subtotal, tax, total, and deposit amounts in code.
6. Missing measurements or unpriced lines remain visible for contractor review; an estimate cannot be sent while required prices are missing.

This keeps model-generated text separate from authoritative pricing. The contractor should verify the scope, quantities, units, assumptions, tax treatment, and final amount before sending a proposal.

### Money-safe calculations

All monetary values are stored and calculated in **integer cents**. Pricing helpers are pure, unit-tested functions; they do not ask the LLM to calculate totals.

## Architecture

Tallyo uses a five-layer design with one-way dependencies:

    Frontend
      Next.js App Router · pages · components
                |
                v
    API boundary
      Route handlers · Server Actions · Zod · auth
                |
                v
    Business services
      Pricing · estimates · proposals · payments · AI draft
                |
                v
    Data access layer
      Server-only repositories · Supabase clients
                |
                v
    Supabase
      PostgreSQL · Auth · Storage · RLS · migrations

The architecture is enforced by automated tests in **tests/architecture.test.ts**. Business services call repository functions; Supabase queries are centralized in the data-access layer.

## Technology

| Layer | Technologies |
| --- | --- |
| Application | Next.js 15 App Router · React 19 · TypeScript · Tailwind CSS 4 |
| Data & identity | Supabase PostgreSQL · Supabase Auth · Supabase Storage |
| AI | Anthropic Claude API · structured tool output · Zod validation |
| Payments | Stripe Connect Express · Checkout · signed webhooks (optional) |
| Quality | Vitest · TypeScript · ESLint |
| Operations | Vercel configuration · GitHub Actions · Sentry (env-gated) |

## Run locally

### Prerequisites

- Node.js 24 or later.
- npm.
- Docker, if using the local Supabase stack.
- A Supabase project for hosted development, or the Supabase CLI for local development.

### Install

    npm ci

### Configure environment

Copy the template and set the values you use:

    cp .env.example .env.local

| Variable | Purpose |
| --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Supabase project URL |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Browser-safe Supabase publishable key (or legacy anon key) |
| SUPABASE_SECRET_KEY | Server-only privileged key; never expose to the browser |
| NEXT_PUBLIC_APP_URL | Canonical app URL |
| CRON_SECRET | Secret used to authenticate scheduled keep-alive calls |
| ANTHROPIC_API_KEY | Enables AI estimate drafting |
| LLM_MODEL | Optional Anthropic model override |
| AI_DAILY_LIMIT_PER_ACCOUNT | Per-account AI request budget |
| STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET | Optional Stripe payments and Connect |
| RESEND_API_KEY | Optional outbound email provider |
| SENTRY_DSN | Optional server-side error reporting |

Do not commit .env.local, service-role/secret keys, webhook secrets, or real customer data.

### Option A — local Supabase

    npx supabase start
    npx supabase status

The local Supabase stack applies the repository migrations. Copy the local URL and keys reported by supabase status into .env.local, then start Next.js:

    npm run dev

### Option B — hosted Supabase project

    npx supabase login
    npx supabase link --project-ref YOUR_PROJECT_REF
    npx supabase db push
    npm run dev

Use separate Supabase projects for preview and production. Review the migration and storage policies before applying them to an environment containing real customer records.

### Useful commands

    npm run dev          # local Next.js app
    npm test             # Vitest unit + architecture tests
    npm run typecheck    # TypeScript validation
    npm run lint         # ESLint / Next lint script
    npm run build        # production build
    npm run evals        # AI golden-set evaluation harness

### Local end-to-end flow

With Docker and local Supabase running, populate .env.local with the local URL, publishable key, and secret key, then run:

    NODE_OPTIONS="--conditions=react-server" npx tsx scripts/e2e-local.ts

The script creates two local users/accounts and exercises estimate math, blocked sending for unpriced lines, proposal access, account isolation, acceptance, invoice creation, and payment-related flows. The AI draft check runs only when a valid Anthropic API key is configured.

## Security and tenant isolation

Security controls implemented in the codebase include:

- Account membership and role checks at authenticated boundaries.
- PostgreSQL Row-Level Security policies for tenant data.
- Server-only Supabase secret-key usage.
- Zod validation for request and model output boundaries.
- AI price-item ID allowlisting; model output cannot supply authoritative prices.
- Public proposal tokens with high-entropy, unguessable values and a restricted public response shape.
- Stripe webhook signature verification, metadata/account checks, and idempotent payment-intent recording.
- Security headers including CSP, private storage with signed URLs, and per-account AI quotas.
- Automated dependency audit in GitHub Actions.

**Latest README-triggered CI result (30 December 2026):** the workflow stopped at `npm audit --audit-level=high`, which reported 15 advisories (2 critical and 13 moderate), including a Vite development-server advisory. Lint, typecheck, Vitest, and the production build were skipped after the audit failure. Some findings are in development-tool dependencies; inspect the complete dependency paths and remediate deliberately rather than applying breaking upgrades blindly.

Run the documented two-account RLS integration check before using customer data. Database policies should be reviewed in the target Supabase project, not inferred only from local tests.

## Product and release boundaries

Tallyo is an early-stage product implementation, not a claim of a fully launched commercial service.

- **AI draft scope:** text notes are used; attached photo contents are not yet part of the AI extraction input. The current catalog pre-filter is limited to 150 active items and is not semantic retrieval.
- **Payments:** online deposits require Stripe configuration, a connected Express account, and an account eligible to accept charges. Manual payment recording remains available.
- **Email:** without a configured email provider, optional email sending is logged to the server console.
- **Legal:** the Terms, Privacy, and AI Disclaimer pages are placeholders and require legal review before customer onboarding or payment collection.
- **Operations:** verify backups, Supabase Advisors, production RLS, domain/auth redirects, monitoring DSNs, and deployment secrets in the actual environment before launch.
- **Commercial hosting:** verify the current hosting-provider plan and payment-provider availability for the business jurisdiction before selecting a paid deployment setup.

For the broader product rationale, scope, and roadmap, see [tallyo-project-plan.md](tallyo-project-plan.md).

## Contributing

1. Create a focused branch from main.
2. Preserve the five-layer dependency direction.
3. Keep monetary calculations in integer cents.
4. Add tests for pricing, RLS boundaries, public proposal exposure, and payment idempotency when changing those paths.
5. Run npm test, npm run typecheck, npm run lint, and npm run build.

Never commit credentials, customer records, job photos, payment details, or production exports.

---

<div align="center">

**Tallyo** — clear estimates, confident proposals, and a cleaner path to getting paid.

</div>
