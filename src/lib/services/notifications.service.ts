import { sendEmail } from "@/lib/infra/email";
import { formatCents } from "@/lib/format";

/** Notification use cases. Delivery goes through the email infra adapter. */

export async function sendProposalEmail(input: {
  to: string;
  proposalUrl: string;
  accountName: string;
  title: string;
  totalCents: number;
  currency: string;
}): Promise<void> {
  const total = formatCents(input.totalCents, input.currency);
  await sendEmail({
    to: input.to,
    subject: `${input.accountName} sent you a proposal: ${input.title}`,
    html: `<p>Hi,</p>
<p><strong>${escapeHtml(input.accountName)}</strong> has sent you a proposal for <strong>${escapeHtml(input.title)}</strong> (total: <strong>${escapeHtml(total)}</strong>).</p>
<p><a href="${input.proposalUrl}" style="display:inline-block;padding:12px 20px;background:#0f172a;color:#fff;text-decoration:none;border-radius:8px">View &amp; accept proposal</a></p>
<p>Or open this link: ${input.proposalUrl}</p>
<p style="color:#64748b;font-size:12px">This link is private to you. Accepting records your name and the time.</p>`,
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
