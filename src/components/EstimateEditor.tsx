"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import type { EstimateView } from "@/lib/contracts";
import {
  deleteEstimateAction,
  sendProposalAction,
  updateDraftAction,
} from "@/app/(app)/estimates/actions";
import { CopyButton } from "./CopyButton";
import { PhotosUploader } from "./PhotosUploader";
import { formatCents } from "@/lib/format";

type EditLine = {
  priceItemId: string | null;
  description: string;
  quantity: string;
  unit: string;
  unitPriceCents: string; // "" = needs price
  source: "manual" | "catalog" | "ai";
  confidence: number | null;
};

type CustomerOption = { id: string; name: string };

export function EstimateEditor({
  estimate,
  customers,
  proposalUrl,
  photos,
}: {
  estimate: EstimateView;
  customers: CustomerOption[];
  proposalUrl: string | null;
  photos: { path: string; signedUrl: string }[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState(estimate.title);
  const [customerId, setCustomerId] = useState(estimate.customerId ?? "");
  const [taxRateBps, setTaxRateBps] = useState(String(estimate.taxRateBps));
  const [depositPct, setDepositPct] = useState(String(estimate.depositPct));
  const [validUntil, setValidUntil] = useState(estimate.validUntil ?? "");
  const [lines, setLines] = useState<EditLine[]>(
    estimate.lines.map((l) => ({
      priceItemId: l.priceItemId,
      description: l.description,
      quantity: String(l.quantity),
      unit: l.unit,
      unitPriceCents: l.unitPriceCents === null ? "" : String(l.unitPriceCents / 100),
      source: l.source,
      confidence: l.confidence,
    }))
  );
  type SaveState = { ok: boolean; error?: string };
  type SendState = { url: string | null; error?: string };
  const [saveState, saveAction, saving] = useActionState(
    async (_p: SaveState, formData: FormData): Promise<SaveState> => {
      try {
        await updateDraftAction(formData);
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : "Save failed" };
      }
    },
    { ok: false } satisfies SaveState
  );
  const [sendState, sendAction, sending] = useActionState(
    async (_p: SendState, formData: FormData): Promise<SendState> => {
      try {
        const r = await sendProposalAction(formData);
        return { url: r.url };
      } catch (e) {
        return { url: null, error: e instanceof Error ? e.message : "Send failed" };
      }
    },
    { url: null } satisfies SendState
  );
  const [sendEmail, setSendEmail] = useState("");

  const draft = estimate.status === "draft";

  function updateLine(i: number, patch: Partial<EditLine>) {
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  }

  function buildPayload(): string {
    return JSON.stringify({
      estimateId: estimate.id,
      title,
      customerId: customerId || null,
      taxRateBps: Math.round(Number(taxRateBps) || 0),
      depositPct: Math.round(Number(depositPct) || 0),
      validUntil: validUntil || null,
      lines: lines
        .filter((l) => l.description.trim() !== "")
        .map((l) => ({
          priceItemId: l.priceItemId,
          description: l.description,
          quantity: Number(l.quantity),
          unit: l.unit || "ea",
          unitPriceCents:
            l.unitPriceCents.trim() === "" ? null : Math.round(Number(l.unitPriceCents) * 100),
          source: l.source,
          confidence: l.confidence,
        })),
    });
  }

  // Client-side preview only; authoritative totals are recomputed server-side on save.
  const previewSubtotal = lines.reduce((s, l) => {
    const p = l.unitPriceCents.trim() === "" ? null : Math.round(Number(l.unitPriceCents) * 100);
    const q = Number(l.quantity) || 0;
    return s + (p === null ? 0 : Math.round(q * p));
  }, 0);
  const previewTax = Math.round((previewSubtotal * (Number(taxRateBps) || 0)) / 10_000);
  const previewTotal = previewSubtotal + previewTax;
  const unpriced = lines.filter((l) => l.unitPriceCents.trim() === "").length;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium">Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={!draft}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Customer</label>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            disabled={!draft}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">— none —</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Tax rate (%)</label>
          <input
            value={taxRateBps ? String(Number(taxRateBps) / 100) : ""}
            onChange={(e) => setTaxRateBps(String(Math.round(Number(e.target.value) * 100) || 0))}
            disabled={!draft}
            inputMode="decimal"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-sm font-medium">Deposit (%)</label>
            <input
              value={depositPct}
              onChange={(e) => setDepositPct(e.target.value)}
              disabled={!draft}
              inputMode="numeric"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Valid until</label>
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              disabled={!draft}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <th className="px-3 py-2">Description</th>
              <th className="px-3 py-2 w-24">Qty</th>
              <th className="px-3 py-2 w-20">Unit</th>
              <th className="px-3 py-2 w-28 text-right">Unit price</th>
              <th className="px-3 py-2 w-24 text-right">Total</th>
              {draft ? <th className="px-3 py-2 w-10" /> : null}
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => {
              const price = l.unitPriceCents.trim() === "" ? null : Math.round(Number(l.unitPriceCents) * 100);
              const total = price === null ? null : Math.round((Number(l.quantity) || 0) * price);
              return (
                <tr key={i} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                  <td className="px-3 py-1.5">
                    <input
                      value={l.description}
                      onChange={(e) => updateLine(i, { description: e.target.value })}
                      disabled={!draft}
                      className="w-full rounded border border-transparent bg-transparent px-1 py-1 text-sm focus:border-slate-300 disabled:opacity-70 dark:focus:border-slate-700"
                    />
                    {l.source === "ai" ? (
                      <span className="ml-1 rounded bg-violet-100 px-1 text-[10px] text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                        AI{typeof l.confidence === "number" ? ` ${(l.confidence * 100).toFixed(0)}%` : ""}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      value={l.quantity}
                      onChange={(e) => updateLine(i, { quantity: e.target.value })}
                      disabled={!draft}
                      inputMode="decimal"
                      className="w-full rounded border border-transparent bg-transparent px-1 py-1 text-right disabled:opacity-70 focus:border-slate-300 dark:focus:border-slate-700"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      value={l.unit}
                      onChange={(e) => updateLine(i, { unit: e.target.value })}
                      disabled={!draft}
                      className="w-full rounded border border-transparent bg-transparent px-1 py-1 disabled:opacity-70 focus:border-slate-300 dark:focus:border-slate-700"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      value={l.unitPriceCents}
                      onChange={(e) => updateLine(i, { unitPriceCents: e.target.value })}
                      disabled={!draft}
                      inputMode="decimal"
                      placeholder={price === null ? "needs price" : undefined}
                      className={`w-full rounded border bg-transparent px-1 py-1 text-right disabled:opacity-70 focus:border-slate-300 dark:focus:border-slate-700 ${
                        price === null ? "border-amber-400 text-amber-700 dark:text-amber-400" : "border-transparent"
                      }`}
                    />
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums">
                    {total === null ? <span className="text-amber-600">—</span> : formatCents(total, estimate.currency)}
                  </td>
                  {draft ? (
                    <td className="px-3 py-1.5 text-right">
                      <button
                        type="button"
                        onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}
                        className="text-slate-400 hover:text-red-600"
                        title="Remove line"
                      >
                        ✕
                      </button>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
        {draft ? (
          <div className="border-t border-slate-200 p-2 dark:border-slate-800">
            <button
              type="button"
              onClick={() =>
                setLines((ls) => [
                  ...ls,
                  { priceItemId: null, description: "", quantity: "1", unit: "ea", unitPriceCents: "", source: "manual", confidence: null },
                ])
              }
              className="rounded-md px-2 py-1 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              + Add line
            </button>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        <div className="text-sm tabular-nums">
          <div>Subtotal (priced lines): {formatCents(previewSubtotal, estimate.currency)}</div>
          <div>Tax: {formatCents(previewTax, estimate.currency)}</div>
          <div className="text-base font-bold">Total: {formatCents(previewTotal, estimate.currency)}</div>
          {unpriced > 0 ? (
            <div className="text-xs text-amber-600">⚠ {unpriced} line(s) need a price before sending</div>
          ) : null}
          <div className="mt-1 text-xs text-slate-500">
            Saved totals: {formatCents(estimate.subtotalCents, estimate.currency)} /{" "}
            {formatCents(estimate.taxCents, estimate.currency)} /{" "}
            <strong>{formatCents(estimate.totalCents, estimate.currency)}</strong> · deposit{" "}
            {formatCents(estimate.depositCents, estimate.currency)}
          </div>
        </div>
        {draft ? (
          <div className="flex gap-2">
            <form action={saveAction}>
              <input type="hidden" name="payload" value={buildPayload()} />
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                {saving ? "Saving…" : "Save draft"}
              </button>
            </form>
            <form action={deleteEstimateAction}>
              <input type="hidden" name="estimateId" value={estimate.id} />
              <button
                type="submit"
                onClick={() => setTimeout(() => router.push("/estimates"), 300)}
                className="rounded-lg px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
              >
                Delete
              </button>
            </form>
          </div>
        ) : null}
      </div>

      {saveState.error ? <p className="text-sm text-red-600 dark:text-red-400">{saveState.error}</p> : null}
      {saveState.ok && !saveState.error ? (
        <p className="text-sm text-emerald-700 dark:text-emerald-400">Draft saved. Totals recomputed.</p>
      ) : null}

      <div className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Proposal
        </h2>
        {proposalUrl ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <a href={proposalUrl} target="_blank" className="break-all text-blue-700 underline dark:text-blue-400">
              {proposalUrl}
            </a>
            <CopyButton text={proposalUrl} />
          </div>
        ) : draft ? (
          <form action={sendAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="estimateId" value={estimate.id} />
            <div>
              <label className="mb-1 block text-xs font-medium">Email to customer (optional)</label>
              <input
                type="email"
                name="email"
                value={sendEmail}
                onChange={(e) => setSendEmail(e.target.value)}
                placeholder="customer@example.com"
                className="w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <button
              type="submit"
              disabled={sending || unpriced > 0 || previewTotal <= 0}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
            >
              {sending ? "Sending…" : "Send proposal"}
            </button>
          </form>
        ) : (
          <p className="text-sm text-slate-500">Proposal already sent.</p>
        )}
        {sendState.error ? <p className="text-sm text-red-600 dark:text-red-400">{sendState.error}</p> : null}
        {sendState.url ? (
          <p className="text-sm text-emerald-700 dark:text-emerald-400">
            Proposal sent! Link:{" "}
            <a href={sendState.url} className="underline">
              {sendState.url}
            </a>{" "}
            <CopyButton text={sendState.url} />
          </p>
        ) : null}
      </div>

      <div className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Site photos
        </h2>
        <PhotosUploader estimateId={estimate.id} />
        {photos.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {photos.map((p) => (
              <a key={p.path} href={p.signedUrl} target="_blank" className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.signedUrl} alt={p.path} className="h-24 w-24 object-cover" />
              </a>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No photos yet.</p>
        )}
      </div>
    </div>
  );
}
