/**
 * AI eval harness (plan §11.4). Runs the golden set through the draft pipeline
 * and reports recall / quantity-error / invented-ID metrics.
 *
 * Usage:
 *   cp evals/golden.example.jsonl evals/golden.jsonl   # fill with real anonymized estimates
 *   npm run evals
 *
 * Requires ANTHROPIC_API_KEY, LLM_MODEL and a golden file. Never run against prod data.
 */
import { readFileSync } from "node:fs";
import { AiDraftOutput } from "../src/lib/contracts";
import { draftEstimate } from "../src/lib/infra/llm";

type GoldenCase = {
  notes: string;
  priceList: { id: string; name: string; unit: string; unit_price_cents: number }[];
  expected: { price_item_id: string; quantity: number }[];
};

const file = process.env.GOLDEN_FILE ?? "evals/golden.jsonl";
const golden: GoldenCase[] = readFileSync(file, "utf8")
  .split("\n")
  .filter((l) => l.trim() !== "")
  .map((l) => JSON.parse(l) as GoldenCase);

if (golden.length === 0) {
  console.error("Golden set is empty. Copy evals/golden.example.jsonl and fill it.");
  process.exit(1);
}

const recall: number[] = [];
const qtyErr: number[] = [];
let inventedIds = 0;
let unmatched = 0;
const latencies: number[] = [];

for (const c of golden) {
  const t0 = Date.now();
  const res = await draftEstimate({
    notes: c.notes,
    priceList: c.priceList.map((p) => ({ id: p.id, name: p.name, unit: p.unit })),
  });
  latencies.push(Date.now() - t0);
  const parsed = AiDraftOutput.parse(res.input);

  const allowed = new Set(c.priceList.map((p) => p.id));
  for (const l of parsed.lines) {
    if (l.price_item_id && !allowed.has(l.price_item_id)) inventedIds++;
  }
  unmatched += parsed.lines.filter((l) => l.price_item_id === null).length;

  const got = new Map(
    parsed.lines.filter((l) => l.price_item_id).map((l) => [l.price_item_id!, l.quantity])
  );
  const hits = c.expected.filter((e) => got.has(e.price_item_id));
  recall.push(c.expected.length === 0 ? 1 : hits.length / c.expected.length);
  for (const e of hits) {
    qtyErr.push(Math.abs(got.get(e.price_item_id)! - e.quantity) / e.quantity);
  }
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const p95 = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length * 0.95)] ?? 0;
};

console.table({
  cases: golden.length,
  recall: mean(recall),
  qtyErr: mean(qtyErr),
  inventedIds,
  unmatched,
  p95LatencyMs: p95(latencies),
});

// Starting targets (hypotheses): recall >= .85, qtyErr <= .10, inventedIds = 0
const pass = mean(recall) >= 0.85 && mean(qtyErr) <= 0.1 && inventedIds === 0;
console.log(pass ? "PASS" : "FAIL — do not ship this prompt/model change");
process.exit(pass ? 0 : 1);
