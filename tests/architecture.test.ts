import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Architecture guard for the five-layer rule:
 *   Frontend -> API -> Business Services -> Data Access Layer -> Database
 * Enforced on DIRECT imports (transitive server-only code in server components
 * is contained by the `server-only` package at bundle time).
 */

const SRC = join(fileURLToPath(new URL(".", import.meta.url)), "..", "src");

function* walk(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) yield* walk(full);
    else if (/\.(ts|tsx)$/.test(entry) && !entry.endsWith(".test.ts")) yield full;
  }
}

const files = [...walk(SRC)].map((f) => ({ path: f, rel: relative(SRC, f), content: readFileSync(f, "utf8") }));

// A DAL import that is NOT a supabase client factory (transport/auth infra) and
// NOT the shared DalError class (a type, not data access). Repos are the real
// data-access boundary and must never be imported outside the DAL/services.
const REPO_IMPORT = /@\/lib\/dal\/(?!supabase[\\/]|errors)/;

const isClientComponent = (f: (typeof files)[number]) => /["']use client["']/.test(f.content);
const isServerAction = (f: (typeof files)[number]) => /["']use server["']/.test(f.content);
const isApiRoute = (f: (typeof files)[number]) => f.rel.includes(`${join("app", "api")}`);
const isPage = (f: (typeof files)[number]) => /\.(page|layout)\.tsx$/.test(f.rel);
const inDir = (prefix: string) => (f: (typeof files)[number]) => f.rel.startsWith(prefix);

describe("five-layer architecture", () => {
  it("client components never import server layers (dal repos, services, server api, next/headers)", () => {
    const bad = files.filter(
      (f) =>
        isClientComponent(f) &&
        (REPO_IMPORT.test(f.content) ||
          /@\/lib\/services\//.test(f.content) ||
          /@\/lib\/api\/server/.test(f.content) ||
          /server-only/.test(f.content) ||
          /next\/headers/.test(f.content))
    );
    expect(bad.map((f) => f.rel)).toEqual([]);
  });

  it("pages/layouts (frontend) never import services or dal repos directly", () => {
    const bad = files.filter(
      (f) => isPage(f) && !isClientComponent(f) && (REPO_IMPORT.test(f.content) || /@\/lib\/services\//.test(f.content))
    );
    expect(bad.map((f) => f.rel)).toEqual([]);
  });

  it("API entry points (routes, server actions, lib/api) never import dal repos", () => {
    const bad = files.filter(
      (f) =>
        (isApiRoute(f) || isServerAction(f) || inDir(join("lib", "api"))(f)) &&
        REPO_IMPORT.test(f.content)
    );
    expect(bad.map((f) => f.rel)).toEqual([]);
  });

  it("business services never import frontend, API or transport modules", () => {
    const bad = files.filter(
      (f) =>
        inDir(join("lib", "services"))(f) &&
        (/@\/app\//.test(f.content) ||
          /@\/components\//.test(f.content) ||
          /@\/lib\/api\//.test(f.content) ||
          /next\/(headers|navigation)/.test(f.content))
    );
    expect(bad.map((f) => f.rel)).toEqual([]);
  });

  it("data-access layer never imports services, app or components", () => {
    const bad = files.filter(
      (f) =>
        inDir(join("lib", "dal"))(f) &&
        (/@\/lib\/services\//.test(f.content) || /@\/app\//.test(f.content) || /@\/components\//.test(f.content))
    );
    expect(bad.map((f) => f.rel)).toEqual([]);
  });

  it("every dal repo module is server-only", () => {
    const bad = files.filter((f) => inDir(join("lib", "dal"))(f) && !/server-only/.test(f.content));
    expect(bad.map((f) => f.rel)).toEqual([]);
  });
});
