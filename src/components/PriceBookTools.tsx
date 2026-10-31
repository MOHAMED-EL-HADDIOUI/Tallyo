"use client";

import { useState } from "react";
import {
  addPriceItemAction,
  importCsvAction,
  loadStarterPackAction,
} from "@/app/(app)/price-book/actions";

export function PriceBookTools() {
  const [open, setOpen] = useState<"add" | "csv" | null>(null);
  const [csvResult, setCsvResult] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setOpen(open === "add" ? null : "add")}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
        >
          + Add item
        </button>
        <button
          onClick={() => setOpen(open === "csv" ? null : "csv")}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          Import CSV
        </button>
        <form action={async () => { await loadStarterPackAction(); }}>
          <button
            type="submit"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Load trade starter pack
          </button>
        </form>
      </div>

      {open === "add" ? (
        <form
          action={addPriceItemAction}
          className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-4 text-sm sm:grid-cols-6"
        >
          <input name="name" required placeholder="Name *" className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
          <input name="sku" placeholder="SKU" className="rounded-lg border border-slate-300 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
          <input name="category" placeholder="Category" className="rounded-lg border border-slate-300 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
          <input name="unit" defaultValue="ea" placeholder="Unit" className="rounded-lg border border-slate-300 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
          <input name="unitCost" placeholder="Cost $" className="rounded-lg border border-slate-300 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
          <div className="flex gap-1">
            <input name="unitPrice" required placeholder="Price $ *" className="w-full rounded-lg border border-slate-300 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
            <button className="rounded-lg bg-slate-900 px-3 py-1.5 text-white dark:bg-slate-100 dark:text-slate-900">Add</button>
          </div>
        </form>
      ) : null}

      {open === "csv" ? (
        <form
          action={async (formData: FormData) => {
            const r = await importCsvAction(formData);
            setCsvResult(`Imported ${r.inserted} items${r.skipped ? `, skipped ${r.skipped}` : ""}.`);
          }}
          className="space-y-2 rounded-xl border border-slate-200 p-4"
        >
          <p className="text-xs text-slate-500">
            Paste CSV with a header row: <code>name,sku,category,unit,unit_cost,price</code>. Prices like
            <code> $45.00 </code> are fine.
          </p>
          <textarea
            name="csv"
            rows={6}
            required
            placeholder={"name,sku,category,unit,unit_cost,price\nArchitectural shingle,SH-01,Roofing,sq,18.50,$45.00"}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
          />
          <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900">
            Import
          </button>
          {csvResult ? <p className="text-sm text-emerald-700 dark:text-emerald-400">{csvResult}</p> : null}
        </form>
      ) : null}
    </div>
  );
}
