import Link from "next/link";
import { requireAccountView, listEstimatesView } from "@/lib/api/server";
import { StatusBadge } from "@/components/StatusBadge";
import { formatCents, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function EstimatesPage() {
  const account = await requireAccountView();
  const estimates = await listEstimatesView(account.id);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Estimates</h1>
        <Link
          href="/estimates/new"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
        >
          + New estimate
        </Link>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <th className="px-3 py-2">#</th>
              <th className="px-3 py-2">Title</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2 text-right">Total</th>
              <th className="px-3 py-2">Created</th>
            </tr>
          </thead>
          <tbody>
            {estimates.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                  No estimates yet.
                </td>
              </tr>
            ) : (
              estimates.map((e) => (
                <tr key={e.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                  <td className="px-3 py-2 font-mono text-xs">{e.number}</td>
                  <td className="px-3 py-2">
                    <Link href={`/estimates/${e.id}`} className="font-medium hover:underline">
                      {e.title}
                    </Link>
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge status={e.status} />
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatCents(e.total_cents, e.currency)}</td>
                  <td className="px-3 py-2 text-slate-500">{formatDate(e.created_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
