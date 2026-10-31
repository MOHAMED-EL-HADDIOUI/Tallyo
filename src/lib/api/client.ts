/**
 * Approved API client for browser (client) components: plain fetch wrappers
 * around the HTTP API routes. Contains no server-only imports.
 */
import type { DraftRequestBody } from "@/lib/contracts";

async function parseError(res: Response): Promise<never> {
  let message = `Request failed (${res.status})`;
  try {
    const json = (await res.json()) as { error?: string };
    if (json.error) message = json.error;
  } catch {
    // keep default message
  }
  throw new Error(message);
}

export async function postDraftEstimate(
  input: DraftRequestBody & { accountId: string }
): Promise<{ estimateId: string }> {
  const res = await fetch("/api/estimates/draft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) await parseError(res);
  return (await res.json()) as { estimateId: string };
}

export async function uploadPhoto(estimateId: string, file: File): Promise<{ path: string }> {
  const form = new FormData();
  form.set("file", file);
  const res = await fetch(`/api/estimates/${estimateId}/photos`, { method: "POST", body: form });
  if (!res.ok) await parseError(res);
  return (await res.json()) as { path: string };
}
