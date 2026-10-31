<!-- BEGIN FIVE-LAYER ARCHITECTURE RULES (managed by five-layer-ai-coding-skills) -->
## Mandatory five-layer architecture rules for AI coding agents

For every code change, preserve and enforce this dependency direction:

`Frontend → API → Business Services → Data Access Layer → Database`.

- **Frontend:** UI and presentation state only. Communicate through approved API clients. Never connect to the application database or import server-only persistence modules.
- **API:** Transport, authentication/authorization, request validation, service invocation, and response mapping. Do not contain substantial business rules or execute database queries directly. Do not bypass services by calling repositories directly.
- **Business Services:** Authoritative business rules and use cases. Keep them independent of frontend code and HTTP transport details. Invoke data-access interfaces; do not issue SQL or use ORM/database drivers directly.
- **Data Access Layer:** The sole normal application boundary for database reads/writes. Encapsulate repositories, query construction, persistence mapping, and persistence-specific error translation.
- **Database:** Schema, constraints, transactions, migrations, persistence, and operational controls. Application layers must not bypass the data-access layer.

Apply these rules to all entry points, not only HTTP routes: server actions, GraphQL/RPC, workers, queues, scheduled jobs, webhooks, admin operations, and CLI commands. Classify code by its responsibility, not just its folder name.

Before editing, inspect repository instructions, manifests, nearby patterns, and the real call path. Trace relevant flows end to end, including authorization, validation, persistence, errors, and transactions. Preserve existing behavior and API contracts unless a change is necessary and documented.

Do not invent folders, frameworks, or abstractions just to make the structure look layered. Adapt to the project's actual stack, but repair confirmed boundary violations. Keep legitimate exceptions narrow and documented (for example, migrations, health checks, or database-specific infrastructure). Exceptions must not become a general bypass.

Add or update tests for business behavior and layer boundaries. Run relevant tests, lint, type checks, builds, and architecture checks that are available. Never claim a check passed unless it was actually run successfully. If a check cannot run, state why and mark it UNKNOWN.

Security requirements: validate untrusted inputs on the server, enforce authorization server-side, prevent unsafe query construction, avoid secrets in source control, protect sensitive fields, handle transactions correctly, and never run destructive production data operations without explicit authorization.

When the user asks for an audit, use evidence-based statuses: PASS only with concrete evidence or a successful relevant check; FAIL for a confirmed violation; UNKNOWN when evidence or execution is incomplete; NOT APPLICABLE only with a documented reason. Include file paths, line references where available, commands executed, actual results, fixes made, and remaining risks.
<!-- END FIVE-LAYER ARCHITECTURE RULES (managed by five-layer-ai-coding-skills) -->
