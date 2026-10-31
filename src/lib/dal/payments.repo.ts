import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dalError } from "./errors";

export type PaymentRow = {
  id: string;
  account_id: string;
  invoice_id: string | null;
  amount_cents: number;
  method: "stripe" | "manual";
  stripe_payment_intent_id: string | null;
  created_at: string;
};

export async function listPaymentsForInvoice(
  client: SupabaseClient,
  accountId: string,
  invoiceId: string
): Promise<PaymentRow[]> {
  const { data, error } = await client
    .from("payments")
    .select("*")
    .eq("account_id", accountId)
    .eq("invoice_id", invoiceId);
  if (error) throw dalError("payments list failed", error);
  return (data ?? []) as PaymentRow[];
}

/**
 * Idempotent insert: the unique stripe_payment_intent_id turns a retried
 * webhook into a no-op. Returns "duplicate" on unique violation (23505).
 */
export async function recordStripePayment(
  client: SupabaseClient,
  input: { account_id: string; invoice_id: string; amount_cents: number; stripe_payment_intent_id: string }
): Promise<"inserted" | "duplicate"> {
  const { error } = await client.from("payments").insert({
    account_id: input.account_id,
    invoice_id: input.invoice_id,
    amount_cents: input.amount_cents,
    method: "stripe",
    stripe_payment_intent_id: input.stripe_payment_intent_id,
  });
  if (error) {
    if (error.code === "23505") return "duplicate";
    throw dalError("payment insert failed", error);
  }
  return "inserted";
}

export async function recordManualPayment(
  client: SupabaseClient,
  input: { account_id: string; invoice_id: string; amount_cents: number }
): Promise<PaymentRow> {
  const { data, error } = await client
    .from("payments")
    .insert({
      account_id: input.account_id,
      invoice_id: input.invoice_id,
      amount_cents: input.amount_cents,
      method: "manual",
    })
    .select("*")
    .single();
  if (error) throw dalError("manual payment insert failed", error);
  return data as PaymentRow;
}
