import type { SupabaseClient } from "@supabase/supabase-js";
import type Stripe from "stripe";
import * as paymentsRepo from "@/lib/dal/payments.repo";
import * as invoicesRepo from "@/lib/dal/invoices.repo";
import * as proposalsRepo from "@/lib/dal/proposals.repo";
import * as accountsRepo from "@/lib/dal/accounts.repo";
import * as auditRepo from "@/lib/dal/audit.repo";
import { constructEvent, getStripe } from "@/lib/infra/stripe";
import { track } from "@/lib/infra/analytics";
import { badRequest, notFound, upstream } from "./errors";
import * as stripeConnectService from "./stripeConnect.service";

/**
 * Stripe webhook processing. Signature verified, idempotent via the unique
 * stripe_payment_intent_id, and amounts are taken from Stripe — never from the client.
 */
export async function handleStripeWebhook(
  adminClient: SupabaseClient,
  rawBody: string,
  signature: string | null
): Promise<{ received: boolean }> {
  let event: Stripe.Event;
  try {
    event = constructEvent(rawBody, signature);
  } catch {
    throw badRequest("Bad signature");
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const { account_id, invoice_id } = session.metadata ?? {};
    if (account_id && invoice_id && session.payment_intent) {
      const invoice = await invoicesRepo.getInvoiceByIdAdmin(adminClient, invoice_id);
      if (invoice && invoice.account_id === account_id) {
        const outcome = await paymentsRepo.recordStripePayment(adminClient, {
          account_id,
          invoice_id,
          amount_cents: session.amount_total ?? 0,
          stripe_payment_intent_id: String(session.payment_intent),
        });
        if (outcome === "duplicate") return { received: true };
        const payments = await paymentsRepo.listPaymentsForInvoice(adminClient, account_id, invoice_id);
        const paid = payments.reduce((s, p) => s + p.amount_cents, 0);
        const status = paid >= invoice.total_cents ? "paid" : "partial";
        await invoicesRepo.setInvoiceStatus(
          adminClient,
          invoice_id,
          status,
          status === "paid" ? new Date().toISOString() : null
        );
        await auditRepo.logEvent(adminClient, {
          account_id,
          entity: "invoice",
          entity_id: invoice_id,
          action: "invoice_payment_received",
          diff: { amount_cents: session.amount_total, status },
        });
        if (status === "paid") {
          track(account_id, "invoice_paid", { invoice_id, method: "stripe", amount_cents: session.amount_total });
        }
      }
    }
  }
  if (event.type === "account.updated") {
    const acct = event.data.object as Stripe.Account;
    if (acct.id) await stripeConnectService.handleAccountUpdated(adminClient, acct.id);
  }
  return { received: true };
}

/** Creates a Stripe Checkout session for the deposit on a public proposal. */
export async function createDepositCheckout(
  adminClient: SupabaseClient,
  token: string
): Promise<{ url: string }> {
  const proposal = await proposalsRepo.getProposalByToken(adminClient, token);
  if (!proposal) throw notFound("Proposal not found");
  const estimate = proposal.estimate;
  if (estimate.status !== "sent" && estimate.status !== "accepted") {
    throw badRequest("This proposal is not payable");
  }
  const depositCents = Math.round((estimate.total_cents * estimate.deposit_pct) / 100);
  if (depositCents <= 0) throw badRequest("This proposal has no deposit");

  const account = await accountsRepo.getAccount(adminClient, proposal.account_id);
  if (!account?.stripe_account_id) {
    throw badRequest("Online deposits are not enabled for this business yet");
  }

  // Find or reuse the invoice created on acceptance (or create one for pre-acceptance deposits).
  let invoiceId: string | null = null;
  const existing = await adminClient
    .from("invoices")
    .select("id")
    .eq("account_id", proposal.account_id)
    .eq("estimate_id", estimate.id)
    .maybeSingle();
  invoiceId = existing.data?.id ?? null;
  if (!invoiceId) {
    const due = new Date();
    due.setDate(due.getDate() + 30);
    const invoice = await invoicesRepo.createInvoice(adminClient, {
      account_id: proposal.account_id,
      estimate_id: estimate.id,
      total_cents: estimate.total_cents,
      due_date: due.toISOString().slice(0, 10),
    });
    invoiceId = invoice.id;
  }

  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: estimate.currency.toLowerCase(),
          unit_amount: depositCents,
          product_data: { name: `Deposit: ${estimate.title}` },
        },
      },
    ],
    payment_intent_data: {
      application_fee_amount: Math.round(depositCents * 0.01), // optional 1% platform fee
      transfer_data: { destination: account.stripe_account_id },
    },
    metadata: { account_id: proposal.account_id, invoice_id: invoiceId },
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/p/${token}?paid=1`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/p/${token}`,
  });
  if (!session.url) throw upstream("Stripe did not return a checkout URL");
  return { url: session.url };
}
