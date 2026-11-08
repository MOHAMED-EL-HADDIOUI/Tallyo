import type { SupabaseClient } from "@supabase/supabase-js";
import * as accountsRepo from "@/lib/dal/accounts.repo";
import { getStripe } from "@/lib/infra/stripe";
import { badRequest, forbidden, notFound, upstream } from "./errors";

function canManageDeposits(role: string): boolean {
  return role === "owner" || role === "admin";
}

export async function startOnboarding(
  client: SupabaseClient,
  accountId: string,
  role: string
): Promise<{ url: string }> {
  if (!canManageDeposits(role)) throw forbidden("Only owners/admins can manage online deposits");
  if (!process.env.STRIPE_SECRET_KEY) throw badRequest("Stripe is not configured");
  const account = await accountsRepo.getAccount(client, accountId);
  if (!account) throw notFound("Account not found");

  const stripe = getStripe();
  let stripeAccountId = account.stripe_account_id;
  if (!stripeAccountId) {
    const created = await stripe.accounts.create({
      type: "express",
      capabilities: { transfers: { requested: true }, card_payments: { requested: true } },
      metadata: { tallyo_account_id: accountId },
    });
    stripeAccountId = created.id;
    await accountsRepo.setStripeAccountId(client, accountId, stripeAccountId);
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) throw badRequest("NEXT_PUBLIC_APP_URL is not set");
  const link = await stripe.accountLinks.create({
    account: stripeAccountId,
    refresh_url: `${appUrl}/settings?stripe=refresh`,
    return_url: `${appUrl}/settings?stripe=return`,
    type: "account_onboarding",
  });
  if (!link.url) throw upstream("Stripe did not return an onboarding URL");
  return { url: link.url };
}

export type DepositStatus = {
  configured: boolean;
  connected: boolean;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
};

export async function getDepositStatus(
  client: SupabaseClient,
  accountId: string
): Promise<DepositStatus> {
  const account = await accountsRepo.getAccount(client, accountId);
  if (!account?.stripe_account_id || !process.env.STRIPE_SECRET_KEY) {
    return {
      configured: Boolean(process.env.STRIPE_SECRET_KEY),
      connected: false,
      chargesEnabled: false,
      payoutsEnabled: false,
      detailsSubmitted: false,
    };
  }
  const stripe = getStripe();
  const sa = await stripe.accounts.retrieve(account.stripe_account_id);
  if ("deleted" in sa && sa.deleted) {
    await accountsRepo.setStripeAccountId(client, accountId, null);
    return { configured: true, connected: false, chargesEnabled: false, payoutsEnabled: false, detailsSubmitted: false };
  }
  const full = sa as import("stripe").Stripe.Account;
  return {
    configured: true,
    connected: true,
    chargesEnabled: Boolean(full.charges_enabled),
    payoutsEnabled: Boolean(full.payouts_enabled),
    detailsSubmitted: Boolean(full.details_submitted),
  };
}

export async function handleAccountUpdated(
  adminClient: SupabaseClient,
  stripeAccountId: string
): Promise<void> {
  const { data } = await adminClient
    .from("accounts")
    .select("id")
    .eq("stripe_account_id", stripeAccountId)
    .maybeSingle();
  if (!data) return;
}
