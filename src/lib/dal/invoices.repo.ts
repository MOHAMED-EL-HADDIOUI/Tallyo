import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dalError } from "./errors";

export type InvoiceRow = {
  id: string;
  account_id: string;
  estimate_id: string | null;
  number: string;
  status: "unpaid" | "partial" | "paid" | "void";
  total_cents: number;
  due_date: string | null;
  paid_at: string | null;
  created_at: string;
};

export type InvoiceWithEstimate = InvoiceRow & { estimate: { number: string; title: string } | null };

export async function listInvoices(client: SupabaseClient, accountId: string): Promise<InvoiceWithEstimate[]> {
  const { data, error } = await client
    .from("invoices")
    .select("*, estimate:estimates(number, title)")
    .eq("account_id", accountId)
    .order("created_at", { ascending: false });
  if (error) throw dalError("invoices list failed", error);
  return (data ?? []) as InvoiceWithEstimate[];
}

export async function getInvoice(
  client: SupabaseClient,
  accountId: string,
  invoiceId: string
): Promise<InvoiceRow | null> {
  const { data, error } = await client
    .from("invoices")
    .select("*")
    .eq("account_id", accountId)
    .eq("id", invoiceId)
    .maybeSingle();
  if (error) throw dalError("invoice lookup failed", error);
  return data as InvoiceRow | null;
}

export async function getInvoiceByIdAdmin(client: SupabaseClient, invoiceId: string): Promise<InvoiceRow | null> {
  const { data, error } = await client.from("invoices").select("*").eq("id", invoiceId).maybeSingle();
  if (error) throw dalError("invoice lookup failed", error);
  return data as InvoiceRow | null;
}

export async function createInvoice(
  client: SupabaseClient,
  input: { account_id: string; estimate_id: string | null; total_cents: number; due_date?: string | null }
): Promise<InvoiceRow> {
  const { data, error } = await client.from("invoices").insert(input).select("*").single();
  if (error) throw dalError("invoice create failed", error);
  return data as InvoiceRow;
}

export async function setInvoiceStatus(
  client: SupabaseClient,
  invoiceId: string,
  status: InvoiceRow["status"],
  paidAt: string | null
): Promise<void> {
  const { error } = await client
    .from("invoices")
    .update({ status, paid_at: paidAt })
    .eq("id", invoiceId);
  if (error) throw dalError("invoice status update failed", error);
}
