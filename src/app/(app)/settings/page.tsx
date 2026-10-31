import { getMyAccountView } from "@/lib/api/server";
import { TRADES } from "@/lib/contracts";
import { updateAccountAction } from "./actions";
import { bpsToPct } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const account = await getMyAccountView();

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
      <form
        action={updateAccountAction}
        className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
      >
        <div>
          <label className="mb-1 block text-sm font-medium">Business name</label>
          <input
            name="name"
            defaultValue={account!.name}
            required
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Trade</label>
          <select
            name="trade"
            defaultValue={account!.trade}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            {TRADES.map((t) => (
              <option key={t} value={t}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Currency (ISO code)</label>
          <input
            name="currency"
            defaultValue={account!.currency}
            maxLength={3}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Tax rate (%)</label>
          <input
            name="taxRatePct"
            defaultValue={bpsToPct(account!.taxRateBps)}
            inputMode="decimal"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Default deposit (%)</label>
          <input
            name="defaultDepositPct"
            defaultValue={account!.defaultDepositPct}
            inputMode="numeric"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
        >
          Save settings
        </button>
      </form>
      <p className="text-xs text-slate-500">
        Role: {account!.role}. Free-tier note: upgrade Vercel and Supabase to Pro before charging customers.
      </p>
    </div>
  );
}
