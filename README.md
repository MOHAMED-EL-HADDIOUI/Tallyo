# Tallyo — AI quote-to-cash for trade contractors

Turn a contractor's voice note, photos and measurements into an itemized, correctly
priced estimate in minutes, then carry it through **proposal → acceptance → deposit →
invoice → payment**.

Full product plan: [`tallyo-project-plan.md`](./tallyo-project-plan.md).
Architecture rules: [`AGENTS.md`](./AGENTS.md) (five-layer, enforced by `tests/architecture.test.ts`).

## Architecture (five layers, one-way dependencies)

```
Frontend (src/app pages, src/components)
   │  approved API clients only: src/lib/api/server.ts (SSR) · src/lib/api/client.ts (browser) · server actions
   ▼
API (src/app/api routes, "use server" action files, src/lib/api)
   │  zod validation + auth at the boundary, delegates to services
   ▼
Business services (src/lib/services)  — pricing math, workflows, AI-draft orchestration
   │  repository calls only
   ▼
Data access layer (src/lib/dal)  — all Supabase queries, server-only
   │
   ▼
Database (supabase/migrations)  — schema, RLS, triggers, storage policies
```

- Money is **integer cents** everywhere (`src/lib/services/pricing.ts`, unit-tested).
- Multi-tenancy: `account_id` on every row + Postgres **RLS** (isolation enforced by the DB).
- The AI **never outputs prices** — it returns catalog IDs only; code looks up prices and
  rejects any ID not in the account's price book (prompt-injection defense).
- Public proposal pages use an unguessable 192-bit token via the **secret-key** client,
  and return only public-safe fields.

## Stack

Next.js 15 (App Router, TS, Tailwind v4) · Supabase (Postgres/Auth/Storage) ·
Anthropic Claude API (structured tool output) · Zod · Stripe (optional) · Vitest · GitHub Actions.

## Quick start (free tiers)

```bash
# 1. prerequisites: Node 24+, npm, git; accounts on github.com, vercel.com, supabase.com
cp .env.example .env.local   # fill in values

# 2. install + verify
npm install
npm test                     # unit + architecture tests
npm run typecheck
npm run build
npm run dev                  # http://localhost:3000

# 3. database — create two free Supabase projects: tallyo-dev and tallyo-prod
npx supabase login
npx supabase link --project-ref <DEV_PROJECT_REF>
npx supabase db push         # applies supabase/migrations/0001_init.sql
# (for prod: link <PROD_PROJECT_REF> and db push again)

# 4. auth — Supabase dashboard -> Authentication -> Providers: enable Email (magic link)
#    URL Configuration: Site URL = your domain (or *.vercel.app URL),
#    Redirect URLs: http://localhost:3000/**, https://yourdomain.com/**, https://*-<team>.vercel.app/**

# 5. deploy — push to a private GitHub repo, import in Vercel, set env vars
#    (Preview uses tallyo-dev, Production uses tallyo-prod)
```

## Free-tier reality check (verified October 2026 — re-check before launch)

| Item | Vercel Hobby | Supabase Free |
|---|---|---|
| Commercial use | **not allowed** → Pro $20/mo at first revenue | allowed |
| DB / storage / egress | — | 500 MB / 1 GB / 5 GB |
| Projects | many | **2 active** (tallyo-dev, tallyo-prod) |
| Inactivity | — | **paused after 7 days** (daily cron keep-alive in dev only) |
| Backups | — | **none automatic** (see `.github/workflows/backup.yml`) |
| Cron | once/day max | pg_cron available |

Expected infra cost once you have revenue: **~$45/mo** (Vercel Pro $20 + Supabase Pro $25) — one $49 customer covers it.

## Useful commands

