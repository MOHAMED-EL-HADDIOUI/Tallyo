"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAccount } from "@/lib/api/context";
import { UpdateAccountInput } from "@/lib/contracts";
import * as accountsService from "@/lib/services/accounts.service";
import * as stripeConnectService from "@/lib/services/stripeConnect.service";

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

export async function startStripeOnboardingAction(): Promise<void> {
  const { client, account } = await requireAccount();
  const { url } = await stripeConnectService.startOnboarding(client, account.id, account.role);
  redirect(url);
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
