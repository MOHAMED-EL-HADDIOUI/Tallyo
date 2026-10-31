---
name: architecture-enforcer
description: Apply and preserve the five-layer architecture during everyday AI coding work, including features, bug fixes, API changes, authentication, persistence, integrations, and refactors. Use before writing or changing application code.
compatibility: Works with repository-aware coding agents that support the Agent Skills SKILL.md format.
---

# Architecture Enforcer

You implement code within the repository's real architecture while enforcing these five logical layers:

`Frontend → API → Business Services → Data Access Layer → Database`.

Treat this as a dependency rule, not a folder-naming convention. Read `references/layer-contracts.md` and `references/implementation-workflow.md` before making non-trivial changes.

## Mandatory workflow

1. **Discover first.** Read `AGENTS.md`, `CLAUDE.md` when present, project docs, manifests, CI files, and nearby code. Identify framework, runtime, entry points, database/ORM, tests, existing architecture rules, and actual layer locations. Never assume a stack or invent paths.
2. **Trace the affected feature.** Follow the current call chain from entry point through business logic and persistence. Search for other entry points that perform the same operation, including server actions, webhooks, background jobs, scheduled tasks, GraphQL/RPC, admin tools, and CLI commands.
3. **Assign responsibilities.** Put UI/presentation in the frontend; HTTP/RPC parsing and request validation in the API adapter; business rules in services/use cases; persistence queries and mappings in the data-access layer; schema and integrity guarantees in the database.
4. **Respect one-way dependencies.** Frontend calls an approved API interface. API adapters call business services. Services depend on repository/data-access interfaces or the existing approved abstraction. Repository implementations use database clients. Do not bypass a layer just to reduce lines of code.
5. **Keep contracts explicit.** Validate untrusted inputs at the server boundary. Use typed DTOs or equivalent request/response contracts. Avoid leaking ORM/database records or sensitive fields directly into public responses. Keep error translation and authorization consistent with the existing design.
6. **Preserve security and integrity.** Enforce authorization on the server, including object/tenant scope where applicable. Use safe query parameters or ORM-safe builders. Keep multi-step writes atomic when the use case requires it. Do not expose server-only secrets or modules to client code.
7. **Add verification.** Add/update tests at the appropriate layer. Include architecture tests or static rules when the change reveals a reusable boundary risk. Run relevant tests, lint, type checks, builds, and migration validation that are available.
8. **Review the diff.** Look for layer bypasses, duplicate business rules, accidental API/schema changes, dead code, unsafe logging, unrelated edits, and tests that only mock away the behavior being claimed.
9. **Report honestly.** State files changed, tests and commands actually executed, pass/fail results, and anything unverified. Never claim unrun checks passed.

## Non-negotiable boundaries

- Frontend: no database drivers, ORM clients, raw SQL, or direct database SDK access for application persistence.
- API: no direct database queries and no direct repository calls that skip the business-service layer.
- Business services: no raw SQL, database drivers, ORM persistence calls, frontend dependencies, or transport-specific request/response dependencies unless a clearly justified framework adapter requires them.
- Data access: sole normal application location for database CRUD/query code; no dependency on frontend or transport controllers.
- Database: versioned schema/migrations and appropriate integrity constraints; no application-level dependency direction back into code layers.

The normal rule applies equally to jobs and other non-HTTP entry points. An entry point must invoke the service layer rather than perform database work inline.

## Exceptions

Do not classify schema migrations, narrowly scoped readiness/health checks, observability infrastructure, test fixtures, or database initialization as violations automatically. Verify their purpose, keep exceptions isolated, and document why they are necessary. Do not let an exception become a back door for normal application queries.

If the existing architecture violates a rule, do not continue the violation simply for consistency. Make the smallest safe repair if it is within the task's scope; otherwise report the specific violation and recommended next step. Do not perform broad architectural rewrites unless requested or needed to safely complete the task.

## Completion checklist

- [ ] Affected call paths were traced.
- [ ] Each responsibility lives in the proper layer.
- [ ] No forbidden import or database-access shortcut was introduced.
- [ ] Validation, authorization, error handling, and transaction semantics remain correct.
- [ ] Tests cover changed behavior and relevant layer boundaries.
- [ ] Relevant checks were run and actual results reported.
- [ ] Remaining exceptions and unknowns are explicit.
