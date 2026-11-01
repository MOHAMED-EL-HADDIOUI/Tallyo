import type { SupabaseClient } from "@supabase/supabase-js";
import * as accountsRepo from "@/lib/dal/accounts.repo";
import * as estimatesRepo from "@/lib/dal/estimates.repo";
import * as proposalsRepo from "@/lib/dal/proposals.repo";
import * as auditRepo from "@/lib/dal/audit.repo";
import * as invoicesRepo from "@/lib/dal/invoices.repo";
import type { CreateEmptyEstimateInput, EstimateView, LineInput, SendProposalInput, UpdateDraftInput } from "@/lib/contracts";
import { computeTotals } from "./pricing";
import { badRequest, conflict, notFound } from "./errors";
import * as notifications from "./notifications.service";
import { track } from "@/lib/infra/analytics";

function toView(
  estimate: estimatesRepo.EstimateRow,
  lines: estimatesRepo.EstimateLineRow[],
  customerName: string | null
): EstimateView {
  const depositCents = Math.round((estimate.total_cents * estimate.deposit_pct) / 100);
  return {
    id: estimate.id,
    number: estimate.number,
    title: estimate.title,
    status: estimate.status,
    currency: estimate.currency,
    taxRateBps: estimate.tax_rate_bps,
    depositPct: estimate.deposit_pct,
    subtotalCents: estimate.subtotal_cents,
    taxCents: estimate.tax_cents,
    totalCents: estimate.total_cents,
    depositCents,
    validUntil: estimate.valid_until,
    createdAt: estimate.created_at,
    sentAt: estimate.sent_at,
    acceptedAt: estimate.accepted_at,
    customerId: estimate.customer_id,
    customerName,
    lines: lines.map((l) => ({
      id: l.id,
      priceItemId: l.price_item_id,
      description: l.description,
      quantity: Number(l.quantity),
      unit: l.unit,
      unitPriceCents: l.unit_price_cents,
      totalCents: l.unit_price_cents === null ? null : Math.round(Number(l.quantity) * l.unit_price_cents),
      source: l.source,
      confidence: l.confidence === null ? null : Number(l.confidence),
    })),
  };
}

export async function listEstimates(client: SupabaseClient, accountId: string) {
  return estimatesRepo.listEstimates(client, accountId);
}

export async function getEstimateView(
  client: SupabaseClient,
  accountId: string,
  estimateId: string
): Promise<EstimateView> {
  const found = await estimatesRepo.getEstimateWithLines(client, accountId, estimateId);
  if (!found) throw notFound("Estimate not found");
  return toView(found.estimate, found.lines, found.customerName);
}

async function accountDefaults(client: SupabaseClient, accountId: string) {
  const account = await accountsRepo.getAccount(client, accountId);
  if (!account) throw notFound("Account not found");
  return account;
}

export async function createEmptyEstimate(
  client: SupabaseClient,
  accountId: string,
  userId: string,
  input: CreateEmptyEstimateInput
): Promise<{ estimateId: string }> {
  const account = await accountDefaults(client, accountId);
  const estimate = await estimatesRepo.createEstimate(client, {
    account_id: accountId,
    customer_id: input.customerId ?? null,
    title: input.title,
    currency: account.currency,
    tax_rate_bps: account.tax_rate_bps,
    deposit_pct: account.default_deposit_pct,
    created_by: userId,
  });
  await auditRepo.logEvent(client, {
    account_id: accountId,
    actor_id: userId,
    entity: "estimate",
    entity_id: estimate.id,
    action: "estimate_created",
  });
  track(userId, "estimate_created", { account_id: accountId, estimate_id: estimate.id, source: "empty" });
  return { estimateId: estimate.id };
}

/**
 * Replaces the lines of a DRAFT estimate and recomputes totals in code.
 * The DB trigger blocks line edits once the estimate is sent/accepted.
 */
export async function updateDraft(
  client: SupabaseClient,
  accountId: string,
  userId: string,
  input: UpdateDraftInput
): Promise<EstimateView> {
  const estimate = await estimatesRepo.getEstimate(client, accountId, input.estimateId);
  if (!estimate) throw notFound("Estimate not found");
  if (estimate.status !== "draft") throw conflict("Estimate is locked (already sent)");

  const lineRows: estimatesRepo.LineInsert[] = input.lines.map((l: LineInput, i) => ({
    account_id: accountId,
    estimate_id: estimate.id,
    position: i,
    price_item_id: l.priceItemId ?? null,
    description: l.description,
    quantity: l.quantity,
    unit: l.unit,
    unit_price_cents: l.unitPriceCents,
    source: l.source,
    confidence: l.confidence ?? null,
  }));
  await estimatesRepo.replaceLines(client, accountId, estimate.id, lineRows);

  const totals = computeTotals(
    lineRows
      .filter((l) => l.unit_price_cents !== null)
      .map((l) => ({ quantity: l.quantity, unitPriceCents: l.unit_price_cents as number })),
    input.taxRateBps,
    input.depositPct
  );
  await estimatesRepo.setTotals(client, accountId, estimate.id, {
    subtotal_cents: totals.subtotalCents,
    tax_cents: totals.taxCents,
    total_cents: totals.totalCents,
  });
  await estimatesRepo.updateEstimateFields(client, accountId, estimate.id, {
    title: input.title,
    customer_id: input.customerId ?? null,
    tax_rate_bps: input.taxRateBps,
    deposit_pct: input.depositPct,
    valid_until: input.validUntil ?? null,
  });
  await auditRepo.logEvent(client, {
    account_id: accountId,
    actor_id: userId,
    entity: "estimate",
    entity_id: estimate.id,
    action: "estimate_updated",
    diff: { lines: lineRows.length, total_cents: totals.totalCents },
  });
  return getEstimateView(client, accountId, estimate.id);
}

