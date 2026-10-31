---
name: layered-architecture-refactor
description: Safely repair confirmed violations of Frontend → API → Business Services → Data Access Layer → Database while preserving behavior. Use when asked to fix architecture findings, move business logic out of controllers, centralize persistence, or refactor layer boundaries.
compatibility: Works with repository-aware coding agents that support the Agent Skills SKILL.md format.
---

# Layered Architecture Refactor

Use this skill after an audit or when a concrete boundary violation is identified. Read `references/refactor-playbook.md` first. Prefer minimal, test-backed changes over broad rewrites.

## Required sequence

1. **Confirm the violation.** Read the relevant implementation, callers, tests, schema, API contracts, DI/bootstrap code, and the audit evidence. If it is not actually a violation, explain why and update the audit rather than refactoring blindly.
2. **Define the target flow.** State the intended path: `entry point → API adapter → business service → repository/data access → database`.
3. **Identify contracts and invariants.** Capture input/output types, authorization rules, error behavior, transaction boundaries, ordering, pagination, side effects, and backwards compatibility.
4. **Refactor by responsibility.** Move only the misplaced responsibility. A route/controller should validate and delegate; services should own business logic; repositories should own persistence queries; the composition root should wire dependencies.
5. **Preserve behavior.** Retain public contracts unless change is required. If contracts change, update callers, documentation, versioning expectations, and tests in the same change.
6. **Add regression protection.** Add unit tests for service rules, API integration tests for delegation/authorization, repository integration tests for persistence, and architecture tests that prevent the bypass from returning.
7. **Verify.** Run relevant lint, type checking, tests, builds, and database/migration validation against isolated environments. Review the diff for accidental scope expansion.
8. **Report.** Map each fixed finding to the changed files and passing checks. Mark blocked/unrun verification clearly.

## Required safety constraints

- Never perform destructive production database operations.
- Do not rewrite schema or migrations solely for stylistic reasons.
- Do not create unnecessary abstraction layers if existing interfaces already serve the purpose.
- Do not make repositories call services to compensate for inverted dependencies; instead use dependency inversion and composition-root wiring.
- Do not hide exceptions or make the compliance report green by weakening rules without justification.
- Do not add a broad allowlist to silence architecture checks. Exceptions must be narrow and documented.
- Do not claim the system is fully compliant based on one fixed code path; re-run the relevant audit/checks.
