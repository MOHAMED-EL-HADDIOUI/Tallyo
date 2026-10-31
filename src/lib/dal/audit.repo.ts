import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dalError } from "./errors";

export type AuditInput = {
  account_id: string;
  actor_id?: string | null;
  entity: string;
  entity_id?: string | null;
  action: string;
  diff?: Record<string, unknown> | null;
};

/** Append-only audit trail. Members can read/insert; nobody can edit or delete. */
export async function logEvent(client: SupabaseClient, input: AuditInput): Promise<void> {
  const { error } = await client.from("audit_events").insert(input);
  if (error) throw dalError("audit insert failed", error);
}
