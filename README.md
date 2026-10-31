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
npm run evals                                # AI golden-set evals (needs evals/golden.jsonl + API key)
# stripe listen --forward-to localhost:3000/api/webhooks/stripe   # local webhook testing
```

## Security checklist (see plan §11.1)

- [ ] RLS on every table; Supabase Advisors clean
- [ ] `SUPABASE_SECRET_KEY` server-only (never in client bundles)
- [ ] `auth.getUser()` on every authenticated route/action
- [ ] Zod validation on all inputs; AI output validated + ID allow-listed
- [ ] Proposal route: 192-bit token, expiry, rate limiting, no internal fields
- [ ] Stripe webhook: signature verified, idempotent (`stripe_payment_intent_id` unique)
- [ ] Security headers in `next.config.ts`; private storage bucket + signed URLs
- [ ] Per-account AI quota (`AI_DAILY_LIMIT_PER_ACCOUNT`)
- [ ] 2FA on GitHub/Vercel/Supabase/Stripe/registrar; Dependabot + `npm audit` in CI

## Testing RLS isolation (before any customer data)

Run `supabase/tests/rls_isolation.sql` in the SQL editor with two real user UUIDs —
account B must return 0 rows for account A.

## Not in v1

Scheduling/dispatch, payroll, job costing, subcontractor billing, native apps,
QuickBooks sync (months 4–6), multi-language UI, marketplace. In-app deposits are
optional (Stripe Connect); v1 ships with manual "mark as paid".

## Legal

`/legal/terms`, `/legal/privacy`, `/legal/ai-disclaimer` are placeholders — have a
lawyer review them before taking payment.
