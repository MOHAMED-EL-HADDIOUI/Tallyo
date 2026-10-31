"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postDraftEstimate } from "@/lib/api/client";
import { createEmptyEstimateAction } from "@/app/(app)/estimates/actions";
import { VoiceInput } from "./VoiceInput";

type CustomerOption = { id: string; name: string };

export function NewEstimateForm({
  accountId,
  customers,
}: {
  accountId: string;
  customers: CustomerOption[];
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [customerId, setCustomerId] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onAiDraft() {
    setBusy(true);
    setError(null);
    try {
      if (!title.trim()) throw new Error("Give the estimate a title first");
      if (notes.trim().length < 5) throw new Error("Describe the job in the notes (min 5 characters)");
      const res = await postDraftEstimate({
        accountId,
        title: title.trim(),
        customerId: customerId || null,
        notes: notes.trim(),
      });
      router.push(`/estimates/${res.estimateId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Draft failed");
      setBusy(false);
    }
  }

  async function onEmpty() {
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.set("title", title.trim() || "Untitled estimate");
      if (customerId) fd.set("customerId", customerId);
      const res = await createEmptyEstimateAction(fd);
      router.push(`/estimates/${res.estimateId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create estimate");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium">Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Roof replacement — 12 Oak St"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Customer (optional)</label>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">— none —</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <label className="block text-sm font-medium">Site notes</label>
          <VoiceInput value={notes} onChange={setNotes} />
        </div>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={6}
          placeholder="Dictate or type what you saw: '20 squares of architectural shingle, tear-off, new ridge vent, 2 skylights flashing, dumpster…'"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <p className="mt-1 text-xs text-slate-500">
          The AI drafts line items from your notes and prices them from your price book. You review everything
          before sending — it never invents prices.
        </p>
      </div>

      {error ? <p className="text-sm text-red-600 dark:text-red-400">{error}</p> : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onAiDraft}
          disabled={busy}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
        >
          {busy ? "Drafting…" : "✨ AI draft from notes"}
        </button>
        <button
          type="button"
          onClick={onEmpty}
          disabled={busy}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          Create empty estimate
        </button>
      </div>
    </div>
  );
}
