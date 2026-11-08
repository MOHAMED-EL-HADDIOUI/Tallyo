import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const constructEvent = vi.fn();
vi.mock("@/lib/infra/stripe", () => ({ constructEvent, getStripe: vi.fn() }));

const recordStripePayment = vi.fn();
const listPaymentsForInvoice = vi.fn();
vi.mock("@/lib/dal/payments.repo", () => ({ recordStripePayment, listPaymentsForInvoice }));
const getInvoiceByIdAdmin = vi.fn();
const setInvoiceStatus = vi.fn();
vi.mock("@/lib/dal/invoices.repo", () => ({ getInvoiceByIdAdmin, setInvoiceStatus, createInvoice: vi.fn() }));
vi.mock("@/lib/dal/proposals.repo", () => ({ getProposalByToken: vi.fn() }));
vi.mock("@/lib/dal/accounts.repo", () => ({ getAccount: vi.fn() }));
const logEvent = vi.fn();
vi.mock("@/lib/dal/audit.repo", () => ({ logEvent }));
vi.mock("@/lib/infra/analytics", () => ({ track: vi.fn() }));
vi.mock("./stripeConnect.service", () => ({ handleAccountUpdated: vi.fn() }));

describe("handleStripeWebhook", () => {
  beforeEach(() => vi.clearAllMocks());

  it("records payment and marks paid (idempotent on duplicate)", async () => {
    constructEvent.mockReturnValue({
      type: "checkout.session.completed",
      data: { object: { metadata: { account_id: "acct-1", invoice_id: "inv-1" }, payment_intent: "pi_1", amount_total: 5000 } },
    });
    getInvoiceByIdAdmin.mockResolvedValue({ id: "inv-1", account_id: "acct-1", total_cents: 5000 });
    recordStripePayment.mockResolvedValueOnce("inserted").mockResolvedValueOnce("duplicate");
    listPaymentsForInvoice.mockResolvedValue([{ amount_cents: 5000 }]);
    const { handleStripeWebhook } = await import("./payments.service");
    const client = {} as never;
    await handleStripeWebhook(client, "{}", "sig");
    expect(setInvoiceStatus).toHaveBeenCalledWith(client, "inv-1", "paid", expect.any(String));
    await handleStripeWebhook(client, "{}", "sig");
    expect(setInvoiceStatus).toHaveBeenCalledTimes(1);
  });

  it("ignores when invoice belongs to different account", async () => {
    constructEvent.mockReturnValue({
      type: "checkout.session.completed",
      data: { object: { metadata: { account_id: "acct-1", invoice_id: "inv-1" }, payment_intent: "pi_1", amount_total: 5000 } },
    });
    getInvoiceByIdAdmin.mockResolvedValue({ id: "inv-1", account_id: "acct-OTHER", total_cents: 5000 });
    const { handleStripeWebhook } = await import("./payments.service");
    await handleStripeWebhook({} as never, "{}", "sig");
    expect(recordStripePayment).not.toHaveBeenCalled();
  });

  it("rejects bad signature", async () => {
    constructEvent.mockImplementation(() => { throw new Error("bad"); });
    const { handleStripeWebhook } = await import("./payments.service");
    await expect(handleStripeWebhook({} as never, "{}", "sig")).rejects.toMatchObject({ status: 400 });
  });
});
