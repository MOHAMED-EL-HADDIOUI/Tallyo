import { z } from "zod";

/**
 * Layer contracts: shared DTOs and validation schemas.
 * This module must stay importable from the browser (no server-only imports),
 * so both the API layer and the frontend can use it.
 */

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuid = (msg = "invalid uuid") => z.string().regex(UUID_RE, msg);
export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const email = (msg = "invalid email") => z.string().regex(EMAIL_RE, msg);
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const TRADES = [
  "general",
  "roofing",
  "hvac",
  "painting",
  "remodeling",
  "plumbing",
  "electrical",
  "flooring",
  "landscaping",
  "other",
] as const;
export const Trade = z.enum(TRADES);

// ---------- accounts ----------
export const CreateAccountInput = z.object({
  name: z.string().min(1).max(120),
  trade: Trade.default("general"),
});
export type CreateAccountInput = z.infer<typeof CreateAccountInput>;

export const UpdateAccountInput = z.object({
  name: z.string().min(1).max(120).optional(),
  trade: Trade.optional(),
  currency: z.string().regex(/^[A-Z]{3}$/, "currency must be a 3-letter code").optional(),
  taxRateBps: z.number().int().min(0).max(10000).optional(),
  defaultDepositPct: z.number().int().min(0).max(100).optional(),
});
export type UpdateAccountInput = z.infer<typeof UpdateAccountInput>;

// ---------- customers ----------
export const CustomerInput = z.object({
  name: z.string().min(1).max(200),
  email: email().max(200).nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
  address: z.string().max(400).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});
export type CustomerInput = z.infer<typeof CustomerInput>;

// ---------- price book ----------
export const PriceItemInput = z.object({
  sku: z.string().max(60).nullable().optional(),
  name: z.string().min(1).max(200),
  category: z.string().max(100).nullable().optional(),
  unit: z.string().min(1).max(20).default("ea"),
  unitCostCents: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  unitPriceCents: z.number().int().min(0).max(1_000_000_000),
});
export type PriceItemInput = z.infer<typeof PriceItemInput>;

export const CsvImportInput = z.object({
  csv: z.string().min(2).max(200_000),
});
export type CsvImportInput = z.infer<typeof CsvImportInput>;

// ---------- estimates ----------
export const LineInput = z.object({
  priceItemId: uuid().nullable().optional(),
  description: z.string().min(1).max(300),
  quantity: z.number().positive().max(100_000),
  unit: z.string().min(1).max(20),
  /** null = "needs price" (AI could not match a catalog item) */
  unitPriceCents: z.number().int().min(0).max(1_000_000_000).nullable(),
  source: z.enum(["manual", "catalog", "ai"]).default("manual"),
  confidence: z.number().min(0).max(1).nullable().optional(),
});
export type LineInput = z.infer<typeof LineInput>;

export const CreateEmptyEstimateInput = z.object({
  title: z.string().min(1).max(200),
  customerId: uuid().nullable().optional(),
});
export type CreateEmptyEstimateInput = z.infer<typeof CreateEmptyEstimateInput>;

export const UpdateDraftInput = z.object({
  estimateId: uuid(),
  title: z.string().min(1).max(200),
  customerId: uuid().nullable().optional(),
  taxRateBps: z.number().int().min(0).max(10000),
  depositPct: z.number().int().min(0).max(100),
  validUntil: z.string().regex(DATE_RE).nullable().optional(),
  lines: z.array(LineInput).min(1).max(200),
});
export type UpdateDraftInput = z.infer<typeof UpdateDraftInput>;

export const SendProposalInput = z.object({
  estimateId: uuid(),
  email: email().max(200).nullable().optional(),
});
export type SendProposalInput = z.infer<typeof SendProposalInput>;

// ---------- AI draft ----------
export const DraftRequestBody = z.object({
  customerId: uuid().nullable().optional(),
  title: z.string().min(1).max(200),
  notes: z.string().min(5).max(4000),
});
export type DraftRequestBody = z.infer<typeof DraftRequestBody>;

/** Strict schema for the LLM tool output. The model never returns prices. */
export const AiDraftOutput = z.object({
  lines: z
    .array(
      z.object({
        price_item_id: z.string().nullable(),
        description: z.string().min(1).max(300),
        quantity: z.number().positive().max(100_000),
        unit: z.string().min(1).max(20),
        confidence: z.number().min(0).max(1),
        needs_review_reason: z.string().max(300).nullable().optional(),
      })
    )
    .max(60),
  assumptions: z.array(z.string().max(300)).max(20),
  questions: z.array(z.string().max(300)).max(10),
});
export type AiDraftOutput = z.infer<typeof AiDraftOutput>;

// ---------- public proposal ----------
export const AcceptProposalInput = z.object({
  token: z.string().min(16).max(128),
  name: z.string().min(1).max(200),
});
export type AcceptProposalInput = z.infer<typeof AcceptProposalInput>;

// ---------- view DTOs (API -> frontend) ----------
export type LineView = {
  id: string;
  priceItemId: string | null;
  description: string;
  quantity: number;
  unit: string;
  unitPriceCents: number | null;
  totalCents: number | null;
  source: "manual" | "catalog" | "ai";
  confidence: number | null;
};

export type EstimateView = {
  id: string;
  number: string;
  title: string;
  status: EstimateRow["status"];
  currency: string;
  taxRateBps: number;
  depositPct: number;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  depositCents: number;
  validUntil: string | null;
  createdAt: string;
  sentAt: string | null;
  acceptedAt: string | null;
  customerId: string | null;
  customerName: string | null;
  lines: LineView[];
};

type EstimateRow = { status: string };

export type ProposalPublicView = {
  found: boolean;
  expired: boolean;
  title: string;
  currency: string;
  lines: { description: string; quantity: number; unit: string; unitPriceCents: number | null; totalCents: number | null }[];
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  depositPct: number;
  depositCents: number;
  status: string;
  expiresAt: string | null;
  viewedAt: string | null;
  acceptedAt: string | null;
  acceptedName: string | null;
  proposalUrl: string;
  depositCheckoutEnabled: boolean;
};

export type DashboardView = {
  sent: number;
  viewed: number;
  accepted: number;
  outstandingCents: number;
  currency: string;
  recent: { id: string; number: string; title: string; status: string; totalCents: number; currency: string; createdAt: string }[];
};

export type AccountView = {
  id: string;
  name: string;
  trade: string;
  currency: string;
  taxRateBps: number;
  defaultDepositPct: number;
  role: string;
};
