import { admin } from "@/lib/dal/supabase/admin";
import { cronAuthorized } from "@/lib/api/cronAuth";
import * as accountsService from "@/lib/services/accounts.service";
import * as invoicesService from "@/lib/services/invoices.service";

export const dynamic = "force-dynamic";

/**
 * Daily cron (Vercel Hobby allows one invocation per day, so this route does
 * both jobs): keeps the FREE Supabase project awake after 7 idle days, and
 * sends overdue-invoice reminder emails. Development phase only for the
 * keep-alive part — Pro projects never pause.
 * Entry point -> API route -> service -> repository (no direct DB access here).
 */
export async function GET(req: Request) {
  if (!cronAuthorized(req)) {
    return new Response("Unauthorized", { status: 401 });
  }
  try {
    await accountsService.ping(admin());
    let reminders = 0;
    try {
      reminders = await invoicesService.sendDueReminders(admin());
    } catch (e) {
      console.error("[cron] invoice reminders failed", e);
    }
    return Response.json({ ok: true, reminders });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
