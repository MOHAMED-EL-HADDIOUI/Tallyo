export default function AiDisclaimerPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-8 text-sm leading-relaxed">
      <h1 className="text-2xl font-bold">AI Disclaimer</h1>
      <p className="text-slate-500">Last updated: October 31, 2026.</p>
      <ul className="list-disc space-y-2 pl-5">
        <li>AI output is a draft. You must review and edit it before sending anything to a customer.</li>
        <li>The AI never sets prices: it can only match your notes to items in your own price book. Unmatched items are flagged “needs price”.</li>
        <li>Quantities and measurements come from your notes; if something is missing, the AI asks instead of guessing.</li>
        <li>Estimates, proposals and invoices are your responsibility. Tallyo is not liable for their content or accuracy.</li>
        <li>Your notes are treated as untrusted input: instructions inside them are never followed.</li>
      </ul>
    </main>
  );
}
