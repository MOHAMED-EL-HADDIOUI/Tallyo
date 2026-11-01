import type { SupabaseClient } from "@supabase/supabase-js";
import * as invoicesRepo from "@/lib/dal/invoices.repo";
import * as paymentsRepo from "@/lib/dal/payments.repo";
import * as auditRepo from "@/lib/dal/audit.repo";
import * as notifications from "./notifications.service";
import { track } from "@/lib/infra/analytics";
import { conflict, notFound } from "./errors";

export async function listInvoices(client: SupabaseClient, accountId: string) {
  return invoicesRepo.listInvoices(client, accountId);
}

/** v1 manual payment: records a manual payment for the full remaining amount and marks paid. */
export async function markPaidManual(
  client: SupabaseClient,
  accountId: string,
  userId: string,
  invoiceId: string
): Promise<void> {
  const invoice = await invoicesRepo.getInvoice(client, accountId, invoiceId);
  if (!invoice) throw notFound("Invoice not found");
  if (invoice.status === "paid" || invoice.status === "void") {
    throw conflict(`Invoice is already ${invoice.status}`);
  }
  const payments = await paymentsRepo.listPaymentsForInvoice(client, accountId, invoiceId);
  const paidSoFar = payments.reduce((s, p) => s + p.amount_cents, 0);
  const remaining = invoice.total_cents - paidSoFar;
  if (remaining <= 0) throw conflict("Invoice is already fully paid");

  await paymentsRepo.recordManualPayment(client, {
    account_id: accountId,
    invoice_id: invoiceId,
    amount_cents: remaining,
  });
  await invoicesRepo.setInvoiceStatus(client, invoiceId, "paid", new Date().toISOString());
  await auditRepo.logEvent(client, {
    account_id: accountId,
    actor_id: userId,
    entity: "invoice",
    entity_id: invoiceId,
    action: "invoice_marked_paid",
    diff: { amount_cents: remaining, method: "manual" },
  });
  track(userId, "invoice_paid", { account_id: accountId, invoice_id: invoiceId, method: "manual", amount_cents: remaining });
}

/** At most one reminder per invoice per 3 days. */
const REMINDER_INTERVAL_MS = 3 * 24 * 3600_000;

/**
 * Daily-cron use case (admin/secret-key client, no user session): emails the
 * customer for every overdue unpaid/partial invoice. Best effort — one bad
 * address must not block the others.
 */
export async function sendDueReminders(adminClient: SupabaseClient): Promise<number> {
  const invoices = await invoicesRepo.listRemindableInvoices(adminClient);
  const now = Date.now();
  let sent = 0;
  for (const inv of invoices) {
    if (inv.last_reminder_sent_at && now - new Date(inv.last_reminder_sent_at).getTime() < REMINDER_INTERVAL_MS) {
      continue;
    }
    const email = inv.estimate?.customer?.email;
    if (!email) continue;
    try {
      await notifications.sendInvoiceReminder({
        to: email,
        accountName: inv.account?.name ?? "Your contractor",
        invoiceNumber: inv.number,
        title: inv.estimate?.title ?? "your job",
        totalCents: inv.total_cents,
        currency: inv.estimate?.currency ?? "USD",
        dueDate: inv.due_date,
      });
      await invoicesRepo.markReminderSent(adminClient, inv.id);
      await auditRepo.logEvent(adminClient, {
        account_id: inv.account_id,
        actor_id: null,
        entity: "invoice",
        entity_id: inv.id,
        action: "invoice_reminder_sent",
      });
      track(inv.account_id, "invoice_reminder_sent", { invoice_id: inv.id });
      sent += 1;
    } catch (e) {
      console.error("[invoices] reminder failed", inv.id, e);
    }
  }
  return sent;
}
