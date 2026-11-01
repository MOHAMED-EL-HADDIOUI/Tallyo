import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { getPublicProposalView } from "@/lib/api/server";
import { RateLimitError } from "@/lib/api/ratelimit";
import { ProposalActions } from "@/components/ProposalActions";
import { StatusBadge } from "@/components/StatusBadge";
import { formatCents, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

/** Public proposal page — no account needed; access via the unguessable token. */
export default async function ProposalPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ paid?: string }>;
}) {
  const { token } = await params;
  const { paid } = await searchParams;
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || h.get("x-real-ip") || "";
  let view;
  try {
    view = await getPublicProposalView(token, ip || undefined);
  } catch (e) {
    if (e instanceof RateLimitError) {
      return (
        <main className="mx-auto min-h-screen max-w-2xl p-4 sm:p-8">
          <p className="text-sm text-amber-600">Too many requests — please wait a minute and open the link again.</p>
        </main>
      );
    }
    throw e;
  }
  if (!view || !view.found) notFound();

  const open = view.status === "sent" && !view.expired;

  return (
    <main className="mx-auto min-h-screen max-w-2xl p-4 sm:p-8">
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Proposal</h1>
          <p className="text-lg">{view.title}</p>
          <StatusBadge status={view.status} />
          {view.expired ? <p className="text-sm text-amber-600">This proposal expired on {formatDate(view.expiresAt)}.</p> : null}
          {paid === "1" ? (
            <p className="rounded-lg bg-emerald-50 p-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
              Payment received — thank you!
            </p>
          ) : null}
        </header>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-3 py-2">Description</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2">Unit</th>
                <th className="px-3 py-2 text-right">Unit price</th>
                <th className="px-3 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {view.lines.map((l, i) => (
                <tr key={i} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                  <td className="px-3 py-2">{l.description}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{l.quantity}</td>
                  <td className="px-3 py-2">{l.unit}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {l.unitPriceCents === null ? "—" : formatCents(l.unitPriceCents, view.currency)}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {l.totalCents === null ? "—" : formatCents(l.totalCents, view.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="text-sm">
              <tr>
                <td colSpan={4} className="px-3 py-2 text-right text-slate-500">Subtotal</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatCents(view.subtotalCents, view.currency)}</td>
              </tr>
              <tr>
                <td colSpan={4} className="px-3 py-2 text-right text-slate-500">Tax</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatCents(view.taxCents, view.currency)}</td>
              </tr>
              <tr className="font-bold">
                <td colSpan={4} className="px-3 py-2 text-right">Total</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatCents(view.totalCents, view.currency)}</td>
              </tr>
              {view.depositCents > 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-2 text-right text-slate-500">
                    Deposit due ({view.depositPct}%)
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatCents(view.depositCents, view.currency)}</td>
                </tr>
              ) : null}
            </tfoot>
          </table>
        </div>

        {view.acceptedAt ? (
          <p className="text-sm text-emerald-700 dark:text-emerald-400">
            Accepted by {view.acceptedName ?? "the customer"} on {formatDate(view.acceptedAt)}.
          </p>
        ) : open ? (
          <ProposalActions
            token={token}
            depositCents={view.depositCents}
            currency={view.currency}
            depositCheckoutEnabled={view.depositCheckoutEnabled}
            alreadyAccepted={false}
          />
        ) : (
          <p className="text-sm text-slate-500">This proposal is no longer open.</p>
        )}

        <p className="text-xs text-slate-400">
          Accepting records your name, the time and your IP address as proof of acceptance. This page is
          private to you — please don&apos;t share the link.
        </p>
      </div>
    </main>
  );
}
