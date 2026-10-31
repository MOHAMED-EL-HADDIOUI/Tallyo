import { admin } from "@/lib/dal/supabase/admin";
import { toErrorResponse } from "@/lib/api/errors";
import * as paymentsService from "@/lib/services/payments.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Stripe webhook: raw body required for signature verification. */
export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("stripe-signature");
    const result = await paymentsService.handleStripeWebhook(admin(), rawBody, signature);
    return Response.json(result);
  } catch (e) {
    return toErrorResponse(e);
  }
}
