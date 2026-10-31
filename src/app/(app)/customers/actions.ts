"use server";

import { revalidatePath } from "next/cache";
import { requireAccount } from "@/lib/api/context";
import { CustomerInput } from "@/lib/contracts";
import * as customersService from "@/lib/services/customers.service";

export async function createCustomerAction(formData: FormData) {
  const { client, account } = await requireAccount();
  const parsed = CustomerInput.safeParse({
    name: String(formData.get("name") ?? ""),
    email: emptyToNull(formData.get("email")),
    phone: emptyToNull(formData.get("phone")),
    address: emptyToNull(formData.get("address")),
    notes: emptyToNull(formData.get("notes")),
  });
  if (!parsed.success) throw new Error("Invalid customer");
  await customersService.createCustomer(client, account.id, parsed.data);
  revalidatePath("/customers");
}

export async function deleteCustomerAction(formData: FormData) {
  const { client, account } = await requireAccount();
  const id = String(formData.get("id") ?? "");
  await customersService.deleteCustomer(client, account.id, id);
  revalidatePath("/customers");
}

function emptyToNull(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? "").trim();
  return s === "" ? null : s;
}
