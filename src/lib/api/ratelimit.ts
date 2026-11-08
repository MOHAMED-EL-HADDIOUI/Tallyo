/**
 * In-memory fixed-window rate limiter (API layer). Self-contained on purpose:
 * it must stay importable from vitest, so it must NOT import `server-only`
 * modules (the API error module pulls in the DAL, which is server-only).
 *
 * NOTE: serverless instances each keep their own counter, so this is a
 * best-effort abuse brake, not a hard limit. For a hard limit across
 * instances, move the counter to Vercel Edge Config / Upstash Redis.
 * Narrow, documented exception to "state lives in the database".
 */

export class RateLimitError extends Error {
  readonly status = 429;
  constructor(message = "Too many requests — please wait a minute and try again") {
    super(message);
    this.name = "RateLimitError";
  }
}

type Bucket = { count: number; resetAt: number };
type Store = Map<string, Bucket>;
const g = globalThis as typeof globalThis & { __tallyo_rl?: Store };
const buckets: Store = g.__tallyo_rl ?? (g.__tallyo_rl = new Map());

let lastSweep = 0;
function sweep(now: number): void {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
}

/** Throws RateLimitError (429) when `key` exceeds `limit` requests within `windowMs`. */
export function assertWithinLimit(scope: string, key: string, limit: number, windowMs: number): void {
  const now = Date.now();
  sweep(now);
  const id = `${scope}:${key}`;
  let b = buckets.get(id);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + windowMs };
    buckets.set(id, b);
  }
  b.count += 1;
  if (b.count > limit) throw new RateLimitError();
}

/** Test-only: clears all buckets. */
export function __clearBucketsForTests(): void {
  buckets.clear();
}
