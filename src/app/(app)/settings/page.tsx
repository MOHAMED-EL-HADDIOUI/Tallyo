import { requireAccountView, getDepositStatusView } from "@/lib/api/server";
import { TRADES } from "@/lib/contracts";
import { startStripeOnboardingAction, updateAccountAction } from "./actions";
import { bpsToPct } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ stripe?: string }>;
}) {
  const account = await requireAccountView();
  const sp = await searchParams;
  const deposit = await getDepositStatusView(account.id);

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
      {sp.stripe === "return" ? (
        <p className="rounded-lg bg-emerald-50 p-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          Stripe onboarding returned. Status below reflects your connected account.
        </p>
      ) : null}
      {sp.stripe === "refresh" ? (
        <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Stripe onboarding was not completed. Try again when ready.
        </p>
      ) : null}
      <form
        action={updateAccountAction}
        className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
      >
        <div>
          <label className="mb-1 block text-sm font-medium">Business name</label>
          <input
            name="name"
            defaultValue={account.name}
            required
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Trade</label>
          <select
            name="trade"
            defaultValue={account.trade}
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
            defaultValue={account.currency}
            maxLength={3}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm uppercase dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Tax rate (%)</label>
          <input
            name="taxRatePct"
            defaultValue={bpsToPct(account.taxRateBps)}
            inputMode="decimal"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Default deposit (%)</label>
          <input
            name="defaultDepositPct"
            defaultValue={account.defaultDepositPct}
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
      <section className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        <h2 className="text-sm font-semibold">Online deposits (Stripe Connect)</h2>
        {!deposit.configured ? (
          <p className="text-sm text-slate-500">Set <code>STRIPE_SECRET_KEY</code> to enable deposit checkout.</p>
        ) : deposit.chargesEnabled ? (
          <p className="text-sm text-emerald-700 dark:text-emerald-400">Connected and ready to accept deposits.</p>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {deposit.connected ? "Onboarding incomplete." : "Not connected."} Connect a Stripe Express account to collect deposits on proposals.
          </p>
        )}
        {deposit.configured && (account.role === "owner" || account.role === "admin") ? (
          <form action={startStripeOnboardingAction}>
            <button
              type="submit"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900"
            >
              {deposit.connected ? "Continue Stripe onboarding" : "Connect Stripe"}
            </button>
          </form>
        ) : null}
      </section>
      <p className="text-xs text-slate-500">
        Role: {account.role}. Free-tier note: upgrade Vercel and Supabase to Pro before charging customers.
      </p>
    </div>
  );
}
