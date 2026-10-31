import type { SupabaseClient } from "@supabase/supabase-js";
import * as accountsRepo from "@/lib/dal/accounts.repo";
import * as estimatesRepo from "@/lib/dal/estimates.repo";
import * as proposalsRepo from "@/lib/dal/proposals.repo";
import * as invoicesRepo from "@/lib/dal/invoices.repo";
import type { DashboardView } from "@/lib/contracts";

/** Four numbers are enough for v1: sent, viewed, accepted, outstanding. */
export async function getDashboard(client: SupabaseClient, accountId: string): Promise<DashboardView> {
  const [account, estimates, proposals, invoices] = await Promise.all([
    accountsRepo.getAccount(client, accountId),
    estimatesRepo.listEstimates(client, accountId),
    proposalsRepo.listProposals(client, accountId),
    invoicesRepo.listInvoices(client, accountId),
  ]);

  const outstandingCents = invoices
    .filter((i) => i.status === "unpaid" || i.status === "partial")
    .reduce((s, i) => s + i.total_cents, 0);

  return {
    sent: proposals.length,
    viewed: proposals.filter((p) => p.viewed_at).length,
    accepted: proposals.filter((p) => p.accepted_at).length,
    outstandingCents,
    currency: account?.currency ?? "USD",
    recent: estimates.slice(0, 8).map((e) => ({
      id: e.id,
      number: e.number,
      title: e.title,
      status: e.status,
      totalCents: e.total_cents,
      currency: e.currency,
      createdAt: e.created_at,
    })),
  };
}
