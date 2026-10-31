# Implementation workflow

## Before coding

1. Read repository guidance, the closest equivalent feature, API contracts, model/schema definitions, tests, and project scripts.
2. Locate all consumers and entry points for the affected use case.
3. Write down a one-line flow: `entry point → API adapter → service/use case → repository → database`.
4. Identify security invariants, transaction needs, compatibility constraints, and missing tests.

## When adding a feature

- Add or update frontend code only to call the approved API contract and render results.
- Add endpoint/controller/resolver validation and authorization at the API boundary.
- Put the actual rule or workflow in a named service/use case.
- Implement persistence in the repository/data adapter.
- Add schema migrations and database constraints only when the data model requires them.
- Wire dependencies using existing project conventions; do not create a second service container or duplicate database client.
- Test each layer at the right level: service unit tests, API integration tests, and repository/database integration tests where appropriate.

## When fixing a bug

- Reproduce or identify the failing invariant before editing.
- Fix the authoritative layer; avoid adding a frontend-only workaround for a backend correctness/security issue.
- Add a regression test at the layer where the bug lives and, where possible, an end-to-end contract test.

## Before finishing

- Inspect the full diff and run available checks from the actual package/build manifests.
- Verify that forbidden dependencies were not introduced.
- Report exact check commands and outcomes. Clearly label skipped checks and blockers.
