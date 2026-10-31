import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dalError } from "./errors";

export type AiRunInput = {
  account_id: string;
  user_id?: string | null;
  kind?: string;
  model?: string | null;
  input_tokens?: number | null;
  output_tokens?: number | null;
  latency_ms?: number | null;
  status: string;
};

export async function countRunsSince(
  client: SupabaseClient,
  accountId: string,
  sinceIso: string
): Promise<number> {
  const { count, error } = await client
    .from("ai_runs")
    .select("id", { count: "exact", head: true })
    .eq("account_id", accountId)
    .gte("created_at", sinceIso);
  if (error) throw dalError("ai_runs count failed", error);
  return count ?? 0;
}

export async function insertRun(client: SupabaseClient, input: AiRunInput): Promise<void> {
  const { error } = await client.from("ai_runs").insert(input);
  if (error) throw dalError("ai_runs insert failed", error);
}
