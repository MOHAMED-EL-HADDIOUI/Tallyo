"use server";
/**
 * Auth/onboarding server actions — API-layer entry points.
 * They validate input, resolve the session and delegate to services.
 */
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createUserClient } from "@/lib/dal/supabase/server";
import { requireUser } from "@/lib/api/context";
import { CreateAccountInput, email } from "@/lib/contracts";
import * as accountsService from "@/lib/services/accounts.service";

export async function signInWithOtp(formData: FormData): Promise<{ error?: string; ok?: boolean }> {
  const raw = String(formData.get("email") ?? "");
  const parsed = email("Enter a valid email").safeParse(raw);
  if (!parsed.success) return { error: "Enter a valid email address" };

  const origin = (await headers()).get("origin") ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const supabase = await createUserClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) return { error: error.message };
  return { ok: true };
}

export async function signOut(): Promise<void> {
  const supabase = await createUserClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function createAccountAction(formData: FormData): Promise<void> {
  const { client, user } = await requireUser();
  const parsed = CreateAccountInput.safeParse({
    name: String(formData.get("name") ?? ""),
    trade: String(formData.get("trade") ?? "general"),
  });
  if (!parsed.success) {
    throw new Error("Invalid account details");
  }
  await accountsService.createMyAccount(client, parsed.data);
  void user;
  redirect("/dashboard");
}
