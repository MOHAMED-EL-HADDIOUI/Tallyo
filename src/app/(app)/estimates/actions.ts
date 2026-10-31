"use server";

import { revalidatePath } from "next/cache";
import { requireAccount } from "@/lib/api/context";
import {
  CreateEmptyEstimateInput,
  SendProposalInput,
  UpdateDraftInput,
  uuid,
} from "@/lib/contracts";
import * as estimatesService from "@/lib/services/estimates.service";

export async function createEmptyEstimateAction(formData: FormData): Promise<{ estimateId: string }> {
  const { client, user, account } = await requireAccount();
  const parsed = CreateEmptyEstimateInput.safeParse({
    title: String(formData.get("title") ?? ""),
    customerId: optionalUuid(formData.get("customerId")),
  });
  if (!parsed.success) throw new Error("Invalid estimate");
  return estimatesService.createEmptyEstimate(client, account.id, user.id, parsed.data);
}

/** The editor serializes its lines to JSON; the action validates the whole payload server-side. */
export async function updateDraftAction(formData: FormData): Promise<void> {
  const { client, user, account } = await requireAccount();
  const raw = String(formData.get("payload") ?? "");
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error("Corrupt payload");
  }
  const parsed = UpdateDraftInput.safeParse({ accountId: account.id, ...(json as object) });
  if (!parsed.success) throw new Error("Invalid draft: " + parsed.error.issues.map((i) => i.message).join(", "));
  await estimatesService.updateDraft(client, account.id, user.id, parsed.data);
  revalidatePath(`/estimates/${parsed.data.estimateId}`);
}

export async function sendProposalAction(formData: FormData): Promise<{ url: string }> {
  const { client, user, account } = await requireAccount();
  const parsed = SendProposalInput.safeParse({
    estimateId: String(formData.get("estimateId") ?? ""),
    email: emptyToNull(formData.get("email")),
  });
  if (!parsed.success) throw new Error("Invalid send request");
  const result = await estimatesService.sendProposal(client, account.id, user.id, parsed.data);
  revalidatePath(`/estimates/${parsed.data.estimateId}`);
  return { url: result.url };
}

export async function deleteEstimateAction(formData: FormData): Promise<void> {
  const { client, user, account } = await requireAccount();
  await estimatesService.deleteDraftEstimate(client, account.id, user.id, String(formData.get("estimateId") ?? ""));
  revalidatePath("/estimates");
}

function optionalUuid(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? "").trim();
  if (s === "") return null;
  return uuid().parse(s);
}

function emptyToNull(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? "").trim();
  return s === "" ? null : s;
}
