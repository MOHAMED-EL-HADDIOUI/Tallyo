import { describe, expect, it } from "vitest";
import { computeTotals, lineTotalCents } from "./pricing";

describe("lineTotalCents", () => {
  it("rounds half up to integer cents", () => {
    expect(lineTotalCents({ quantity: 2.5, unitPriceCents: 1999 })).toBe(4998); // 4997.5 -> 4998
    expect(lineTotalCents({ quantity: 1, unitPriceCents: 5000 })).toBe(5000);
    expect(lineTotalCents({ quantity: 0.001, unitPriceCents: 1 })).toBe(0);
  });
});

describe("computeTotals", () => {
  it("computes subtotal, tax, total and deposit in integer cents", () => {
    const r = computeTotals(
      [
        { quantity: 2.5, unitPriceCents: 1999 },
        { quantity: 1, unitPriceCents: 5000 },
      ],
      2000, // 20.00% tax
      30 // 30% deposit
    );
    // subtotal 4998 + 5000 = 9998; tax = round(9998*0.2)=2000; total 11998; deposit = round(11998*0.3)=3599
    expect(r).toEqual({ subtotalCents: 9998, taxCents: 2000, totalCents: 11998, depositCents: 3599 });
  });

  it("handles zero tax and zero deposit", () => {
    const r = computeTotals([{ quantity: 3, unitPriceCents: 1050 }], 0, 0);
    expect(r).toEqual({ subtotalCents: 3150, taxCents: 0, totalCents: 3150, depositCents: 0 });
  });

  it("handles an empty line list", () => {
    expect(computeTotals([], 800, 50)).toEqual({
      subtotalCents: 0,
      taxCents: 0,
      totalCents: 0,
      depositCents: 0,
    });
  });

  it("100% deposit equals the total", () => {
    const r = computeTotals([{ quantity: 1, unitPriceCents: 12345 }], 500, 100);
    expect(r.depositCents).toBe(r.totalCents);
    expect(r.totalCents).toBe(12962); // 12345 + round(12345*0.05)=617
  });
});
