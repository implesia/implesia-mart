/**
 * Allowlist for the dropshipper catch-all BFF (`app/api/dropshipper/[...path]`).
 * A prefix missing from this list returns 404 before the Mart API is called.
 */

export const DROPSHIPPER_BFF_PREFIXES = [
  "apply",
  "me",
  "profile",
  "catalog",
  "orders",
  "fraud-check",
  "risk-check",
  "wallet",
  "payouts",
  "topups",
  "store",
  "external-products",
  "incomplete-orders",
  "analytics",
  "billing",
  "notification-preferences",
  "onboarding",
  "warranty-claims",
  "marketing-kit",
] as const;

export type DropshipperBffPrefix = (typeof DROPSHIPPER_BFF_PREFIXES)[number];

/** Map a same-origin `/api/dropshipper/*` segment list to a backend path, or null when it is not allowed. */
export function resolveDropshipperBackendPath(segments: string[] | undefined): string | null {
  if (!segments || segments.length === 0) return null;
  for (const seg of segments) {
    if (!seg || seg === "." || seg === ".." || seg.includes("\\") || seg.includes("/")) {
      return null;
    }
  }
  const head = segments[0];
  if (!DROPSHIPPER_BFF_PREFIXES.includes(head as DropshipperBffPrefix)) {
    return null;
  }
  return `/api/v1/dropshipper/${segments.map(encodeURIComponent).join("/")}`;
}
