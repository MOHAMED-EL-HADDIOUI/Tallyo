import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dalError } from "./errors";
import type { EstimateLineRow, EstimateRow } from "./estimates.repo";

export type ProposalRow = {
  id: string;
  account_id: string;
  estimate_id: string;
  public_token: string;
  expires_at: string | null;
  viewed_at: string | null;
  accepted_at: string | null;
  accepted_name: string | null;
  accepted_ip: string | null;
  created_at: string;
};

export type ProposalWithEstimate = ProposalRow & {
  estimate: EstimateRow & { lines: EstimateLineRow[] };
};

export async function createProposal(
  client: SupabaseClient,
  input: { account_id: string; estimate_id: string; expires_at?: string | null }
): Promise<ProposalRow> {
  const { data, error } = await client
    .from("proposals")
    .insert(input)
    .select("*")
    .single();
  if (error) throw dalError("proposal create failed", error);
  return data as ProposalRow;
}

/** Admin/secret-key lookup by unguessable token. Never filtered by account here. */
export async function getProposalByToken(
  client: SupabaseClient,
  token: string
): Promise<ProposalWithEstimate | null> {
  const { data, error } = await client
    .from("proposals")
    .select("*, estimate:estimates(*, lines:estimate_lines(*))")
    .eq("public_token", token)
    .maybeSingle();
  if (error) throw dalError("proposal lookup failed", error);
  if (!data) return null;
  const row = data as ProposalRow & {
    estimate: EstimateRow & { lines: EstimateLineRow[] };
  };
  row.estimate.lines = [...(row.estimate.lines ?? [])].sort((a, b) => a.position - b.position);
  return row;
}

export async function getProposalByEstimateId(
  client: SupabaseClient,
  accountId: string,
  estimateId: string
): Promise<ProposalRow | null> {
  const { data, error } = await client
    .from("proposals")
    .select("*")
    .eq("account_id", accountId)
    .eq("estimate_id", estimateId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw dalError("proposal lookup failed", error);
  return data as ProposalRow | null;
}

export async function listProposals(client: SupabaseClient, accountId: string): Promise<ProposalRow[]> {
  const { data, error } = await client
    .from("proposals")
    .select("*")
    .eq("account_id", accountId);
  if (error) throw dalError("proposals list failed", error);
  return (data ?? []) as ProposalRow[];
}

/** Marks viewed exactly once (concurrent opens don't overwrite). */
export async function markViewedOnce(client: SupabaseClient, proposalId: string): Promise<void> {
  const { error } = await client
    .from("proposals")
    .update({ viewed_at: new Date().toISOString() })
    .eq("id", proposalId)
    .is("viewed_at", null);
  if (error) throw dalError("proposal mark-viewed failed", error);
}

export async function acceptProposal(
  client: SupabaseClient,
  proposalId: string,
  input: { name: string; ip: string | null }
): Promise<void> {
  const { error } = await client
    .from("proposals")
    .update({
      accepted_at: new Date().toISOString(),
      accepted_name: input.name,
      accepted_ip: input.ip,
    })
    .eq("id", proposalId)
    .is("accepted_at", null);
  if (error) throw dalError("proposal accept failed", error);
}
