import type { SupabaseClient } from "@supabase/supabase-js";
import * as priceItemsRepo from "@/lib/dal/priceItems.repo";
import type { CsvImportInput, PriceItemInput } from "@/lib/contracts";
import { parsePriceBookCsv } from "./csv";
import { starterPack } from "./starterPacks";
import { badRequest } from "./errors";
import { track } from "@/lib/infra/analytics";

export async function listPriceItems(client: SupabaseClient, accountId: string) {
  return priceItemsRepo.listPriceItems(client, accountId);
}

export async function addPriceItem(client: SupabaseClient, accountId: string, input: PriceItemInput) {
  return priceItemsRepo.createPriceItem(client, accountId, {
    sku: input.sku ?? null,
    name: input.name,
    category: input.category ?? null,
    unit: input.unit,
    unit_cost_cents: input.unitCostCents ?? null,
    unit_price_cents: input.unitPriceCents,
  });
}

export async function importCsv(client: SupabaseClient, accountId: string, input: CsvImportInput) {
  const { items, errors } = parsePriceBookCsv(input.csv);
  if (items.length === 0) {
    throw badRequest(`No valid rows. ${errors.join("; ") || "Check the CSV format."}`);
  }
  const inserted = await priceItemsRepo.bulkCreatePriceItems(
    client,
    accountId,
    items.map((i) => ({
      sku: i.sku,
      name: i.name,
      category: i.category,
      unit: i.unit,
      unit_cost_cents: i.unitCostCents,
      unit_price_cents: i.unitPriceCents,
    }))
  );
  track(accountId, "price_book_imported", { source: "csv", inserted, skipped: errors.length });
  return { inserted, skipped: errors.length, errors };
}

export async function loadStarterPack(client: SupabaseClient, accountId: string, trade: string) {
  const items = starterPack(trade);
  const inserted = await priceItemsRepo.bulkCreatePriceItems(client, accountId, items);
  track(accountId, "price_book_imported", { source: "starter_pack", trade, inserted });
  return { inserted };
}

export async function setActive(client: SupabaseClient, accountId: string, itemId: string, active: boolean) {
  await priceItemsRepo.setPriceItemActive(client, accountId, itemId, active);
}
