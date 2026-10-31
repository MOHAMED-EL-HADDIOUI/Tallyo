import type { AiDraftOutput } from "@/lib/contracts";
import { computeTotals } from "./pricing";

/**
 * Pure mapping from validated LLM output to draft lines.
 * Hard rule: the model never outputs prices — only catalog IDs — and any ID
 * not present in the supplied price list (invented, or smuggled in via prompt
 * injection inside the notes) is reset to null ("needs price").
 */
export type MappedLine = {
  priceItemId: string | null;
  description: string;
  quantity: number;
  unit: string;
  unitPriceCents: number | null;
  source: "ai";
  confidence: number;
};

export function mapAiLines(
  parsed: AiDraftOutput,
  priceList: { id: string; name: string; unit: string; unit_price_cents: number }[]
): MappedLine[] {
  const byId = new Map(priceList.map((p) => [p.id, p]));
  return parsed.lines.map((l) => {
    const match = l.price_item_id ? byId.get(l.price_item_id) : undefined;
    return {
      priceItemId: match ? match.id : null,
      description: l.description,
      quantity: l.quantity,
      unit: match?.unit ?? l.unit,
      unitPriceCents: match ? match.unit_price_cents : null,
      source: "ai" as const,
      confidence: l.confidence,
    };
  });
}

/** Totals over priced lines only (unpriced lines are excluded until priced). */
export function previewTotals(
  lines: { quantity: number; unitPriceCents: number | null }[],
  taxRateBps: number,
  depositPct: number
) {
  return computeTotals(
    lines.filter((l): l is { quantity: number; unitPriceCents: number } => l.unitPriceCents !== null),
    taxRateBps,
    depositPct
  );
}
