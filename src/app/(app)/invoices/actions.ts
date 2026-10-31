"use server";

import { revalidatePath } from "next/cache";
import { requireAccount } from "@/lib/api/context";
import { uuid } from "@/lib/contracts";
import * as invoicesService from "@/lib/services/invoices.service";

export async function markInvoicePaidAction(formData: FormData): Promise<void> {
  const { client, user, account } = await requireAccount();
  const invoiceId = uuid().parse(String(formData.get("invoiceId") ?? ""));
  await invoicesService.markPaidManual(client, account.id, user.id, invoiceId);
  revalidatePath("/invoices");
  revalidatePath("/dashboard");
}
