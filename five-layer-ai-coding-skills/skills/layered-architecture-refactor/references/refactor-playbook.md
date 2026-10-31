# Safe refactoring playbook

## API handler contains database logic

1. Preserve route/auth/validation behavior.
2. Define or reuse a service use case that expresses the operation.
3. Move business decisions into the service and persistence queries into the data-access implementation.
4. Make the handler map request → validated service input → service result → response.
5. Test success, invalid input, forbidden access, not-found behavior, and persistence failure.

## Service uses ORM/raw SQL directly

1. Identify what is domain logic versus persistence mechanics.
2. Move query construction and record mapping to a repository/data adapter.
3. Prefer an existing repository interface. Add an interface only if it serves dependency inversion, substitution, testing, or a consistent project convention.
4. Wire the implementation in the existing composition root/container.
5. Test service rules independently; test the repository against an isolated database when feasible.

## Frontend accesses the database directly

1. Establish the intended server/API contract and confirm the operation's authorization requirements.
2. Add a server-side API adapter and service path.
3. Move persistence to the data-access layer.
4. Replace frontend direct persistence calls with the API client.
5. Remove exposed privileged credentials and prevent database packages from entering client bundles.
6. Add tests for authorization and client/server boundary enforcement.

## Business logic is duplicated across layers

1. Identify one authoritative rule and all copies.
2. Put the rule in the business service/domain layer.
3. Keep lightweight client validation only for UX; the server remains authoritative.
4. Replace copies with shared contracts or calls rather than cross-layer imports that violate direction.
5. Add tests proving consistent behavior.

## Transaction or consistency issue

1. Define the required atomicity and isolation behavior.
2. Coordinate the transaction from the service/use-case boundary through a supported unit-of-work or repository abstraction.
3. Keep actual DB transaction mechanics in the data-access/infrastructure layer as required by the stack.
4. Verify rollback, partial failure, retries, and concurrency assumptions against an isolated database where feasible.

## Exit criteria

- The original violation is no longer present in the affected path.
- Behavior and API contracts are preserved or explicitly migrated.
- Tests fail when the old bypass is reintroduced where feasible.
- All relevant verification results and remaining limitations are documented.
