/**
 * Pricing math. Pure functions, integer cents only — never floats for money.
 * Unit-tested in pricing.test.ts; totals must match a reference calculator to the cent.
 */

export type PricedLine = { quantity: number; unitPriceCents: number };

export const lineTotalCents = (l: PricedLine): number => Math.round(l.quantity * l.unitPriceCents);

export type Totals = {
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  depositCents: number;
};

export function computeTotals(lines: PricedLine[], taxRateBps: number, depositPct: number): Totals {
  const subtotalCents = lines.reduce((sum, l) => sum + lineTotalCents(l), 0);
  const taxCents = Math.round((subtotalCents * taxRateBps) / 10_000);
  const totalCents = subtotalCents + taxCents;
  const depositCents = Math.round((totalCents * depositPct) / 100);
  return { subtotalCents, taxCents, totalCents, depositCents };
}
