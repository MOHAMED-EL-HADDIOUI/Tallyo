import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getSessionUser } from "@/lib/api/server";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  const { error } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-1 text-center">
          <h1 className="text-3xl font-bold tracking-tight">Tallyo</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Quote-to-cash for trade contractors. Sign in to continue.
          </p>
        </div>
        {error === "auth" ? (
          <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
            That sign-in link is invalid or has expired. Request a new one.
          </p>
        ) : null}
        <LoginForm />
        <p className="text-center text-xs text-slate-400">
          By continuing you agree to our{" "}
          <a className="underline" href="/legal/terms">Terms</a> and{" "}
          <a className="underline" href="/legal/privacy">Privacy Policy</a>.
        </p>
      </div>
    </main>
  );
}
