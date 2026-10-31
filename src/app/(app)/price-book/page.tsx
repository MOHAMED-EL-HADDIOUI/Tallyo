import { requireAccountView, listPriceItemsView } from "@/lib/api/server";
import { PriceBookTools } from "@/components/PriceBookTools";
import { togglePriceItemActiveAction } from "./actions";
import { formatCents } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function PriceBookPage() {
  const account = await requireAccountView();
  const items = await listPriceItemsView(account.id);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Price book</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Your real prices. The AI only matches notes to these items — it never invents prices.
          </p>
        </div>
      </div>

      <PriceBookTools />

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <th className="px-3 py-2">Name</th>
              <th className="px-3 py-2">SKU</th>
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2">Unit</th>
              <th className="px-3 py-2 text-right">Cost</th>
              <th className="px-3 py-2 text-right">Price</th>
              <th className="px-3 py-2">Active</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-slate-500">
                  Empty. Add items, import a CSV, or load the starter pack for your trade.
                </td>
              </tr>
            ) : (
              items.map((i) => (
                <tr key={i.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                  <td className="px-3 py-2 font-medium">{i.name}</td>
                  <td className="px-3 py-2 font-mono text-xs">{i.sku ?? "—"}</td>
                  <td className="px-3 py-2">{i.category ?? "—"}</td>
                  <td className="px-3 py-2">{i.unit}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {i.unit_cost_cents === null ? "—" : formatCents(i.unit_cost_cents, account.currency)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatCents(i.unit_price_cents, account.currency)}</td>
                  <td className="px-3 py-2">
                    <form action={togglePriceItemActiveAction}>
                      <input type="hidden" name="id" value={i.id} />
                      <input type="hidden" name="active" value={String(!i.active)} />
                      <button className="text-xs text-slate-500 underline">{i.active ? "deactivate" : "activate"}</button>
                    </form>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
