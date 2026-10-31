import type { SupabaseClient } from "@supabase/supabase-js";
import * as storageRepo from "@/lib/dal/storage.repo";
import * as estimatesRepo from "@/lib/dal/estimates.repo";
import { notFound } from "./errors";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"]);

function sanitizeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "file";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "file";
  return `${Date.now()}-${cleaned}`;
}

export async function uploadPhoto(
  client: SupabaseClient,
  input: { accountId: string; estimateId: string; filename: string; contentType: string; bytes: Buffer }
): Promise<{ path: string }> {
  const estimate = await estimatesRepo.getEstimate(client, input.accountId, input.estimateId);
  if (!estimate) throw notFound("Estimate not found");
  if (input.bytes.length === 0) throw notFound("Empty file");
  if (input.bytes.length > MAX_BYTES) throw new Error("File too large (max 10 MB)");
  const contentType = ALLOWED.has(input.contentType) ? input.contentType : "application/octet-stream";
  const path = storageRepo.capturePath(input.accountId, input.estimateId, sanitizeFilename(input.filename));
  await storageRepo.uploadCapture(client, path, input.bytes, contentType);
  return { path };
}

export async function listPhotos(
  client: SupabaseClient,
  accountId: string,
  estimateId: string
): Promise<{ path: string; signedUrl: string }[]> {
  const estimate = await estimatesRepo.getEstimate(client, accountId, estimateId);
  if (!estimate) throw notFound("Estimate not found");
  const paths = await storageRepo.listCaptures(client, accountId, estimateId);
  return storageRepo.createSignedUrls(client, paths, 3600);
}
