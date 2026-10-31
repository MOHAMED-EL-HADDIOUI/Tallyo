"use server";

import { revalidatePath } from "next/cache";
import { requireAccount } from "@/lib/api/context";
import { UpdateAccountInput } from "@/lib/contracts";
import * as accountsService from "@/lib/services/accounts.service";

export async function updateAccountAction(formData: FormData): Promise<void> {
  const { client, account } = await requireAccount();
  const parsed = UpdateAccountInput.safeParse({
    name: String(formData.get("name") ?? ""),
    trade: String(formData.get("trade") ?? "general"),
    currency: String(formData.get("currency") ?? "USD").toUpperCase(),
    taxRateBps: bpsField(formData.get("taxRatePct")),
    defaultDepositPct: pctField(formData.get("defaultDepositPct")),
  });
  if (!parsed.success) throw new Error("Invalid settings");
  await accountsService.updateMyAccount(client, account.id, parsed.data);
  revalidatePath("/settings");
  revalidatePath("/dashboard");
}

function bpsField(v: FormDataEntryValue | null): number | undefined {
  const s = String(v ?? "").trim().replace(/%$/, "");
  if (s === "") return undefined;
  return Math.round(Number(s) * 100);
}

function pctField(v: FormDataEntryValue | null): number | undefined {
  const s = String(v ?? "").trim().replace(/%$/, "");
  if (s === "") return undefined;
  return Math.round(Number(s));
}
