import { createUserClient } from "@/lib/dal/supabase/server";
import * as accountsService from "@/lib/services/accounts.service";
import type { AccountView } from "@/lib/contracts";
import type { SupabaseClient } from "@supabase/supabase-js";
import { unauthorized } from "./errors";

export type RequestContext = {
  client: SupabaseClient;
  user: { id: string; email?: string };
};

export type AccountContext = RequestContext & { account: AccountView };

/**
 * Resolves the authenticated user from the session cookie (getUser, not just
 * the cookie, so a forged cookie can't impersonate anyone).
 */
export async function getRequestContext(): Promise<RequestContext | null> {
  const client = await createUserClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return null;
  return { client, user: { id: user.id, email: user.email ?? undefined } };
}

export async function requireUser(): Promise<RequestContext> {
  const ctx = await getRequestContext();
  if (!ctx) throw unauthorized();
  return ctx;
}

/** requireUser + the caller's account (membership). Throws 401 when not onboarded. */
export async function requireAccount(): Promise<AccountContext> {
  const ctx = await requireUser();
  const account = await accountsService.getMyAccount(ctx.client, ctx.user.id);
  if (!account) throw unauthorized();
  return { ...ctx, account };
}
