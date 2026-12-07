/**
 * Client-side idempotency & quote fee-breakdown helpers for dropshipper money actions.
 */

export interface QuoteFeeBreakdown {
  platformFee: number;
  packagingFee: number;
  minSellingPrice: number;
}

export function createAttemptIdempotencyKey(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 16) || "req";
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "")
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  return `${safePrefix}-${rand}`.slice(0, 80);
}

export function buildIdempotentHeaders(
  idempotencyKey?: string,
  extra?: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(extra ?? {}),
  };
  const trimmed = idempotencyKey?.trim();
  if (trimmed) {
    headers["Idempotency-Key"] = trimmed;
  }
  return headers;
}

export function formatQuoteFeeBreakdown(breakdown: QuoteFeeBreakdown | null | undefined): string {
  if (!breakdown) return "";
  return `Platform fee: ৳${breakdown.platformFee} · Packaging: ৳${breakdown.packagingFee} · Min selling price: ৳${breakdown.minSellingPrice}`;
}
