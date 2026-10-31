# Five-Layer AI Coding Skills

A portable skill pack for AI coding agents. It helps coding agents **follow, audit, and safely repair** this architecture:

```text
Frontend → API → Business Services → Data Access Layer → Database
```

The pack is stack-aware: agents must discover the project's actual framework, directory structure, ORM, database, test commands, and entry points rather than inventing conventions.

## What's included

- `skills/architecture-enforcer/` — for everyday feature work, bug fixes, and new code.
- `skills/architecture-audit/` — for evidence-based compliance audits.
- `skills/layered-architecture-refactor/` — for safe, behavior-preserving repairs.
- `AGENTS.md` — persistent project-wide architecture instructions to merge into the target repository's `AGENTS.md`.
- `scripts/install-skills.ps1` — installs the skills into common project-level agent directories and merges the persistent rules block into `AGENTS.md`.

## Install on Windows

1. Extract this pack into a temporary folder or into the target repository.
2. Open PowerShell at the pack's folder.
3. Run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\install-skills.ps1 -TargetRepo "C:\path\to\your\repo"
```

If the pack is already extracted inside the repository, use:

```powershell
.\scripts\install-skills.ps1 -TargetRepo (Get-Location).Path
```

The installer copies the same skill folders to these supported project-level locations:

- `.agents/skills/` — Codex and other Agent Skills-compatible tools.
- `.claude/skills/` — Claude Code and compatible tools.
- `.opencode/skills/` — OpenCode.
- `.github/skills/` — GitHub Copilot Agent Skills.

The installer will not overwrite a skill folder with the same name unless `-Force` is supplied. It creates a backup of `AGENTS.md` before updating it. If you already have an `AGENTS.md`, the installer adds/updates only its managed rules block and preserves the rest of the file.

## Use the skills

The agents can select them automatically based on their descriptions. You can also invoke them explicitly, where supported:

- `architecture-enforcer` — apply the boundaries while implementing a feature.
- `architecture-audit` — audit the repository and report verified evidence.
- `layered-architecture-refactor` — fix identified violations safely.

Example request:

> Implement user notifications. Follow the five-layer architecture skill. Trace the current flow first, put business rules in services, put all persistence in the data-access layer, add tests, and report commands actually executed.

## Architecture policy

The allowed dependency flow is `Frontend → API → Business Services → Data Access → Database`. A request's response travels back through the normal application flow; that does not authorize bypassing layers for reads or writes.

Framework features such as server actions, server components, GraphQL resolvers, RPC handlers, workers, webhooks, and CLI commands must be classified by responsibility. A server action or job that is an application entry point must still delegate through the business layer. Record legitimate infrastructure exceptions narrowly.

The skills are instructions and workflows, not a formal proof of compliance. Enforcement should be backed by project-specific architecture tests, static analysis, and CI checks wherever feasible. The audit must distinguish verified PASS, confirmed FAIL, and UNKNOWN.

## Manual installation

Copy each folder from `skills/` into one or more of the agent skill roots listed above. For Codex, `.agents/skills/` is the recommended repository location. Merge the managed section from this pack's `AGENTS.md` into your repository's `AGENTS.md` if you want the rules to apply to every coding task, not only when a skill is selected.
