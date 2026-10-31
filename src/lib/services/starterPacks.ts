import type { PriceItemInsert } from "@/lib/dal/priceItems.repo";

/** Starter price books per trade, so a new account can send a quote in under 10 minutes. */
export function starterPack(trade: string): PriceItemInsert[] {
  switch (trade) {
    case "roofing":
      return [
        { name: "Architectural shingle (installed)", category: "Materials", unit: "sq", unit_price_cents: 4500 },
        { name: "3-tab shingle (installed)", category: "Materials", unit: "sq", unit_price_cents: 3200 },
        { name: "Underlayment", category: "Materials", unit: "sq", unit_price_cents: 900 },
        { name: "Ridge vent", category: "Materials", unit: "lf", unit_price_cents: 1200 },
        { name: "Flashing (step)", category: "Materials", unit: "ea", unit_price_cents: 2500 },
        { name: "Tear-off old roof", category: "Labor", unit: "sq", unit_price_cents: 1500 },
        { name: "Roofing labor", category: "Labor", unit: "hr", unit_price_cents: 5500 },
        { name: "Dumpster rental", category: "Equipment", unit: "ea", unit_price_cents: 45000 },
        { name: "Permit fee", category: "Fees", unit: "ea", unit_price_cents: 25000 },
      ];
    case "hvac":
      return [
        { name: "AC condenser 3-ton", category: "Equipment", unit: "ea", unit_price_cents: 320000 },
        { name: "Air handler", category: "Equipment", unit: "ea", unit_price_cents: 180000 },
        { name: "Furnace 80k BTU", category: "Equipment", unit: "ea", unit_price_cents: 280000 },
        { name: "Ductwork modification", category: "Materials", unit: "lf", unit_price_cents: 2200 },
        { name: "Refrigerant R-410A", category: "Materials", unit: "lb", unit_price_cents: 4500 },
        { name: "HVAC labor", category: "Labor", unit: "hr", unit_price_cents: 6500 },
        { name: "Thermostat smart", category: "Equipment", unit: "ea", unit_price_cents: 25000 },
        { name: "Permit fee", category: "Fees", unit: "ea", unit_price_cents: 20000 },
      ];
    case "painting":
      return [
        { name: "Interior paint (walls)", category: "Materials", unit: "sqft", unit_price_cents: 120 },
        { name: "Exterior paint (siding)", category: "Materials", unit: "sqft", unit_price_cents: 220 },
        { name: "Primer coat", category: "Materials", unit: "sqft", unit_price_cents: 60 },
        { name: "Painter labor", category: "Labor", unit: "hr", unit_price_cents: 4500 },
        { name: "Caulking/sealing", category: "Materials", unit: "lf", unit_price_cents: 150 },
        { name: "Drywall repair", category: "Labor", unit: "ea", unit_price_cents: 12000 },
      ];
    default:
      return [
        { name: "Labor", category: "Labor", unit: "hr", unit_price_cents: 5000 },
        { name: "Materials", category: "Materials", unit: "ea", unit_price_cents: 0 },
        { name: "Permit fee", category: "Fees", unit: "ea", unit_price_cents: 0 },
        { name: "Travel/mobilization", category: "Fees", unit: "ea", unit_price_cents: 7500 },
      ];
  }
}
