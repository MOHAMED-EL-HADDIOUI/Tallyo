import { redirect } from "next/navigation";
import { TRADES } from "@/lib/contracts";
import { getMyAccountView, getSessionUser } from "@/lib/api/server";
import { createAccountAction } from "@/app/(auth)/actions";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const account = await getMyAccountView();
  if (account) redirect("/dashboard");

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-1 text-center">
          <h1 className="text-3xl font-bold tracking-tight">Tallyo</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Set up your business to send your first AI-drafted quote in minutes.
          </p>
        </div>
        <form action={createAccountAction} className="space-y-3">
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-medium">
              Business name
            </label>
            <input
              id="name"
              name="name"
              required
              placeholder="Acme Roofing LLC"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div>
            <label htmlFor="trade" className="mb-1 block text-sm font-medium">
              Your trade
            </label>
            <select
              id="trade"
              name="trade"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {TRADES.map((t) => (
                <option key={t} value={t}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
          >
            Create my workspace
          </button>
        </form>
      </div>
    </main>
  );
}
