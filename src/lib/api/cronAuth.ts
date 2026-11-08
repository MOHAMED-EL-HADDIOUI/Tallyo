import { timingSafeEqual } from "node:crypto";

/** Constant-time check of the Vercel cron Authorization header. Pure (no server-only). */
export function cronAuthorized(req: Pick<Request, "headers">, secret = process.env.CRON_SECRET): boolean {
  const header = req.headers.get("authorization");
  if (!secret || !header) return false;
  const a = Buffer.from(`Bearer ${secret}`, "utf8");
  const b = Buffer.from(header, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
