import "server-only";
import { redirect } from "next/navigation";
/**
 * Approved server-side API client for server-rendered pages (the frontend's
 * only way to read data). Pages import this module — never services or the DAL.
 * Each function is a thin API adapter that delegates to a business service.
 */
import { admin } from "@/lib/dal/supabase/admin";
import { getRequestContext } from "./context";
import { unauthorized } from "./errors";
import { assertWithinLimit } from "./ratelimit";

async function ctxOrThrow() {
  const ctx = await getRequestContext();
  if (!ctx) throw unauthorized();
  return ctx;
}
import * as accountsService from "@/lib/services/accounts.service";
import * as customersService from "@/lib/services/customers.service";
import * as priceBookService from "@/lib/services/priceBook.service";
import * as estimatesService from "@/lib/services/estimates.service";
import * as proposalsService from "@/lib/services/proposals.service";
import * as invoicesService from "@/lib/services/invoices.service";
import * as dashboardService from "@/lib/services/dashboard.service";
import * as storageService from "@/lib/services/storage.service";
import * as stripeConnectService from "@/lib/services/stripeConnect.service";

export async function getSessionUser() {
  const ctx = await getRequestContext();
  return ctx ? ctx.user : null;
}

export async function getMyAccountView() {
  const ctx = await getRequestContext();
  if (!ctx) return null;
  return accountsService.getMyAccount(ctx.client, ctx.user.id);
}

/** Like getMyAccountView, but redirects instead of returning null (for (app) pages). */
export async function requireAccountView() {
  const account = await getMyAccountView();
  if (!account) redirect("/onboarding");
  return account;
}

export async function getDashboardView(accountId: string) {
  const ctx = await ctxOrThrow();
  return dashboardService.getDashboard(ctx.client, accountId);
}

export async function listCustomersView(accountId: string) {
  const ctx = await ctxOrThrow();
  return customersService.listCustomers(ctx.client, accountId);
}

export async function listPriceItemsView(accountId: string) {
  const ctx = await ctxOrThrow();
  return priceBookService.listPriceItems(ctx.client, accountId);
}

export async function listEstimatesView(accountId: string) {
  const ctx = await ctxOrThrow();
  return estimatesService.listEstimates(ctx.client, accountId);
}

export async function getEstimateView(accountId: string, estimateId: string) {
  const ctx = await ctxOrThrow();
  return estimatesService.getEstimateView(ctx.client, accountId, estimateId);
}

export async function getProposalForEstimateView(accountId: string, estimateId: string) {
  const ctx = await ctxOrThrow();
  return estimatesService.getProposalForEstimate(ctx.client, accountId, estimateId);
}

export async function listInvoicesView(accountId: string) {
  const ctx = await ctxOrThrow();
  return invoicesService.listInvoices(ctx.client, accountId);
}

export async function listPhotosView(accountId: string, estimateId: string) {
  const ctx = await ctxOrThrow();
  return storageService.listPhotos(ctx.client, accountId, estimateId);
}

export async function getDepositStatusView(accountId: string) {
  const ctx = await ctxOrThrow();
  return stripeConnectService.getDepositStatus(ctx.client, accountId);
}

/**
 * Public proposal page — token lookup with the secret key, public-safe fields only.
 * Rate-limited per client (IP when known, else the token itself): 60 views/min.
 */
export async function getPublicProposalView(token: string, clientKey?: string) {
  assertWithinLimit("proposal:view", clientKey ?? token, 60, 60_000);
  return proposalsService.getPublicProposalView(admin(), token);
}
