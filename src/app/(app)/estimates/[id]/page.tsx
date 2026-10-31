import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  getEstimateView,
  getMyAccountView,
  getProposalForEstimateView,
  listCustomersView,
  listPhotosView,
} from "@/lib/api/server";
import { EstimateEditor } from "@/components/EstimateEditor";
import { StatusBadge } from "@/components/StatusBadge";
import { formatCents, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function EstimatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await getMyAccountView();
  if (!account) redirect("/onboarding");

  let estimate;
  try {
    estimate = await getEstimateView(account.id, id);
  } catch {
    notFound();
  }

  const [customers, proposal, photos] = await Promise.all([
    listCustomersView(account.id),
    getProposalForEstimateView(account.id, estimate!.id),
    listPhotosView(account.id, estimate!.id).catch(() => []),
  ]);

  const proposalUrl = proposal
    ? `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/p/${proposal.public_token}`
    : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/estimates" className="text-sm text-slate-500 hover:underline">
          ← Estimates
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">
          {estimate!.title}{" "}
          <span className="ml-1 align-middle font-mono text-sm font-normal text-slate-400">
            #{estimate!.number}
          </span>
        </h1>
        <StatusBadge status={estimate!.status} />
      </div>

      {estimate!.status !== "draft" ? (
        <div className="rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-800">
          <div>Sent: {formatDate(estimate!.sentAt)}</div>
          {estimate!.acceptedAt ? <div>Accepted: {formatDate(estimate!.acceptedAt)}</div> : null}
          <div className="mt-1 font-semibold">
            Total: {formatCents(estimate!.totalCents, estimate!.currency)} · Deposit:{" "}
            {formatCents(estimate!.depositCents, estimate!.currency)}
          </div>
        </div>
      ) : null}

      <EstimateEditor
        estimate={estimate!}
        customers={customers.map((c) => ({ id: c.id, name: c.name }))}
        proposalUrl={proposalUrl}
        photos={photos}
      />
    </div>
  );
}
