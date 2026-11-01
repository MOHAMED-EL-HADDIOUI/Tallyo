import type { SupabaseClient } from "@supabase/supabase-js";
import * as accountsRepo from "@/lib/dal/accounts.repo";
import * as priceItemsRepo from "@/lib/dal/priceItems.repo";
import * as estimatesRepo from "@/lib/dal/estimates.repo";
import * as aiRunsRepo from "@/lib/dal/aiRuns.repo";
import * as auditRepo from "@/lib/dal/audit.repo";
import { AiDraftOutput, type DraftRequestBody } from "@/lib/contracts";
import { draftEstimate } from "@/lib/infra/llm";
import { track } from "@/lib/infra/analytics";
import { mapAiLines, previewTotals } from "./aiDraftMapper";
import { badRequest, tooManyRequests, upstream } from "./errors";

export type DraftResult = {
  estimateId: string;
  lines: ReturnType<typeof mapAiLines>;
  assumptions: string[];
  questions: string[];
  totals: ReturnType<typeof previewTotals>;
};

/**
 * AI draft use case: quota check -> price book pre-filter -> LLM structured
 * output -> schema validation -> ID allow-list -> price lookup in code ->
 * persist draft estimate with computed totals -> audit + cost logging.
 */
export async function createDraftFromNotes(
  client: SupabaseClient,
  accountId: string,
  userId: string,
  input: DraftRequestBody
): Promise<DraftResult> {
  const limit = Number(process.env.AI_DAILY_LIMIT_PER_ACCOUNT ?? 30);
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const used = await aiRunsRepo.countRunsSince(client, accountId, since);
  if (used >= limit) {
    throw tooManyRequests(`Daily AI limit reached (${limit}/day). Enter lines manually.`);
  }

  // Pre-filter: never paste the whole catalog. MVP takes the first 150 active
  // items by name; for larger books switch to Postgres full-text / pg_trgm / pgvector.
  const priceItems = await priceItemsRepo.listActivePriceItems(client, accountId, 150);
  if (priceItems.length === 0) {
    throw badRequest("Your price book is empty — import it first (Price book page).");
  }

  const account = await accountsRepo.getAccount(client, accountId);
  if (!account) throw badRequest("Account not found");

  const t0 = Date.now();
  let raw: unknown;
  let usage: { input_tokens: number; output_tokens: number } | null = null;
  try {
    const res = await draftEstimate({
      notes: input.notes,
      priceList: priceItems.map((p) => ({ id: p.id, name: p.name, unit: p.unit })),
    });
    raw = res.input;
    usage = res.usage;
  } catch {
    await aiRunsRepo.insertRun(client, {
      account_id: accountId,
      user_id: userId,
      model: process.env.LLM_MODEL ?? null,
      latency_ms: Date.now() - t0,
      status: "error",
    });
    throw upstream("AI draft failed. Please enter lines manually.");
  }

  // Validate against the strict schema, then enforce the ID allow-list.
  let parsed: AiDraftOutput;
  try {
    parsed = AiDraftOutput.parse(raw);
  } catch {
    await aiRunsRepo.insertRun(client, {
      account_id: accountId,
      user_id: userId,
      latency_ms: Date.now() - t0,
      status: "error",
    });
    throw upstream("AI returned malformed output. Please enter lines manually.");
  }
  const lines = mapAiLines(parsed, priceItems);

  const totals = previewTotals(lines, account.tax_rate_bps, account.default_deposit_pct);

  const estimate = await estimatesRepo.createEstimate(client, {
    account_id: accountId,
    customer_id: input.customerId ?? null,
    title: input.title,
    currency: account.currency,
    tax_rate_bps: account.tax_rate_bps,
    deposit_pct: account.default_deposit_pct,
    created_by: userId,
  });
  await estimatesRepo.replaceLines(
    client,
    accountId,
    estimate.id,
    lines.map((l, i) => ({
      account_id: accountId,
      estimate_id: estimate.id,
      position: i,
      price_item_id: l.priceItemId,
      description: l.description,
      quantity: l.quantity,
      unit: l.unit,
      unit_price_cents: l.unitPriceCents,
      source: l.source,
      confidence: l.confidence,
    }))
  );
  await estimatesRepo.setTotals(client, accountId, estimate.id, {
    subtotal_cents: totals.subtotalCents,
    tax_cents: totals.taxCents,
    total_cents: totals.totalCents,
  });
  await aiRunsRepo.insertRun(client, {
    account_id: accountId,
    user_id: userId,
    kind: "estimate_draft",
    model: process.env.LLM_MODEL ?? null,
    input_tokens: usage?.input_tokens ?? null,
    output_tokens: usage?.output_tokens ?? null,
    latency_ms: Date.now() - t0,
    status: "ok",
  });
  await auditRepo.logEvent(client, {
    account_id: accountId,
    actor_id: userId,
    entity: "estimate",
    entity_id: estimate.id,
    action: "ai_draft_created",
    diff: { lines: lines.length, unpriced: lines.filter((l) => l.unitPriceCents === null).length },
  });
  track(userId, "ai_draft_requested", {
    account_id: accountId,
    estimate_id: estimate.id,
    lines: lines.length,
    unpriced: lines.filter((l) => l.unitPriceCents === null).length,
    latency_ms: Date.now() - t0,
  });

  return {
    estimateId: estimate.id,
    lines,
    assumptions: parsed.assumptions,
    questions: parsed.questions,
    totals,
  };
}
