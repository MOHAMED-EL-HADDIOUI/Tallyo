---
name: architecture-audit
description: Audit an existing repository for compliance with Frontend → API → Business Services → Data Access Layer → Database. Use when asked to verify architecture, inspect boundaries, find direct database access, assess compliance, or create an architecture report.
compatibility: Works with repository-aware coding agents that support the Agent Skills SKILL.md format.
---

# Five-Layer Architecture Audit

Perform an evidence-based audit of the real code. Read `references/audit-checklist.md` and `references/report-template.md` before finalizing the report.

## Operating rules

- Start with repository discovery; never infer architecture from folder names alone.
- Do not change source code during an audit unless the user explicitly asks you to fix issues as well.
- Inspect actual imports, call chains, database-client usage, and entry points; text search alone is evidence for investigation, not proof.
- Include background jobs, event handlers, webhooks, server actions, GraphQL/RPC, admin operations, scheduled tasks, and CLI commands.
- Do not connect to production systems or run destructive commands. Prefer static analysis and isolated test environments.
- Do not expose secrets in a report. If a secret is found, report the file and secret category with the value redacted.
- Report PASS only with source evidence or a successful relevant check. Use FAIL for a confirmed violation, UNKNOWN for incomplete evidence/unavailable checks, and NOT APPLICABLE only with a reason.

## Audit workflow

1. **Inventory:** determine languages, frameworks, entry points, database/ORM, migrations, dependency injection, tests, CI, and architecture configuration.
2. **Map layers:** map actual directories/modules and note ambiguous areas. Do not force a folder structure onto a different but valid implementation.
3. **Inventory database access:** locate database initialization, drivers, ORM imports, SQL strings, query builders, repositories, direct SDK usage, and persistence from scripts/workers.
4. **Trace representative flows:** at minimum one read, one write, one protected operation, and one complex workflow if present. Expand scope where initial findings indicate other paths.
5. **Check forbidden dependencies:** frontend→database, API→database, API→repository bypassing services, service→database driver/raw query, data access→API/frontend, and circular dependency risks.
6. **Check adjacent correctness:** validation, authorization, response mapping, transaction boundaries, migrations, integrity constraints, secret/config hygiene, and error propagation.
7. **Verify:** run appropriate existing static checks, architecture tests, unit/integration tests, or builds where feasible. Do not invent commands.
8. **Write findings:** each finding needs an ID, severity, file/line evidence, why it violates a contract, impact, recommended fix, and test to prevent regression.
9. **Summarize:** separate confirmed findings from concerns and unknowns. Include scope limitations and exact commands/results.

## Severity

- **P0 Critical:** exposed credentials, severe unauthorized data access, likely destructive corruption, or critical injection exploit.
- **P1 High:** confirmed critical boundary bypass, authorization gap, unsafe persistence flow, or transaction failure with material data/security impact.
- **P2 Medium:** business logic in the wrong layer, repeated persistence shortcuts, high coupling, inconsistent contracts, or missing important guardrails.
- **P3 Low:** maintainability issues and low-risk structural inconsistencies.

A boundary violation is not automatically a security vulnerability. State architectural and security impact separately and do not overstate risk.

## Required deliverables

Produce `docs/architecture/architecture-audit.md` and `docs/architecture/architecture-compliance-matrix.md` unless the user specifies another location. Do not overwrite existing documentation without reviewing it. Use the provided template as a starting point, adapt to the project, and reference real files/lines. If the user requests audit-only, leave source code unchanged.