/**
 * Locks the estimate, creates the public proposal token and emails the link.
 * All lines must be priced first — we never send "needs price" lines.
 */
export async function sendProposal(
  client: SupabaseClient,
  accountId: string,
  userId: string,
  input: SendProposalInput
): Promise<{ token: string; url: string }> {
  const found = await estimatesRepo.getEstimateWithLines(client, accountId, input.estimateId);
  if (!found) throw notFound("Estimate not found");
  const { estimate, lines } = found;
  if (estimate.status !== "draft") throw conflict("Estimate was already sent");
  if (estimate.total_cents <= 0) throw badRequest("Estimate total is zero — add priced lines first");
  if (lines.some((l) => l.unit_price_cents === null)) {
    throw badRequest("Some lines still need a price before sending");
  }

  const proposal = await proposalsRepo.createProposal(client, {
    account_id: accountId,
    estimate_id: estimate.id,
    expires_at: estimate.valid_until ? new Date(estimate.valid_until + "T23:59:59Z").toISOString() : null,
  });
  await estimatesRepo.markSent(client, accountId, estimate.id);
  await auditRepo.logEvent(client, {
    account_id: accountId,
    actor_id: userId,
    entity: "estimate",
    entity_id: estimate.id,
    action: "proposal_sent",
    diff: { proposal_id: proposal.id },
  });
  track(userId, "proposal_sent", { account_id: accountId, estimate_id: estimate.id, proposal_id: proposal.id });

  const url = `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/p/${proposal.public_token}`;
  if (input.email) {
    const account = await accountsRepo.getAccount(client, accountId);
    await notifications.sendProposalEmail({
      to: input.email,
      proposalUrl: url,
      accountName: account?.name ?? "Your contractor",
      title: estimate.title,
      totalCents: estimate.total_cents,
      currency: estimate.currency,
    });
  }
  return { token: proposal.public_token, url };
}

export async function getProposalForEstimate(
  client: SupabaseClient,
  accountId: string,
  estimateId: string
) {
  return proposalsRepo.getProposalByEstimateId(client, accountId, estimateId);
}

export async function deleteDraftEstimate(
  client: SupabaseClient,
  accountId: string,
  userId: string,
  estimateId: string
): Promise<void> {
  const estimate = await estimatesRepo.getEstimate(client, accountId, estimateId);
  if (!estimate) throw notFound("Estimate not found");
  if (estimate.status !== "draft") throw conflict("Only drafts can be deleted");
  await estimatesRepo.deleteEstimate(client, accountId, estimateId);
  await auditRepo.logEvent(client, {
    account_id: accountId,
    actor_id: userId,
    entity: "estimate",
    entity_id: estimateId,
    action: "estimate_deleted",
  });
}

/**
 * Public acceptance (admin client): records typed name + timestamp + IP,
 * locks the estimate and creates the invoice. Called from the proposal page action.
 */
export async function acceptProposalPublic(
  adminClient: SupabaseClient,
  token: string,
  input: { name: string; ip: string | null }
): Promise<{ alreadyAccepted: boolean; estimateId: string }> {
  const proposal = await proposalsRepo.getProposalByToken(adminClient, token);
  if (!proposal) throw notFound("Proposal not found");
  if (proposal.expires_at && new Date(proposal.expires_at) < new Date()) {
    throw conflict("This proposal has expired");
  }
  const estimate = proposal.estimate;
  if (proposal.accepted_at) return { alreadyAccepted: true, estimateId: estimate.id };
  if (estimate.status !== "sent") throw conflict(`Proposal is not open (status=${estimate.status})`);

  await proposalsRepo.acceptProposal(adminClient, proposal.id, input);
  await estimatesRepo.markAccepted(adminClient, proposal.account_id, estimate.id);

  const due = new Date();
  due.setDate(due.getDate() + 30);
  const invoice = await invoicesRepo.createInvoice(adminClient, {
    account_id: proposal.account_id,
    estimate_id: estimate.id,
    total_cents: estimate.total_cents,
    due_date: due.toISOString().slice(0, 10),
  });
  await auditRepo.logEvent(adminClient, {
    account_id: proposal.account_id,
    actor_id: null,
    entity: "proposal",
    entity_id: proposal.id,
    action: "proposal_accepted",
    diff: { accepted_name: input.name, invoice_id: invoice.id },
  });
  track(proposal.account_id, "proposal_accepted", { estimate_id: estimate.id, invoice_id: invoice.id });
  return { alreadyAccepted: false, estimateId: estimate.id };
}

export async function declineProposalPublic(
  adminClient: SupabaseClient,
  token: string
): Promise<void> {
  const proposal = await proposalsRepo.getProposalByToken(adminClient, token);
  if (!proposal) throw notFound("Proposal not found");
  if (proposal.accepted_at) throw conflict("Proposal was already accepted");
  if (proposal.estimate.status !== "sent") throw conflict("Proposal is not open");
  await estimatesRepo.markDeclined(adminClient, proposal.account_id, proposal.estimate.id);
  await auditRepo.logEvent(adminClient, {
    account_id: proposal.account_id,
    entity: "proposal",
    entity_id: proposal.id,
    action: "proposal_declined",
  });
}
