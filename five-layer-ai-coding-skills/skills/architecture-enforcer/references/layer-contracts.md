# Five-layer contracts

## 1. Frontend

Owns rendering, interaction, presentation state, accessibility, client-side UX validation, and calling approved API contracts. Client-side validation is not a substitute for server validation. The frontend must not import server-only code, ORM models that pull in persistence infrastructure, database drivers, or database clients for application reads/writes.

## 2. API layer

Owns the transport boundary: route/controller/resolver/handler/server adapter, authentication/authorization enforcement at the boundary, schema validation, request-to-service mapping, response serialization, status codes, and transport-level error mapping. It must delegate to business services. It must not own domain workflows or query the database directly.

## 3. Business services

Owns use cases, domain rules, invariants, workflow orchestration, and application-level transaction coordination. It should operate on domain/application types and approved abstractions. It must not depend on UI modules or the HTTP framework's request/response objects. It should not run raw SQL or invoke ORM/database-driver operations directly.

## 4. Data access layer

Owns repositories/DAOs/query objects, SQL and ORM queries, persistence mappings, database-specific behavior, and persistence error translation. It implements the interfaces required by services (or the repository's existing approved equivalent). It should not know about HTTP, UI, or route responses.

## 5. Database

Owns persisted state, schema, constraints, indexes, transactions, migration history, and access privileges. Migrations and schema tooling are infrastructure, not normal request handlers. Prefer database constraints for integrity properties that must hold under concurrency.

## Direction and exceptions

The canonical direction is `Frontend → API → Services → Data Access → Database`. Data and responses can return through the caller chain, but that does not permit an access shortcut. Prefer dependency inversion for services that need repositories: services depend on a repository contract; infrastructure wires the concrete repository implementation. This preserves logical boundaries even if the language's import direction is framework-specific.

Framework features must be classified by responsibility. For example, a server action is an API adapter if it receives a client-triggered command; it must validate and call a service. A background worker is an entry point; it must call a service. Neither should contain persistence queries inline.

Allowed exceptions must be explicit and minimal: schema migrations, controlled seed/fixture code, health/readiness probes, one-time maintenance scripts, infrastructure initialization, and observability instrumentation. Prefer separate modules and narrow allowlists over broad exceptions.
