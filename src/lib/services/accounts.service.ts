import type { SupabaseClient } from "@supabase/supabase-js";
import * as accountsRepo from "@/lib/dal/accounts.repo";
import type { AccountView, CreateAccountInput, UpdateAccountInput } from "@/lib/contracts";
import { track } from "@/lib/infra/analytics";

export async function createMyAccount(
  client: SupabaseClient,
  input: CreateAccountInput
): Promise<string> {
  // The RPC is security-definer and uses auth.uid(); the caller must be authenticated.
  const accountId = await accountsRepo.createAccount(client, { name: input.name, trade: input.trade });
  const uid = (await client.auth.getUser()).data.user?.id ?? accountId;
  track(uid, "account_created", { account_id: accountId, trade: input.trade });
  return accountId;
}

/** Liveness probe for the daily keep-alive cron (dev only, free-tier anti-pause). */
export async function ping(client: SupabaseClient): Promise<number> {
  return accountsRepo.countAccounts(client);
}

export async function getMyAccount(
  client: SupabaseClient,
  userId: string
): Promise<AccountView | null> {
  const membership = await accountsRepo.getMembershipForUser(client, userId);
  if (!membership) return null;
  const account = await accountsRepo.getAccount(client, membership.account_id);
  if (!account) return null;
  return {
    id: account.id,
    name: account.name,
    trade: account.trade,
    currency: account.currency,
    taxRateBps: account.tax_rate_bps,
    defaultDepositPct: account.default_deposit_pct,
    role: membership.role,
  };
}

export async function updateMyAccount(
  client: SupabaseClient,
  accountId: string,
  input: UpdateAccountInput
): Promise<AccountView> {
  const patch: accountsRepo.AccountPatch = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.trade !== undefined) patch.trade = input.trade;
  if (input.currency !== undefined) patch.currency = input.currency;
  if (input.taxRateBps !== undefined) patch.tax_rate_bps = input.taxRateBps;
  if (input.defaultDepositPct !== undefined) patch.default_deposit_pct = input.defaultDepositPct;
  const account = await accountsRepo.updateAccount(client, accountId, patch);
  const membership = await accountsRepo.getMembershipForUser(client, (await client.auth.getUser()).data.user!.id);
  return {
    id: account.id,
    name: account.name,
    trade: account.trade,
    currency: account.currency,
    taxRateBps: account.tax_rate_bps,
    defaultDepositPct: account.default_deposit_pct,
    role: membership?.role ?? "member",
  };
}
