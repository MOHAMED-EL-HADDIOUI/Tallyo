import Stripe from "stripe";

/** Lazy Stripe client — constructing it requires STRIPE_SECRET_KEY, so never build it at module scope. */

let cached: Stripe | null = null;

export function getStripe(): Stripe {
  if (!cached) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
    cached = new Stripe(key);
  }
  return cached;
}

export function constructEvent(rawBody: string, signature: string | null): Stripe.Event {
  if (!signature) throw new Error("Missing stripe-signature header");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new Error("STRIPE_WEBHOOK_SECRET is not set");
  return getStripe().webhooks.constructEvent(rawBody, signature, secret);
}
