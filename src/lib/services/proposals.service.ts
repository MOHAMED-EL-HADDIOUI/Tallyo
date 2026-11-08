import type { SupabaseClient } from "@supabase/supabase-js";
import * as proposalsRepo from "@/lib/dal/proposals.repo";
import * as accountsRepo from "@/lib/dal/accounts.repo";
import type { ProposalPublicView } from "@/lib/contracts";
import { track } from "@/lib/infra/analytics";

/**
 * Public (customer-facing) proposal view. Uses the admin client (token lookup)
 * but returns ONLY public-safe fields — never cost, margin, notes or account_id.
 */
export async function getPublicProposalView(
  adminClient: SupabaseClient,
  token: string
): Promise<ProposalPublicView | null> {
  const proposal = await proposalsRepo.getProposalByToken(adminClient, token);
  if (!proposal) return null;

  // Best-effort "viewed" tracking (once).
  try {
    await proposalsRepo.markViewedOnce(adminClient, proposal.id);
  } catch {
    // viewing must never break the page
  }
  track(token, "proposal_viewed", { account_id: proposal.account_id });

  const estimate = proposal.estimate;
  const account = await accountsRepo.getAccount(adminClient, proposal.account_id);
  const expired = !!proposal.expires_at && new Date(proposal.expires_at) < new Date();
  const depositCents = Math.round((estimate.total_cents * estimate.deposit_pct) / 100);
  let depositCheckoutEnabled = false;
  if (process.env.STRIPE_SECRET_KEY && account?.stripe_account_id) {
    try {
      const stripe = (await import("@/lib/infra/stripe")).getStripe();
      const sa = await stripe.accounts.retrieve(account.stripe_account_id);
      depositCheckoutEnabled = !("deleted" in sa && sa.deleted) && Boolean((sa as { charges_enabled?: boolean }).charges_enabled);
    } catch {
      depositCheckoutEnabled = false;
    }
  }

  return {
    found: true,
    expired,
    title: estimate.title,
    currency: estimate.currency,
    lines: estimate.lines.map((l) => ({
      description: l.description,
      quantity: Number(l.quantity),
      unit: l.unit,
      unitPriceCents: l.unit_price_cents,
      totalCents: l.unit_price_cents === null ? null : Math.round(Number(l.quantity) * l.unit_price_cents),
    })),
    subtotalCents: estimate.subtotal_cents,
    taxCents: estimate.tax_cents,
    totalCents: estimate.total_cents,
    depositPct: estimate.deposit_pct,
    depositCents,
    status: estimate.status,
    expiresAt: proposal.expires_at,
    viewedAt: proposal.viewed_at,
    acceptedAt: proposal.accepted_at,
    acceptedName: proposal.accepted_name,
    proposalUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/p/${token}`,
    depositCheckoutEnabled,
  };
}
