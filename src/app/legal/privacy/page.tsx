export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-8 text-sm leading-relaxed">
      <h1 className="text-2xl font-bold">Privacy Policy</h1>
      <p className="text-slate-500">Last updated: October 31, 2026. Placeholder — have a lawyer review before launch.</p>
      <p>
        We store your account data, customers, price book, estimates, proposals, invoices and payment records in
        order to provide the service. Row-level security isolates each business&apos;s data.
      </p>
      <p>
        Site notes you submit for AI drafting are sent to our LLM provider (Anthropic) solely to produce the
        draft; they are not used to train models. Drafts are always reviewed by you before sending.
      </p>
      <p>
        Subprocessors: Supabase (database/auth/storage), Vercel (hosting), Anthropic (LLM), Resend (email), Stripe
        (payments, optional), Sentry/PostHog (errors/analytics, optional). You may request export or deletion of
        your data at any time.
      </p>
      <p>We never sell personal data. Payment card data never touches our servers (hosted Stripe Checkout).</p>
    </main>
  );
}
