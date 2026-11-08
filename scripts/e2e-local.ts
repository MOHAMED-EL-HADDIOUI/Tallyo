/**
 * End-to-end integration test against a LOCAL Supabase stack (Docker).
 *
 * Prereqs:
 *   npx supabase start                 # applies supabase/migrations automatically
 *   npx supabase status                # copy the local keys into .env.local
 *
 * Run from the repo root:
 *   NODE_OPTIONS="--conditions=react-server" npx tsx scripts/e2e-local.ts
 *
 * The react-server condition makes the `server-only` package a no-op so the
 * DAL can be imported outside Next.js.
 */
import { readFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as accountsService from "@/lib/services/accounts.service";
import * as customersService from "@/lib/services/customers.service";
import * as priceBookService from "@/lib/services/priceBook.service";
import * as estimatesService from "@/lib/services/estimates.service";
import * as proposalsService from "@/lib/services/proposals.service";
import * as invoicesService from "@/lib/services/invoices.service";
import * as aiDraftService from "@/lib/services/aiDraft.service";

// load .env.local (keys are local/dev values only)
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (m) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
}

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const ANON =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const SERVICE = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
if (!URL || !ANON || !SERVICE) {
  console.error("Missing Supabase env. Run `npx supabase status` and fill .env.local first.");
  process.exit(2);
}

let failures = 0;
function check(name: string, cond: boolean, detail?: unknown): void {
  if (cond) console.log(`PASS ${name}`);
  else {
    failures += 1;
    console.error(`FAIL ${name}`, detail ?? "");
  }
}

