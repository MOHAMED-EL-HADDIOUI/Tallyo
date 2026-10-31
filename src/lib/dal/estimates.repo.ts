import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dalError } from "./errors";

export type EstimateRow = {
  id: string;
  account_id: string;
  customer_id: string | null;
  number: string;
  title: string;
  status: "draft" | "sent" | "accepted" | "declined" | "expired";
  currency: string;
  tax_rate_bps: number;
  deposit_pct: number;
  subtotal_cents: number;
  tax_cents: number;
  total_cents: number;
  version: number;
  valid_until: string | null;
  created_by: string | null;
  created_at: string;
  sent_at: string | null;
  accepted_at: string | null;
};

export type EstimateLineRow = {
  id: string;
  account_id: string;
  estimate_id: string;
  position: number;
  price_item_id: string | null;
  description: string;
  quantity: number;
  unit: string;
  unit_price_cents: number | null;
  source: "manual" | "catalog" | "ai";
  confidence: number | null;
};

export type EstimateInsert = {
  account_id: string;
  customer_id?: string | null;
  title: string;
  currency: string;
  tax_rate_bps: number;
  deposit_pct: number;
  created_by?: string | null;
  valid_until?: string | null;
};

export type LineInsert = {
  account_id: string;
  estimate_id: string;
  position: number;
  price_item_id: string | null;
  description: string;
  quantity: number;
  unit: string;
  unit_price_cents: number | null;
  source: "manual" | "catalog" | "ai";
  confidence: number | null;
};

export type Totals = {
  subtotal_cents: number;
  tax_cents: number;
  total_cents: number;
};

export async function listEstimates(client: SupabaseClient, accountId: string): Promise<EstimateRow[]> {
  const { data, error } = await client
    .from("estimates")
    .select("*")
    .eq("account_id", accountId)
    .order("created_at", { ascending: false });
  if (error) throw dalError("estimates list failed", error);
  return (data ?? []) as EstimateRow[];
}

export async function getEstimate(
  client: SupabaseClient,
  accountId: string,
  estimateId: string
): Promise<EstimateRow | null> {
  const { data, error } = await client
    .from("estimates")
    .select("*")
    .eq("account_id", accountId)
    .eq("id", estimateId)
    .maybeSingle();
  if (error) throw dalError("estimate lookup failed", error);
  return data as EstimateRow | null;
}

export async function getEstimateWithLines(
  client: SupabaseClient,
  accountId: string,
  estimateId: string
): Promise<{ estimate: EstimateRow; lines: EstimateLineRow[]; customerName: string | null } | null> {
  const { data, error } = await client
    .from("estimates")
    .select("*, lines:estimate_lines(*), customer:customers(name)")
    .eq("account_id", accountId)
    .eq("id", estimateId)
    .maybeSingle();
  if (error) throw dalError("estimate lookup failed", error);
  if (!data) return null;
  const row = data as EstimateRow & { lines: EstimateLineRow[]; customer: { name: string } | null };
  const lines = [...(row.lines ?? [])].sort((a, b) => a.position - b.position);
  return { estimate: row, lines, customerName: row.customer?.name ?? null };
}

export async function createEstimate(client: SupabaseClient, input: EstimateInsert): Promise<EstimateRow> {
  const { data, error } = await client.from("estimates").insert(input).select("*").single();
  if (error) throw dalError("estimate create failed", error);
  return data as EstimateRow;
}

export async function updateEstimateFields(
  client: SupabaseClient,
  accountId: string,
  estimateId: string,
  patch: Partial<Omit<EstimateRow, "id" | "account_id" | "created_at" | "number">>
): Promise<EstimateRow> {
  const { data, error } = await client
    .from("estimates")
    .update(patch)
    .eq("account_id", accountId)
    .eq("id", estimateId)
    .select("*")
    .single();
  if (error) throw dalError("estimate update failed", error);
  return data as EstimateRow;
}

export async function setTotals(
  client: SupabaseClient,
  accountId: string,
  estimateId: string,
  totals: Totals
): Promise<void> {
  const { error } = await client
    .from("estimates")
    .update(totals)
    .eq("account_id", accountId)
    .eq("id", estimateId);
  if (error) throw dalError("estimate totals update failed", error);
}

export async function markSent(
  client: SupabaseClient,
  accountId: string,
  estimateId: string
): Promise<void> {
  const { error } = await client
    .from("estimates")
    .update({ status: "sent", sent_at: new Date().toISOString() })
    .eq("account_id", accountId)
    .eq("id", estimateId)
    .eq("status", "draft");
  if (error) throw dalError("estimate mark-sent failed", error);
}

export async function markAccepted(
  client: SupabaseClient,
  accountId: string,
  estimateId: string
): Promise<void> {
  const { error } = await client
    .from("estimates")
    .update({ status: "accepted", accepted_at: new Date().toISOString() })
    .eq("account_id", accountId)
    .eq("id", estimateId)
    .eq("status", "sent");
  if (error) throw dalError("estimate mark-accepted failed", error);
}

export async function markDeclined(
  client: SupabaseClient,
  accountId: string,
  estimateId: string
): Promise<void> {
  const { error } = await client
    .from("estimates")
    .update({ status: "declined" })
    .eq("account_id", accountId)
    .eq("id", estimateId)
    .eq("status", "sent");
  if (error) throw dalError("estimate mark-declined failed", error);
}

/**
 * Replaces all lines of a draft estimate. The DB trigger `estimate_lines_lock`
 * additionally rejects any line mutation once the estimate is no longer a draft.
 */
export async function replaceLines(
  client: SupabaseClient,
  accountId: string,
  estimateId: string,
  lines: LineInsert[]
): Promise<void> {
  const { error: delError } = await client
    .from("estimate_lines")
    .delete()
    .eq("account_id", accountId)
    .eq("estimate_id", estimateId);
  if (delError) throw dalError("estimate lines delete failed", delError);
  if (lines.length === 0) return;
  const { error: insError } = await client.from("estimate_lines").insert(lines);
  if (insError) throw dalError("estimate lines insert failed", insError);
}

export async function deleteEstimate(
  client: SupabaseClient,
  accountId: string,
  estimateId: string
): Promise<void> {
  const { error } = await client
    .from("estimates")
    .delete()
    .eq("account_id", accountId)
    .eq("id", estimateId)
    .eq("status", "draft");
  if (error) throw dalError("estimate delete failed", error);
}
