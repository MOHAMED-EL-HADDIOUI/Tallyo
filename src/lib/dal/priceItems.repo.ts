import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dalError } from "./errors";

export type PriceItemRow = {
  id: string;
  account_id: string;
  sku: string | null;
  name: string;
  category: string | null;
  unit: string;
  unit_cost_cents: number | null;
  unit_price_cents: number;
  active: boolean;
  created_at: string;
};

export type PriceItemInsert = {
  sku?: string | null;
  name: string;
  category?: string | null;
  unit: string;
  unit_cost_cents?: number | null;
  unit_price_cents: number;
};

/** Active items, capped — the AI pre-filter. See aiDraft.service for the strategy. */
export async function listActivePriceItems(
  client: SupabaseClient,
  accountId: string,
  limit = 150
): Promise<PriceItemRow[]> {
  const { data, error } = await client
    .from("price_items")
    .select("*")
    .eq("account_id", accountId)
    .eq("active", true)
    .order("name", { ascending: true })
    .limit(limit);
  if (error) throw dalError("price items list failed", error);
  return (data ?? []) as PriceItemRow[];
}

export async function listPriceItems(client: SupabaseClient, accountId: string): Promise<PriceItemRow[]> {
  const { data, error } = await client
    .from("price_items")
    .select("*")
    .eq("account_id", accountId)
    .order("active", { ascending: false })
    .order("name", { ascending: true });
  if (error) throw dalError("price items list failed", error);
  return (data ?? []) as PriceItemRow[];
}

export async function createPriceItem(
  client: SupabaseClient,
  accountId: string,
  input: PriceItemInsert
): Promise<PriceItemRow> {
  const { data, error } = await client
    .from("price_items")
    .insert({ account_id: accountId, ...input })
    .select("*")
    .single();
  if (error) throw dalError("price item create failed", error);
  return data as PriceItemRow;
}

export async function bulkCreatePriceItems(
  client: SupabaseClient,
  accountId: string,
  items: PriceItemInsert[]
): Promise<number> {
  if (items.length === 0) return 0;
  const { data, error } = await client
    .from("price_items")
    .insert(items.map((i) => ({ account_id: accountId, ...i })))
    .select("id");
  if (error) throw dalError("price items bulk insert failed", error);
  return (data ?? []).length;
}

export async function setPriceItemActive(
  client: SupabaseClient,
  accountId: string,
  itemId: string,
  active: boolean
): Promise<void> {
  const { error } = await client
    .from("price_items")
    .update({ active })
    .eq("account_id", accountId)
    .eq("id", itemId);
  if (error) throw dalError("price item update failed", error);
}
