import { admin } from "@/lib/dal/supabase/admin";
import * as accountsService from "@/lib/services/accounts.service";

export const dynamic = "force-dynamic";

/**
 * Daily keep-alive so the FREE Supabase project is not paused after 7 idle
 * days. Development phase only — Pro projects never pause.
 * Entry point -> API route -> service -> repository (no direct DB access here).
 */
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  try {
    await accountsService.ping(admin());
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
