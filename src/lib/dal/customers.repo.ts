import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dalError } from "./errors";

export type CustomerRow = {
  id: string;
  account_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  created_at: string;
};

export type CustomerInsert = {
  name: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
};

export async function listCustomers(client: SupabaseClient, accountId: string): Promise<CustomerRow[]> {
  const { data, error } = await client
    .from("customers")
    .select("*")
    .eq("account_id", accountId)
    .order("created_at", { ascending: false });
  if (error) throw dalError("customers list failed", error);
  return (data ?? []) as CustomerRow[];
}

export async function getCustomer(
  client: SupabaseClient,
  accountId: string,
  customerId: string
): Promise<CustomerRow | null> {
  const { data, error } = await client
    .from("customers")
    .select("*")
    .eq("account_id", accountId)
    .eq("id", customerId)
    .maybeSingle();
  if (error) throw dalError("customer lookup failed", error);
  return data as CustomerRow | null;
}

export async function createCustomer(
  client: SupabaseClient,
  accountId: string,
  input: CustomerInsert
): Promise<CustomerRow> {
  const { data, error } = await client
    .from("customers")
    .insert({ account_id: accountId, ...input })
    .select("*")
    .single();
  if (error) throw dalError("customer create failed", error);
  return data as CustomerRow;
}

export async function deleteCustomer(
  client: SupabaseClient,
  accountId: string,
  customerId: string
): Promise<void> {
  const { error } = await client
    .from("customers")
    .delete()
    .eq("account_id", accountId)
    .eq("id", customerId);
  if (error) throw dalError("customer delete failed", error);
}
