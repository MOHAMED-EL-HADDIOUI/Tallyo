import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dalError } from "./errors";

export type AccountRow = {
  id: string;
  name: string;
  trade: string;
  currency: string;
  tax_rate_bps: number;
  default_deposit_pct: number;
  stripe_account_id: string | null;
  plan: string;
  created_at: string;
};

export type MembershipRow = {
  account_id: string;
  user_id: string;
  role: string;
  created_at: string;
};

/** Creates the tenant via the security-definer RPC (the only way to create one). */
export async function createAccount(
  client: SupabaseClient,
  input: { name: string; trade: string }
): Promise<string> {
  const { data, error } = await client.rpc("create_account", {
    _name: input.name,
    _trade: input.trade,
  });
  if (error) throw dalError("create_account failed", error);
  return data as string;
}

export async function getMembershipForUser(
  client: SupabaseClient,
  userId: string
): Promise<MembershipRow | null> {
  const { data, error } = await client
    .from("memberships")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw dalError("memberships lookup failed", error);
  return data as MembershipRow | null;
}

export async function getAccount(
  client: SupabaseClient,
  accountId: string
): Promise<AccountRow | null> {
  const { data, error } = await client
    .from("accounts")
    .select("*")
    .eq("id", accountId)
    .maybeSingle();
  if (error) throw dalError("account lookup failed", error);
  return data as AccountRow | null;
}

export type AccountPatch = {
  name?: string;
  trade?: string;
  currency?: string;
  tax_rate_bps?: number;
  default_deposit_pct?: number;
};

export async function setStripeAccountId(
  client: SupabaseClient,
  accountId: string,
  stripeAccountId: string | null
): Promise<void> {
  const { error } = await client
    .from("accounts")
    .update({ stripe_account_id: stripeAccountId })
    .eq("id", accountId);
  if (error) throw dalError("stripe account update failed", error);
}

export async function updateAccount(
  client: SupabaseClient,
  accountId: string,
  patch: AccountPatch
): Promise<AccountRow> {
  const { data, error } = await client
    .from("accounts")
    .update(patch)
    .eq("id", accountId)
    .select("*")
    .single();
  if (error) throw dalError("account update failed", error);
  return data as AccountRow;
}

export async function countAccounts(client: SupabaseClient): Promise<number> {
  const { count, error } = await client
    .from("accounts")
    .select("id", { count: "exact", head: true })
    .limit(1);
  if (error) throw dalError("accounts count failed", error);
  return count ?? 0;
}
