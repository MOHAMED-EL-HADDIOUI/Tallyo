# AGENTS.md — Tallyo

This repo already has strong agent context in `CLAUDE.md` and `README.md`. Read them plus `package.json`, `.env.example`, and `tests/architecture.test.ts` before changing architecture-sensitive code.

## Commands (verified)
- `npm run dev` — Next.js dev server
- `npm test` — `vitest run` (`src/**/*.test.ts`, `tests/**/*.test.ts`, node env)
- `npx vitest run src/lib/services/pricing.test.ts` / `npx vitest run -t "computeTotals"` — focused tests
- `npm run lint` / `npm run typecheck` / `npm run build` — CI order in `.github/workflows/ci.yml`: `npm audit --audit-level=high` → lint → typecheck → test → build
- `npm run evals` — AI golden-set evals (`evals/run.ts`; needs eval data + `ANTHROPIC_API_KEY`)
- Supabase: `npx supabase start` (local, Docker), `npx supabase link --project-ref <REF> && npx supabase db push`, `npx supabase migration new <name>`
- Full local E2E (2 tenants, RLS isolation): `NODE_OPTIONS="--conditions=react-server" npx tsx scripts/e2e-local.ts` (needs local Supabase running/keys)

## Five-layer architecture (mandatory, enforced)
`tests/architecture.test.ts` enforces one-way dependencies:
1. **Frontend**: `src/app/**/page|layout.tsx`, `src/components` — use approved API clients only.
2. **API**: `src/app/api/**`, server actions, `src/lib/api` — zod validation + auth at boundary; delegate to services.
3. **Services**: `src/lib/services` — business rules/workflows; call repos only.
4. **DAL**: `src/lib/dal` (`server-only`) — all Supabase queries.
5. **Database**: `supabase/migrations`, `supabase/tests` — schema/RLS/policies/triggers.

Rules that matter in practice:
- SSR pages/layouts import `src/lib/api/server.ts`; client components import `src/lib/api/client.ts`. Never import services/DAL from frontend.
- API routes/actions use services only. Auth: `requireUser()` / `requireAccount()` in `src/lib/api/context.ts` (`auth.getUser()`; do not trust cookies alone). `src/middleware.ts` only refreshes session cookie.
- DAL repos start with `import "server-only"`. Secret-key admin client `src/lib/dal/supabase/admin.ts` is for public proposal token lookup only.
- Shared DTOs/zod schemas live in `src/lib/contracts.ts` (browser-safe). Errors: `src/lib/api/errors.ts`, `src/lib/services/errors.ts`, `src/lib/dal/errors.ts`.

## Domain/operational gotchas
- **Money is integer cents everywhere** (`src/lib/services/pricing.ts`).
- **Multi-tenancy**: `account_id` on every row + Postgres RLS. RLS isolation is covered by `supabase/tests/rls_isolation.sql` and `scripts/e2e-local.ts`; run isolation checks before handling customer data.
- **AI never outputs prices**: draft returns catalog/price-book IDs only; allow-list IDs against the account catalog and reject unknown IDs (`src/lib/services/aiDraft.service.ts` + `aiDraftMapper.ts`).
- **Public proposals**: `/p/[token]` uses 192-bit token, expiry, rate limiting (`src/lib/api/ratelimit.ts`), and returns only public-safe fields.
- **Secrets**: never commit secrets. `SUPABASE_SECRET_KEY` and `CRON_SECRET` are server-only; `.env.local` is gitignored. Build/CI use dummy public Supabase env vars when needed.
- **Free-tier constraints**: Vercel Hobby is non-commercial; Supabase Free has 2 projects, pauses after 7 idle days, and has no automatic backups. Keep `GET /api/cron/keepalive` working (`vercel.json`, daily). Weekly encrypted backup workflow: `.github/workflows/backup.yml` (needs `SUPABASE_DB_URL` session-pooler + `BACKUP_PASSPHRASE`).
- **Stripe webhook** must verify signature and remain idempotent. Optional integrations (Stripe, Resend, PostHog) have env-gated behavior per `.env.example`.

## Working conventions
- `@/*` → `src/*`. Add business behavior in service + repo, expose via API layer, and add/update vitest tests. Prefer `npm test && npm run typecheck && npm run lint` before finishing.
- `five-layer-ai-coding-skills/` contains the matching skill pack; `CLAUDE.md` mirrors key guidance. Do not create proactive docs/commits unless requested.
