/** Transactional email via Resend. Without RESEND_API_KEY, emails are logged (dev mode). */

export type SendEmailInput = { to: string; subject: string; html: string };
export type SendEmailResult = { skipped: boolean; id?: string };

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[email:skipped] to=${input.to} subject=${JSON.stringify(input.subject)}`);
    return { skipped: true };
  }
  const from = process.env.RESEND_FROM_EMAIL ?? "Tallyo <onboarding@resend.dev>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: input.to, subject: input.subject, html: input.html }),
  });
  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }
  const json = (await res.json()) as { id?: string };
  return { skipped: false, id: json.id };
}