function userClient(jwt: string): SupabaseClient {
  return createClient(URL, ANON, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function makeUser(admin: SupabaseClient, email: string, password: string) {
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`);
  const anon = createClient(URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: signIn, error: signErr } = await anon.auth.signInWithPassword({ email, password });
  if (signErr || !signIn.session) throw new Error(`signIn failed: ${signErr?.message}`);
  return { id: data.user.id, jwt: signIn.session.access_token };
}

async function main(): Promise<void> {
  const admin = createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });

  // random suffix so re-runs against the same local DB don't collide on emails
  const run = Date.now().toString(36);
  const userA = await makeUser(admin, `owner-a-${run}@e2e.test`, "Passw0rd-e2e");
  const userB = await makeUser(admin, `owner-b-${run}@e2e.test`, "Passw0rd-e2e");
  const clientA = userClient(userA.jwt);
  const clientB = userClient(userB.jwt);

  const accountA = await accountsService.createMyAccount(clientA, { name: "Acme Roofing", trade: "roofing" });
  const accountB = await accountsService.createMyAccount(clientB, { name: "Beta HVAC", trade: "hvac" });
  check("create_account A returns uuid", /^[0-9a-f-]{36}$/i.test(accountA), accountA);
  check("accounts differ", accountA !== accountB);

  const acctViewA = await accountsService.getMyAccount(clientA, userA.id);
  check("getMyAccount A is owner", acctViewA?.id === accountA && acctViewA.role === "owner");
  const membershipLeak = await accountsService.getMyAccount(clientB, userA.id);
  check("RLS: B cannot see A's membership", membershipLeak === null);

  // ---- customer + price book ----
  const customer = await customersService.createCustomer(clientA, accountA, {
    name: "Jane Doe",
    email: "jane@e2e.test",
  });
  const customerId = (customer as unknown as { id: string }).id;
  const item = await priceBookService.addPriceItem(clientA, accountA, {
    name: "Shingle bundle",
    unit: "bundle",
    unitPriceCents: 1999,
  });
  const itemId = (item as unknown as { id: string }).id;
  check("customer + price item created", Boolean(customerId) && Boolean(itemId));

  // ---- estimate lifecycle ----
  const { estimateId } = await estimatesService.createEmptyEstimate(clientA, accountA, userA.id, {
    title: "E2E roof",
    customerId,
  });
  const pricedLines = [
    { priceItemId: itemId, description: "Shingles", quantity: 2.5, unit: "bundle", unitPriceCents: 1999, source: "catalog" as const },
    { description: "Labor flat fee", quantity: 1, unit: "job", unitPriceCents: 5000, source: "manual" as const },
  ];
  const view = await estimatesService.updateDraft(clientA, accountA, userA.id, {
    estimateId,
    title: "E2E roof",
    customerId,
    taxRateBps: 2000,
    depositPct: 30,
    lines: pricedLines,
  });
  check("totals: subtotal 9998", view.subtotalCents === 9998, view.subtotalCents);
  check("totals: tax 2000", view.taxCents === 2000, view.taxCents);
  check("totals: total 11998", view.totalCents === 11998, view.totalCents);
  check("totals: deposit 3599", view.depositCents === 3599, view.depositCents);

  // unpriced line blocks sending
  await estimatesService.updateDraft(clientA, accountA, userA.id, {
    estimateId,
    title: "E2E roof",
    taxRateBps: 2000,
    depositPct: 30,
    lines: [{ description: "Mystery", quantity: 1, unit: "ea", unitPriceCents: null, source: "ai" as const }],
  });
  let sendBlocked = false;
  try {
    await estimatesService.sendProposal(clientA, accountA, userA.id, { estimateId });
  } catch {
    sendBlocked = true;
  }
  check("send blocked while a line needs price", sendBlocked);

  // restore priced lines, then send
  await estimatesService.updateDraft(clientA, accountA, userA.id, {
    estimateId,
    title: "E2E roof",
    customerId,
    taxRateBps: 2000,
    depositPct: 30,
    lines: pricedLines,
  });
  const sent = await estimatesService.sendProposal(clientA, accountA, userA.id, {
    estimateId,
    email: "jane@e2e.test",
  });
  check("proposal token issued", sent.token.length >= 24, sent.token.length);
  const afterSend = await estimatesService.getEstimateView(clientA, accountA, estimateId);
  check("estimate locked as sent", afterSend.status === "sent");

  let lockBlocked = false;
  try {
    await estimatesService.updateDraft(clientA, accountA, userA.id, {
      estimateId,
      title: "x",
      taxRateBps: 0,
      depositPct: 0,
      lines: [{ description: "x", quantity: 1, unit: "ea", unitPriceCents: 1, source: "manual" as const }],
    });
  } catch {
    lockBlocked = true;
  }
  check("draft edit blocked after send (service lock)", lockBlocked);

  // ---- public proposal view (admin/secret client) ----
  const pub = await proposalsService.getPublicProposalView(admin, sent.token);
  check("public view found", pub?.found === true);
  check("public view lines+totals", pub !== null && pub.lines.length === 2 && pub.totalCents === 11998);
  check(
    "public view leaks no tenant internals",
    pub !== null && !("account_id" in pub) && !JSON.stringify(pub).includes(accountA)
  );
  const bad = await proposalsService.getPublicProposalView(admin, "x".repeat(48));
  check("unknown token -> not found", bad === null || bad.found === false);

  // ---- RLS isolation (user B) ----
  const bEstimates = await clientB.from("estimates").select("id");
  check("RLS: B sees zero estimates", !bEstimates.error && (bEstimates.data ?? []).length === 0, bEstimates.error?.message);
  const bCross = await clientB.from("estimates").select("id").eq("account_id", accountA);
  check("RLS: B cannot read A's estimates", (bCross.data ?? []).length === 0);
  const bItems = await clientB.from("price_items").select("id").eq("account_id", accountA);
  check("RLS: B cannot read A's price items", (bItems.data ?? []).length === 0);
  const bInsert = await clientB.from("estimates").insert({ account_id: accountA, title: "intruder" });
  check("RLS: B insert into A blocked", bInsert.error !== null, bInsert.error?.message);
  const bUpdate = await clientB.from("estimates").update({ title: "hacked" }).eq("id", estimateId);
  check("RLS: B update on A's estimate hits 0 rows", !bUpdate.error && (bUpdate.data ?? []).length === 0, bUpdate.error?.message);
  const aCount = await clientA.from("estimates").select("id", { count: "exact" }).eq("account_id", accountA);
  check("A still sees own estimate", aCount.count === 1, aCount.count);

  // ---- public accept -> invoice ----
  const acc = await estimatesService.acceptProposalPublic(admin, sent.token, { name: "Jane Doe", ip: "203.0.113.9" });
  check("accept runs", acc.alreadyAccepted === false && acc.estimateId === estimateId);
  const acc2 = await estimatesService.acceptProposalPublic(admin, sent.token, { name: "Jane Doe", ip: "203.0.113.9" });
  check("accept is idempotent", acc2.alreadyAccepted === true);
  const acceptedView = await estimatesService.getEstimateView(clientA, accountA, estimateId);
  check("estimate accepted", acceptedView.status === "accepted" && acceptedView.acceptedAt !== null);

  const invoices = await invoicesService.listInvoices(clientA, accountA);
  check("invoice created on accept", invoices.length === 1, invoices.length);
  const invoice = invoices[0] as unknown as { id: string; status: string; total_cents: number };
  check("invoice amount = estimate total", invoice.total_cents === 11998 && invoice.status !== "paid");

  // ---- manual payment ----
  await invoicesService.markPaidManual(clientA, accountA, userA.id, invoice.id);
  const after = await invoicesService.listInvoices(clientA, accountA);
  const paidInvoice = after[0] as unknown as { status: string };
  check("invoice marked paid", paidInvoice.status === "paid");
  const pays = await clientA.from("payments").select("amount_cents").eq("invoice_id", invoice.id);
  const sum = (pays.data ?? []).reduce((s: number, p: { amount_cents: number }) => s + p.amount_cents, 0);
  check("payment recorded = total", sum === 11998, sum);

  let doubleBlocked = false;
  try {
    await invoicesService.markPaidManual(clientA, accountA, userA.id, invoice.id);
  } catch {
    doubleBlocked = true;
  }
  check("double payment blocked", doubleBlocked);

  // ---- decline flow ----
  const est2 = await estimatesService.createEmptyEstimate(clientA, accountA, userA.id, { title: "Declined one" });
  await estimatesService.updateDraft(clientA, accountA, userA.id, {
    estimateId: est2.estimateId,
    title: "Declined one",
    taxRateBps: 0,
    depositPct: 0,
    lines: [{ description: "Work", quantity: 1, unit: "job", unitPriceCents: 1000, source: "manual" as const }],
  });
  const sent2 = await estimatesService.sendProposal(clientA, accountA, userA.id, { estimateId: est2.estimateId });
  await estimatesService.declineProposalPublic(admin, sent2.token);
  const declinedView = await estimatesService.getEstimateView(clientA, accountA, est2.estimateId);
  check("proposal declined", declinedView.status === "declined");

  // ---- audit trail ----
  const audit = await clientA.from("audit_events").select("action").eq("account_id", accountA);
  const actions = (audit.data ?? []).map((r: { action: string }) => r.action);
  check(
    "audit has key events",
    ["estimate_created", "proposal_sent", "proposal_accepted", "invoice_marked_paid"].every((a) => actions.includes(a)),
    actions
  );

  // ---- keepalive ping ----
  const n = await accountsService.ping(admin);
  check("ping (keepalive cron) works", n >= 2, n);

  // ---- AI draft (only with a real key) ----
  const key = process.env.ANTHROPIC_API_KEY ?? "";
  if (key && !key.includes("dummy")) {
    const draft = await aiDraftService.createDraftFromNotes(clientA, accountA, userA.id, {
      title: "AI e2e",
      notes: "Customer needs ten bundles of shingles plus a flat labor fee",
    });
    check("AI draft produced lines", draft.lines.length >= 1, draft);
  } else {
    console.log("SKIP ai-draft: no real ANTHROPIC_API_KEY in .env.local");
  }

  console.log(failures === 0 ? "ALL E2E CHECKS PASSED" : `${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e: unknown) => {
  console.error("E2E crashed:", e);
  process.exit(1);
});
