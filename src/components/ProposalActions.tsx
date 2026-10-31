"use client";

import { useActionState, useState } from "react";
import {
  acceptProposalAction,
  createDepositCheckoutAction,
  declineProposalAction,
} from "@/app/p/actions";

export function ProposalActions({
  token,
  depositCents,
  currency,
  depositCheckoutEnabled,
  alreadyAccepted,
}: {
  token: string;
  depositCents: number;
  currency: string;
  depositCheckoutEnabled: boolean;
  alreadyAccepted: boolean;
}) {
  const [name, setName] = useState("");
  type AcceptState = { done: boolean; error?: string };
  type DeclineState = { done: boolean };
  const [acceptState, acceptAction, accepting] = useActionState(
    async (_p: AcceptState, formData: FormData): Promise<AcceptState> => {
      try {
        await acceptProposalAction(formData);
        return { done: true };
      } catch (e) {
        return { done: false, error: e instanceof Error ? e.message : "Could not accept" };
      }
    },
    { done: alreadyAccepted } satisfies AcceptState
  );
  const [declineState, declineAction, declining] = useActionState(
    async (_p: DeclineState, formData: FormData): Promise<DeclineState> => {
      await declineProposalAction(formData);
      return { done: true };
    },
    { done: false } satisfies DeclineState
  );
  const [payUrl, setPayUrl] = useState<string | null>(null);

  if (acceptState.done) {
    return (
      <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100">
        <p className="font-semibold">✅ Proposal accepted — thank you!</p>
        {depositCents > 0 ? (
          <p className="mt-1 text-sm">
            A deposit of <strong>{(depositCents / 100).toFixed(2)} {currency}</strong> is due.{" "}
            {depositCheckoutEnabled ? "Use the pay button below." : "Your contractor will send payment instructions."}
          </p>
        ) : null}
      </div>
    );
  }

  if (declineState.done) {
    return (
      <div className="rounded-xl border border-slate-300 bg-slate-50 p-4 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
        Proposal declined. Thank you for letting us know.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <form action={acceptAction} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="token" value={token} />
        <div>
          <label className="mb-1 block text-sm font-medium">Your full name (accepts the proposal)</label>
          <input
            name="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jane Homeowner"
            className="w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <button
          type="submit"
          disabled={accepting}
          className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {accepting ? "Accepting…" : "Accept proposal"}
        </button>
        <form action={declineAction}>
          <input type="hidden" name="token" value={token} />
          <button
            type="submit"
            disabled={declining}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Decline
          </button>
        </form>
      </form>
      {acceptState.error ? <p className="text-sm text-red-600 dark:text-red-400">{acceptState.error}</p> : null}
      {depositCents > 0 && depositCheckoutEnabled ? (
        <form
          action={async (formData: FormData) => {
            const r = await createDepositCheckoutAction(formData);
            setPayUrl(r.url);
            window.location.href = r.url;
          }}
        >
          <input type="hidden" name="token" value={token} />
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
          >
            Pay deposit ({(depositCents / 100).toFixed(2)} {currency})
          </button>
          {payUrl ? <p className="mt-1 text-xs text-slate-500">Redirecting to secure checkout…</p> : null}
        </form>
      ) : null}
    </div>
  );
}
