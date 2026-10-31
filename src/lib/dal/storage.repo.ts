import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dalError } from "./errors";

const BUCKET = "captures";

/** Path convention: {account_id}/{estimate_id}/{filename} — enforced by the bucket RLS policy. */
export function capturePath(accountId: string, estimateId: string, filename: string): string {
  return `${accountId}/${estimateId}/${filename}`;
}

export async function uploadCapture(
  client: SupabaseClient,
  path: string,
  bytes: Buffer,
  contentType: string
): Promise<void> {
  const { error } = await client.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType, upsert: true });
  if (error) throw dalError("capture upload failed", error);
}

export async function listCaptures(
  client: SupabaseClient,
  accountId: string,
  estimateId: string
): Promise<string[]> {
  const prefix = `${accountId}/${estimateId}`;
  const { data, error } = await client.storage.from(BUCKET).list(prefix, { limit: 100 });
  if (error) throw dalError("capture list failed", error);
  return (data ?? []).filter((f) => f.name && f.name !== ".emptyFolderPlaceholder").map((f) => `${prefix}/${f.name}`);
}

export async function createSignedUrls(
  client: SupabaseClient,
  paths: string[],
  expiresInSeconds = 3600
): Promise<{ path: string; signedUrl: string }[]> {
  if (paths.length === 0) return [];
  const { data, error } = await client.storage
    .from(BUCKET)
    .createSignedUrls(paths, expiresInSeconds);
  if (error) throw dalError("signed url creation failed", error);
  return (data ?? [])
    .filter((d) => d.path !== null && d.signedUrl !== null)
    .map((d) => ({ path: d.path as string, signedUrl: d.signedUrl as string }));
}
