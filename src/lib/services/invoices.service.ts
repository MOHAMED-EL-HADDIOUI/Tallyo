import type { SupabaseClient } from "@supabase/supabase-js";
import * as invoicesRepo from "@/lib/dal/invoices.repo";
import * as paymentsRepo from "@/lib/dal/payments.repo";
import * as auditRepo from "@/lib/dal/audit.repo";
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
}