```bash
npm run dev                                  # local dev
npm test                                     # vitest (unit + architecture guard)
npm run typecheck                            # tsc --noEmit
npm run lint                                 # next lint
npm run build                                # production build
npx supabase start                           # local Supabase stack (Docker)
npx supabase db push                         # apply migrations to the linked project
npx supabase migration new <name>            # new migration
NODE_OPTIONS="--conditions=react-server" npx tsx scripts/e2e-local.ts   # full E2E on local stack
npm run evals                                # AI golden-set evals (needs evals/golden.jsonl + API key)
# stripe listen --forward-to localhost:3000/api/webhooks/stripe   # local webhook testing
```

## Security checklist (see plan §11.1)

- [x] RLS on every table (`supabase/migrations/0001_init.sql`) · [ ] Supabase Advisors clean (manual: dashboard → Advisors)
- [x] `SUPABASE_SECRET_KEY` server-only (never in client bundles)
- [x] `auth.getUser()` on every authenticated route/action
- [x] Zod validation on all inputs; AI output validated + ID allow-listed
- [x] Proposal route: 192-bit token, expiry, in-memory rate limiting (`src/lib/api/ratelimit.ts`), no internal fields
- [x] Stripe webhook: signature verified, idempotent (`stripe_payment_intent_id` unique), metadata/account check
- [x] Stripe Connect Express onboarding (Settings, owner/admin); deposits enabled only with connected account
- [x] Security headers incl. CSP in `next.config.ts`; private storage bucket + signed URLs
- [x] Per-account AI quota (`AI_DAILY_LIMIT_PER_ACCOUNT`) + API burst limit
- [x] Dependabot (`.github/dependabot.yml`) + `npm audit` in CI · [ ] 2FA on GitHub/Vercel/Supabase/Stripe/registrar (manual, per account)
- [x] PWA: `public/manifest.webmanifest` + icons + `public/sw.js`; unsent estimate drafts persist in localStorage (`NewEstimateForm`)
- [x] Sentry wired (`@sentry/nextjs`, env-gated DSN; source maps only with `SENTRY_AUTH_TOKEN`) · [ ] set DSN in env (manual)

## Testing RLS isolation (before any customer data)

Run `supabase/tests/rls_isolation.sql` in the SQL editor with two real user UUIDs —
account B must return 0 rows for account A.

Fully automated alternative (local stack, two real tenants, full quote-to-cash flow):

```bash
npx supabase start                 # Docker; applies supabase/migrations automatically
npx supabase status                # copy the local keys into .env.local
NODE_OPTIONS="--conditions=react-server" npx tsx scripts/e2e-local.ts
```

`scripts/e2e-local.ts` signs up two users, creates two accounts, and asserts:
totals math (subtotal/tax/total/deposit), send-blocked-until-priced, draft lock after
send, public proposal view (token lookup, no tenant fields leaked), **RLS isolation**
(B reads 0 of A's rows, B's insert/update into A fails), public accept → invoice,
manual payment → paid, idempotent accept, decline flow, audit trail, keep-alive ping.
The AI-draft check runs only when a real `ANTHROPIC_API_KEY` is present.

## Name & domain check (RDAP/npm, 2026-10-31 — re-verify before buying)

| Asset | Status |
|---|---|
| tallyo.com | **TAKEN** — registered 2010-11-08, expires 2027-11-08 (RDAP) |
| tallyo.app / tallyo.dev | **TAKEN** (RDAP active) |
| tallyo.io | **AVAILABLE** (RDAP 404) |
| get-tallyo.com / trytallyo.com | **AVAILABLE** (RDAP 404) |
| npm package `tallyo` | **AVAILABLE** (registry 404) |
| USPTO/WIPO trademark "TALLYO" | **NOT checked here** — run TESS/Brand DB search manually; note proximity to "Tally" accounting software (Tally Solutions) |

## Not in v1

Scheduling/dispatch, payroll, job costing, subcontractor billing, native apps,
QuickBooks sync (months 4–6), multi-language UI, marketplace. In-app deposits are
optional (Stripe Connect); v1 ships with manual "mark as paid".

## Legal

`/legal/terms`, `/legal/privacy`, `/legal/ai-disclaimer` are placeholders — have a
lawyer review them before taking payment.
