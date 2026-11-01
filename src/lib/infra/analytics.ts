/**
 * Product analytics via the PostHog capture API (server-side, no SDK dependency).
 * No-op unless POSTHOG_KEY is set, so local dev and CI never make network calls.
 * Fire-and-forget: analytics must never block or fail the business flow.
 *
 * Events (activation funnel, plan §11.2):
 *   account_created, price_book_imported, estimate_created, ai_draft_requested,
 *   proposal_sent, proposal_viewed, proposal_accepted, invoice_paid, invoice_reminder_sent
 */

export type AnalyticsEvent =
  | "account_created"
  | "price_book_imported"
  | "estimate_created"
  | "ai_draft_requested"
  | "proposal_sent"
  | "proposal_viewed"
  | "proposal_accepted"
  | "invoice_paid"
  | "invoice_reminder_sent";

export function track(distinctId: string, event: AnalyticsEvent, props: Record<string, unknown> = {}): void {
  const key = process.env.POSTHOG_KEY;
  if (!key) return;
  const host = (process.env.POSTHOG_HOST ?? "https://us.i.posthog.com").replace(/\/+$/, "");
  try {
    void fetch(`${host}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        event,
        distinct_id: distinctId,
        properties: { ...props, $lib: "tallyo-server" },
      }),
    }).catch(() => {
      /* never surface analytics failures */
    });
  } catch {
    /* never surface analytics failures */
  }
}
