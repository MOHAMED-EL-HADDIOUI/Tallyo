"use server";

import { revalidatePath } from "next/cache";
import { requireAccount } from "@/lib/api/context";
import { CsvImportInput, PriceItemInput } from "@/lib/contracts";
import * as priceBookService from "@/lib/services/priceBook.service";

export async function addPriceItemAction(formData: FormData) {
  const { client, account } = await requireAccount();
  const parsed = PriceItemInput.safeParse({
    sku: emptyToNull(formData.get("sku")),
    name: String(formData.get("name") ?? ""),
    category: emptyToNull(formData.get("category")),
    unit: String(formData.get("unit") ?? "ea") || "ea",
    unitCostCents: moneyField(formData.get("unitCost")),
    unitPriceCents: moneyField(formData.get("unitPrice")),
  });
  if (!parsed.success) throw new Error("Invalid price item (name and price are required)");
  await priceBookService.addPriceItem(client, account.id, parsed.data);
  revalidatePath("/price-book");
}

export async function importCsvAction(formData: FormData) {
  const { client, account } = await requireAccount();
  const parsed = CsvImportInput.safeParse({ csv: String(formData.get("csv") ?? "") });
  if (!parsed.success) throw new Error("CSV is empty");
  const result = await priceBookService.importCsv(client, account.id, parsed.data);
  revalidatePath("/price-book");
  return result;
}

export async function loadStarterPackAction() {
  const { client, account } = await requireAccount();
  const result = await priceBookService.loadStarterPack(client, account.id, account.trade);
  revalidatePath("/price-book");
  return result;
}

export async function togglePriceItemActiveAction(formData: FormData) {
  const { client, account } = await requireAccount();
  await priceBookService.setActive(
    client,
    account.id,
    String(formData.get("id") ?? ""),
    String(formData.get("active")) === "true"
  );
  revalidatePath("/price-book");
}

function emptyToNull(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? "").trim();
  return s === "" ? null : s;
}

/** "$45.00" or "45" -> cents (integer). Invalid -> NaN which fails zod validation. */
function moneyField(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").trim().replace(/[$\s]/g, "").replace(/,/g, "");
  if (s === "") return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return Number.NaN;
  return Math.round(n * 100);
}
