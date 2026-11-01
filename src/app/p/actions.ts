"use server";
/**
 * Public proposal actions (API-layer entry points, no session required).
 * They resolve the proposal by its unguessable token through the service layer
 * (which uses the secret-key client) and record the acceptor's IP from headers.
 */
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { admin } from "@/lib/dal/supabase/admin";
import { AcceptProposalInput } from "@/lib/contracts";
import { assertWithinLimit } from "@/lib/api/ratelimit";
import * as estimatesService from "@/lib/services/estimates.service";
import * as paymentsService from "@/lib/services/payments.service";

async function clientIp(): Promise<string | null> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return h.get("x-real-ip");
}

export async function acceptProposalAction(
  formData: FormData
): Promise<{ ok: true; alreadyAccepted?: boolean }> {
  const parsed = AcceptProposalInput.safeParse({
    token: String(formData.get("token") ?? ""),
    name: String(formData.get("name") ?? ""),
  });
  if (!parsed.success) throw new Error("Please type your full name to accept");
  const ip = await clientIp();
  assertWithinLimit("proposal:action", `${ip ?? "anon"}:${parsed.data.token}`, 10, 60_000);
  const result = await estimatesService.acceptProposalPublic(admin(), parsed.data.token, {
    name: parsed.data.name,
    ip,
  });
  revalidatePath(`/p/${parsed.data.token}`);
  return { ok: true, alreadyAccepted: result.alreadyAccepted };
}

export async function declineProposalAction(formData: FormData): Promise<{ ok: true }> {
  const token = String(formData.get("token") ?? "");
  assertWithinLimit("proposal:action", `${(await clientIp()) ?? "anon"}:${token}`, 10, 60_000);
  await estimatesService.declineProposalPublic(admin(), token);
  revalidatePath(`/p/${token}`);
  return { ok: true };
}

export async function createDepositCheckoutAction(formData: FormData): Promise<{ url: string }> {
  const token = String(formData.get("token") ?? "");
  assertWithinLimit("proposal:action", `${(await clientIp()) ?? "anon"}:${token}`, 10, 60_000);
  const result = await paymentsService.createDepositCheckout(admin(), token);
  return { url: result.url };
}
