# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Tallyo

AI quote-to-cash for trade contractors: voice note/photos/measurements → AI-drafted itemized estimate → proposal → acceptance → deposit → invoice → payment. Next.js 15 (App Router, TS, Tailwind v4) on Vercel + Supabase (Postgres/Auth/Storage) + Anthropic Claude API + optional Stripe. Full plan: `tallyo-project-plan.md`; user-facing docs: `README.md`.

**Mandatory architecture rules live in `AGENTS.md`** (five-layer, one-way dependencies) — read it first; it is enforced by `tests/architecture.test.ts`. The `five-layer-ai-coding-skills/` folder contains the matching skill pack (enforcer/audit/refactor).

## Commands

```bash
cp .env.example .env.local && npm install   # setup (Node 24+)
npm run dev                                  # dev server, http://localhost:3000
npm test                                     # vitest: unit tests + architecture guard
npx vitest run src/lib/services/pricing.test.ts   # single test file
npx vitest run -t "computeTotals"            # single test by name
npm run typecheck                            # tsc --noEmit
npm run lint                                 # next lint
npm run build                                # production build
npm run evals                                # AI golden-set evals (needs evals/golden.jsonl + ANTHROPIC_API_KEY)

# Database (two free Supabase projects: tallyo-dev, tallyo-prod)
npx supabase start                           # local stack (Docker); applies migrations
npx supabase link --project-ref <REF> && npx supabase db push
npx supabase migration new <name>
NODE_OPTIONS="--conditions=react-server" npx tsx scripts/e2e-local.ts   # full E2E on local stack (2 tenants, RLS isolation)
# stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

CI (`.github/workflows/ci.yml`) runs lint → typecheck → test → build on every push/PR; `backup.yml` does a weekly encrypted pg_dump (Supabase Free has no backups).

## Architecture (five layers, one-way deps — see AGENTS.md)

```
Frontend   src/app/**/page|layout.tsx, src/components        → approved API clients only
API        src/app/api/**, "use server" actions, src/lib/api → zod validation + auth, delegates to services
Services   src/lib/services                                  → business rules; repos only
DAL        src/lib/dal (server-only)                         → all Supabase queries
Database   supabase/migrations, supabase/tests                → schema, RLS, policies, triggers
```

Concrete rules that fall out of this:

- Pages/layouts import `src/lib/api/server.ts` (SSR views) — never services or DAL. Client components import `src/lib/api/client.ts` (fetch wrappers) — never anything server-only.
- Server actions and API routes import services only; auth via `requireUser()` / `requireAccount()` in `src/lib/api/context.ts` (`auth.getUser()`, never trust the cookie alone). Middleware (`src/middleware.ts`) only refreshes the session cookie.
- Services call `src/lib/dal/*.repo.ts`; every DAL repo starts with `import "server-only"`. The secret-key admin client (`src/lib/dal/supabase/admin.ts`) is for the public proposal token lookup only.
- Shared DTOs + zod schemas: `src/lib/contracts.ts` (importable from the browser). Errors: `src/lib/api/errors.ts`, `src/lib/services/errors.ts`, `src/lib/dal/errors.ts`.
- Money is integer cents everywhere (`src/lib/services/pricing.ts`, unit-tested).
- Multi-tenancy: `account_id` on every row + Postgres RLS; isolation test: `supabase/tests/rls_isolation.sql` and `scripts/e2e-local.ts`.
- The AI never outputs prices — it returns price-book IDs only, allow-listed against the account's catalog (`src/lib/services/aiDraft.service.ts` + `aiDraftMapper.ts`).
- Public proposals: `/p/[token]` with 192-bit token, expiry, public-safe fields only.

## Conventions

- Path alias `@/*` → `src/*`. Tests colocate as `*.test.ts` (vitest, node env; includes `tests/**`).
- New business behavior: add/adjust service + repo, expose via API layer, add a vitest test; run `npm test && npm run typecheck && npm run lint` before finishing.
- Never commit secrets: `SUPABASE_SECRET_KEY` is server-only; `.env.local` is gitignored.
- Free-tier constraints that gate launch (Vercel Hobby = non-commercial only; Supabase Free pauses after 7 idle days, 2 projects max, no backups — see README "Free-tier reality check"): keep `/api/cron/keepalive` (daily, `vercel.json`) working in dev.
