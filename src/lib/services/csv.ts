/**
 * Minimal but correct CSV parser (handles quoted fields, escaped quotes and
 * embedded newlines) plus the price-book mapping. Pure, unit-tested.
 */

export type CsvPriceItem = {
  sku: string | null;
  name: string;
  category: string | null;
  unit: string;
  unitCostCents: number | null;
  unitPriceCents: number;
};

export type CsvParseResult = {
  items: CsvPriceItem[];
  errors: string[];
};

/** Parses CSV text into an array of string arrays (RFC-4180-ish). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let i = 0;
  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };
  while (i < text.length) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += c;
      i += 1;
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (c === ",") {
      pushField();
      i += 1;
      continue;
    }
    if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i += 1;
      pushRow();
      i += 1;
      continue;
    }
    field += c;
    i += 1;
  }
  if (field !== "" || row.length > 0) pushRow();
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

/** "$1,299.50" / "1299.50" / "1.299,50" (EU) -> cents, or null when unparseable. */
export function parseMoneyToCents(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const eu = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$|^\d+,\d{1,2}$/.test(trimmed);
  let normalized = trimmed.replace(/[$€£\s]/g, "");
  if (eu) normalized = normalized.replace(/\./g, "").replace(",", ".");
  else normalized = normalized.replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(parseFloat(normalized) * 100);
}

const HEADER_ALIASES: Record<string, keyof CsvPriceItem> = {
  sku: "sku",
  code: "sku",
  name: "name",
  title: "name",
  description: "name",
  item: "name",
  category: "category",
  group: "category",
  unit: "unit",
  uom: "unit",
  cost: "unitCostCents",
  unit_cost: "unitCostCents",
  unitcost: "unitCostCents",
  price: "unitPriceCents",
  unit_price: "unitPriceCents",
  unitprice: "unitPriceCents",
};

export function parsePriceBookCsv(text: string): CsvParseResult {
  const rows = parseCsv(text);
  const errors: string[] = [];
  const items: CsvPriceItem[] = [];
  if (rows.length === 0) return { items, errors: ["CSV is empty"] };

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = (key: keyof CsvPriceItem): number =>
    header.findIndex((h) => HEADER_ALIASES[h] === key);
  const nameCol = col("name");
  const priceCol = col("unitPriceCents");
  if (nameCol === -1) errors.push("Missing a 'name' column (accepted: name/title/description/item)");
  if (priceCol === -1) errors.push("Missing a 'price' column (accepted: price/unit_price)");
  if (nameCol === -1 || priceCol === -1) return { items, errors };

  const skuCol = col("sku");
  const categoryCol = col("category");
  const unitCol = col("unit");
  const costCol = col("unitCostCents");

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const name = (row[nameCol] ?? "").trim();
    const priceRaw = (row[priceCol] ?? "").trim();
    if (name === "" && priceRaw === "") continue; // skip blank lines
    const unitPriceCents = parseMoneyToCents(priceRaw);
    if (name === "") {
      errors.push(`Line ${r + 1}: missing name`);
      continue;
    }
    if (unitPriceCents === null) {
      errors.push(`Line ${r + 1}: unparseable price "${priceRaw}" for "${name}"`);
      continue;
    }
    const costRaw = costCol >= 0 ? (row[costCol] ?? "").trim() : "";
    items.push({
      sku: skuCol >= 0 && (row[skuCol] ?? "").trim() !== "" ? row[skuCol].trim() : null,
      name,
      category: categoryCol >= 0 && (row[categoryCol] ?? "").trim() !== "" ? row[categoryCol].trim() : null,
      unit: unitCol >= 0 && (row[unitCol] ?? "").trim() !== "" ? row[unitCol].trim() : "ea",
      unitCostCents: costRaw !== "" ? parseMoneyToCents(costRaw) : null,
      unitPriceCents,
    });
  }
  return { items, errors };
}
