import { describe, expect, it } from "vitest";
import { parseCsv, parseMoneyToCents, parsePriceBookCsv } from "./csv";

describe("parseCsv", () => {
  it("handles plain rows", () => {
    expect(parseCsv("a,b,c\n1,2,3")).toEqual([
      ["a", "b", "c"],
      ["1", "2", "3"],
    ]);
  });
  it("handles quoted commas, escaped quotes and CRLF", () => {
    expect(parseCsv('name,note\r\n"Shingle, architectural","say ""hi"""\r\n')).toEqual([
      ["name", "note"],
      ["Shingle, architectural", 'say "hi"'],
    ]);
  });
  it("handles embedded newlines inside quotes", () => {
    expect(parseCsv('a,b\n"line1\nline2",x')).toEqual([
      ["a", "b"],
      ["line1\nline2", "x"],
    ]);
  });
  it("skips fully blank lines", () => {
    expect(parseCsv("a\n\n\nb")).toEqual([["a"], ["b"]]);
  });
});

describe("parseMoneyToCents", () => {
  it("parses common formats", () => {
    expect(parseMoneyToCents("$1,299.50")).toBe(129950);
    expect(parseMoneyToCents("1299.5")).toBe(129950);
    expect(parseMoneyToCents("0")).toBe(0);
    expect(parseMoneyToCents("1.299,50")).toBe(129950); // EU format
    expect(parseMoneyToCents("abc")).toBeNull();
    expect(parseMoneyToCents("")).toBeNull();
  });
});

describe("parsePriceBookCsv", () => {
  it("maps headers and rows", () => {
    const csv = [
      "sku,name,category,unit,unit_cost,price",
      "SH-01,Architectural shingle,Roofing,sq,18.50,$45.00",
      "LB-02,Labor per hour,Labor,hr,,$30.00",
    ].join("\n");
    const { items, errors } = parsePriceBookCsv(csv);
    expect(errors).toEqual([]);
    expect(items).toEqual([
      { sku: "SH-01", name: "Architectural shingle", category: "Roofing", unit: "sq", unitCostCents: 1850, unitPriceCents: 4500 },
      { sku: "LB-02", name: "Labor per hour", category: "Labor", unit: "hr", unitCostCents: null, unitPriceCents: 3000 },
    ]);
  });
  it("reports bad rows and missing headers", () => {
    const bad = parsePriceBookCsv("name,price\nWidget,free\n,10\nGadget,9.99");
    expect(bad.items).toEqual([{ sku: null, name: "Gadget", category: null, unit: "ea", unitCostCents: null, unitPriceCents: 999 }]);
    expect(bad.errors).toHaveLength(2);
    expect(parsePriceBookCsv("foo,bar").errors.length).toBeGreaterThan(0);
  });
});
