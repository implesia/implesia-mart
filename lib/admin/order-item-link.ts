import type { InvoiceLayout, LabelLayout, PrintKind } from "@/lib/admin/orders-desk";

export type DatePreset = "all" | "today" | "7d" | "30d" | "custom";

export type OverviewFilterState = {
  preset: DatePreset;
  dateFrom: string;
  dateTo: string;
  status: string;
  paymentStatus: string;
  origin: string;
  channel: string;
  q: string;
};

export const EMPTY_OVERVIEW_FILTERS: OverviewFilterState = {
  preset: "all",
  dateFrom: "",
  dateTo: "",
  status: "",
  paymentStatus: "",
  origin: "",
  channel: "",
  q: "",
};

/**
 * Resolves the best product details URL for an order line item.
 * Prefers the public storefront product page (`/products/<slug>`) when a slug
 * is present, falls back to the admin product editor (`/admin/products/<id>`),
 * and returns `null` for deleted/external/manual items.
 */
export function resolveOrderItemProductHref(item: {
  slug?: string | null;
  productId?: string | null;
}): string | null {
  const slug = item.slug?.trim();
  if (slug) {
    return `/products/${encodeURIComponent(slug)}`;
  }
  const productId = item.productId?.trim();
  if (productId) {
    return `/admin/products/${encodeURIComponent(productId)}`;
  }
  return null;
}

/**
 * Formats a Date as YYYY-MM-DD in Asia/Dhaka (UTC+6).
 */
export function dhakaDateIso(date: Date = new Date()): string {
  const dhakaMs = date.getTime() + 6 * 60 * 60 * 1000;
  const shifted = new Date(dhakaMs);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Computes inclusive YYYY-MM-DD date bounds in Asia/Dhaka for quick presets.
 */
export function datePresetRange(
  preset: "today" | "7d" | "30d",
  now: Date = new Date(),
): { dateFrom: string; dateTo: string } {
  const dateTo = dhakaDateIso(now);
  const daysBack = preset === "today" ? 0 : preset === "7d" ? 6 : 29;
  const start = new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000);
  return { dateFrom: dhakaDateIso(start), dateTo };
}

export function hasActiveOverviewFilters(filters: OverviewFilterState): boolean {
  return Boolean(
    filters.dateFrom.trim() ||
      filters.dateTo.trim() ||
      filters.status.trim() ||
      filters.paymentStatus.trim() ||
      filters.origin.trim() ||
      filters.channel.trim() ||
      filters.q.trim(),
  );
}

/**
 * Builds a `/admin/orders/list` URL carrying active overview filters.
 */
export function buildOrdersListFilterHref(filters: Partial<OverviewFilterState>): string {
  const params = new URLSearchParams();
  if (filters.q?.trim()) params.set("q", filters.q.trim());
  if (filters.status?.trim()) params.set("status", filters.status.trim());
  if (filters.paymentStatus?.trim()) params.set("payment_status", filters.paymentStatus.trim());
  if (filters.origin?.trim()) params.set("origin", filters.origin.trim());
  if (filters.channel?.trim()) params.set("channel", filters.channel.trim());
  if (filters.dateFrom?.trim()) params.set("date_from", filters.dateFrom.trim());
  if (filters.dateTo?.trim()) params.set("date_to", filters.dateTo.trim());
  const qs = params.toString();
  return qs ? `/admin/orders/list?${qs}` : "/admin/orders/list";
}

/**
 * Builds a `/admin/orders/print` URL with explicit invoice & label layouts.
 */
export function buildAdminPrintHref(options: {
  ids: string[];
  kind: PrintKind;
  invoiceLayout: InvoiceLayout;
  labelLayout: LabelLayout;
}): string {
  const cleanIds = options.ids.map((id) => id.trim()).filter(Boolean);
  if (cleanIds.length === 0) return "/admin/orders/ready-to-pack";
  const params = new URLSearchParams();
  params.set("ids", cleanIds.join(","));
  params.set("kind", options.kind);
  if (options.kind === "label") {
    params.set("layout", options.labelLayout);
    params.set("labelLayout", options.labelLayout);
  } else if (options.kind === "invoice") {
    params.set("layout", options.invoiceLayout);
  } else {
    params.set("layout", options.invoiceLayout);
    params.set("labelLayout", options.labelLayout);
  }
  return `/admin/orders/print?${params.toString()}`;
}
