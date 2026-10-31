import { requireAccountView, listInvoicesView } from "@/lib/api/server";
import { StatusBadge } from "@/components/StatusBadge";
import { markInvoicePaidAction } from "./actions";
import { formatCents, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function InvoicesPage() {
  const account = await requireAccountView();
  const invoices = await listInvoicesView(account.id);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Invoices</h1>
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <th className="px-3 py-2">#</th>
              <th className="px-3 py-2">Estimate</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2 text-right">Total</th>
              <th className="px-3 py-2">Due</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {invoices.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                  Invoices are created when a customer accepts a proposal.
                </td>
              </tr>
            ) : (
              invoices.map((i) => (
                <tr key={i.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                  <td className="px-3 py-2 font-mono text-xs">{i.number}</td>
                  <td className="px-3 py-2">
                    {i.estimate ? `${i.estimate.title} (#${i.estimate.number})` : "—"}
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge status={i.status} />
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatCents(i.total_cents, account.currency)}
                  </td>
                  <td className="px-3 py-2 text-slate-500">{formatDate(i.due_date)}</td>
                  <td className="px-3 py-2 text-right">
                    {i.status === "unpaid" || i.status === "partial" ? (
                      <form action={markInvoicePaidAction}>
                        <input type="hidden" name="invoiceId" value={i.id} />
                        <button className="rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800">
                          Mark paid
                        </button>
                      </form>
                    ) : null}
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
