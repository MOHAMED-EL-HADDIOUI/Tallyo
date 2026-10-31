import Link from "next/link";
import { getDashboardView, requireAccountView } from "@/lib/api/server";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { formatCents, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const account = await requireAccountView();
  const dash = await getDashboardView(account.id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <Link
          href="/estimates/new"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
        >
          + New estimate
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Proposals sent" value={String(dash.sent)} />
        <StatCard label="Viewed" value={String(dash.viewed)} />
        <StatCard label="Accepted" value={String(dash.accepted)} />
        <StatCard label="Outstanding" value={formatCents(dash.outstandingCents, dash.currency)} />
      </div>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Recent estimates
        </h2>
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
              {dash.recent.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                    No estimates yet. Create your first one — dictate a voice note and let the AI draft it.
                  </td>
                </tr>
              ) : (
                dash.recent.map((e) => (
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
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatCents(e.totalCents, e.currency)}
                    </td>
                    <td className="px-3 py-2 text-slate-500">{formatDate(e.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
