import type { SupabaseClient } from "@supabase/supabase-js";
import * as customersRepo from "@/lib/dal/customers.repo";
import type { CustomerInput } from "@/lib/contracts";
import { notFound } from "./errors";

export async function listCustomers(client: SupabaseClient, accountId: string) {
  return customersRepo.listCustomers(client, accountId);
}

export async function createCustomer(client: SupabaseClient, accountId: string, input: CustomerInput) {
  return customersRepo.createCustomer(client, accountId, input);
}

export async function getCustomerOrThrow(client: SupabaseClient, accountId: string, customerId: string) {
  const customer = await customersRepo.getCustomer(client, accountId, customerId);
  if (!customer) throw notFound("Customer not found");
  return customer;
}

export async function deleteCustomer(client: SupabaseClient, accountId: string, customerId: string) {
  await customersRepo.deleteCustomer(client, accountId, customerId);
}
