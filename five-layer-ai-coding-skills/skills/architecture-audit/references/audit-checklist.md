# Audit checklist

## Discovery
- [ ] Read repository instructions, docs, manifests, lockfiles, CI workflows, and build/test configuration.
- [ ] Identify all app packages and all entry points.
- [ ] Identify database drivers, ORM/data SDKs, connection initialization, migrations, and seed/maintenance scripts.
- [ ] Locate existing architecture tests, lint rules, dependency boundaries, and exceptions.

## Layer-by-layer
- [ ] Frontend uses approved API clients; no direct persistence access or server-only imports.
- [ ] API validates requests and enforces relevant access control; delegates to services; no direct DB calls or repository bypass.
- [ ] Business services own authoritative business rules; no raw SQL/ORM/driver usage; no UI/HTTP transport coupling.
- [ ] Data access encapsulates normal persistence operations and does not import presentation/transport controllers.
- [ ] Database schemas and migrations are versioned; integrity constraints and transactions suit the domain.

## Entry points and data flow
- [ ] HTTP REST endpoints.
- [ ] GraphQL/RPC handlers.
- [ ] Server actions and server components that execute commands.
- [ ] Workers, queues, scheduled tasks, event consumers, and webhooks.
- [ ] Admin paths, CLI commands, scripts, and integration callbacks.
- [ ] Authentication, authorization, object scope, and tenant scope.
- [ ] Multi-step writes and transaction boundaries.

## Evidence and verification
- [ ] Every finding has source path and line(s) where available.
- [ ] Search matches were followed to verify actual execution paths.
- [ ] Tests/static checks were actually run, or marked UNKNOWN with reason.
- [ ] Legitimate exceptions are narrowly scoped and documented.
- [ ] Secret values are redacted from output.
- [ ] Risk severity is justified; architecture violations are not automatically called exploits.
- [ ] Audit records the scope and limitations of the review.
