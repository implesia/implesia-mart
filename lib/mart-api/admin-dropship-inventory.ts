/**
 * Typed Admin Dropship Inventory Reports & Catalog Excel Import API client
 * (`/api/v1/admin/dropshipping/inventory/*`).
 */

import { authorizedFetch, MartApiError } from "@/lib/mart-api/products";

async function requestJson<T>(
  path: string,
  init?: RequestInit,
  fallbackError = "Request failed.",
): Promise<T> {
  const response = await authorizedFetch(path, init);
  if (!response.ok) {
    let detail = fallbackError;
    let code: string | undefined;
    try {
      const body = (await response.json()) as {
        detail?: string;
        error?: { code?: string; message?: string };
      };
      if (body.error?.message) detail = body.error.message;
      else if (typeof body.detail === "string" && body.detail.trim()) detail = body.detail;
      if (body.error?.code) code = body.error.code;
    } catch {
      /* ignore */
    }
    throw new MartApiError(detail, { code });
  }
  return (await response.json()) as T;
}

export function buildInventoryQuery(
  params: Record<string, string | number | boolean | undefined | null>,
): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      qs.set(k, String(v));
    }
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export async function downloadDropshipInventoryXlsx(
  path: string,
  filename: string,
): Promise<void> {
  const response = await authorizedFetch(path, { method: "GET" });
  if (!response.ok) {
    throw new MartApiError("Failed to download Excel file.");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export type DemandVsStockRow = {
  product_id: string;
  variant_id: string | null;
  sku: string;
  title: string;
  category: string | null;
  allow_dropshipping: boolean;
  dropship_price: number | null;
  partners_listing_count: number;
  units_awaiting_partner: number;
  units_sent: number;
  units_delivered: number;
  units_returned: number;
  units_ordered_total: number;
  current_stock: number | null;
  stock_held_awaiting_partner: number;
  available_stock: number | null;
  daily_velocity_7d: number;
  daily_velocity_30d: number;
  days_of_cover_7d: number | null;
  days_of_cover_30d: number | null;
  low_stock_flag: boolean;
  suggested_reorder_qty: number;
};

export type DemandVsStockListResponse = {
  lead_days: number;
  low_stock_threshold: number;
  items: DemandVsStockRow[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type PartnerProductReportRow = {
  profile_id: string | null;
  dropshipper_id: string;
  shop_name: string;
  product_id: string | null;
  sku: string;
  title: string;
  units_ordered: number;
  customer_revenue: number;
  wholesale_total: number;
  partner_profit: number;
  rto_units: number;
  rto_rate: number;
};

export type PartnerProductReportListResponse = {
  items: PartnerProductReportRow[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type HeldAwaitingPartnerOrderRow = {
  order_id: string;
  order_number: string;
  dropshipper_id: string;
  profile_id: string | null;
  shop_name: string;
  customer_name: string;
  phone: string;
  total_units_held: number;
  items: Array<{
    product_id: string | null;
    sku: string;
    title: string;
    quantity: number;
  }>;
  created_at: string;
};

export type HeldOrdersListResponse = {
  total_units_held_all: number;
  items: HeldAwaitingPartnerOrderRow[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type CatalogImportRowValues = {
  allow_dropshipping: boolean;
  dropship_price: number | null;
  min_sell_price: number | null;
  max_sell_price: number | null;
};

export type CatalogImportPreviewRow = {
  row_number: number;
  sku: string;
  product_id: string | null;
  title: string | null;
  valid: boolean;
  errors: string[];
  before: CatalogImportRowValues | null;
  after: CatalogImportRowValues | null;
};

export type CatalogImportPreviewResponse = {
  filename: string;
  total_rows: number;
  valid_rows: number;
  invalid_rows: number;
  rows: CatalogImportPreviewRow[];
};

export type CatalogImportBatch = {
  id: string;
  filename: string;
  actor_name: string | null;
  rows_updated: number;
  undone_at: string | null;
  can_undo: boolean;
  created_at: string;
};

export type CatalogImportBatchListResponse = {
  items: CatalogImportBatch[];
  total: number;
};

export async function getDemandVsStockReport(params: {
  date_from?: string;
  date_to?: string;
  category?: string;
  partner_id?: string;
  dropship_only?: boolean;
  lead_days?: number;
  q?: string;
  page?: number;
  page_size?: number;
}): Promise<DemandVsStockListResponse> {
  return requestJson<DemandVsStockListResponse>(
    `/api/v1/admin/dropshipping/inventory/demand-vs-stock${buildInventoryQuery(params)}`,
    undefined,
    "Failed to load demand vs stock report.",
  );
}

export async function getPartnerProductsReport(params: {
  date_from?: string;
  date_to?: string;
  partner_id?: string;
  q?: string;
  page?: number;
  page_size?: number;
}): Promise<PartnerProductReportListResponse> {
  return requestJson<PartnerProductReportListResponse>(
    `/api/v1/admin/dropshipping/inventory/partner-products${buildInventoryQuery(params)}`,
    undefined,
    "Failed to load partner products report.",
  );
}

export async function getHeldOrdersReport(params: {
  q?: string;
  page?: number;
  page_size?: number;
}): Promise<HeldOrdersListResponse> {
  return requestJson<HeldOrdersListResponse>(
    `/api/v1/admin/dropshipping/inventory/held-orders${buildInventoryQuery(params)}`,
    undefined,
    "Failed to load held awaiting-partner orders.",
  );
}

export async function previewDropshipCatalogImport(
  file: File,
): Promise<CatalogImportPreviewResponse> {
  const fd = new FormData();
  fd.append("file", file);
  return requestJson<CatalogImportPreviewResponse>(
    "/api/v1/admin/dropshipping/inventory/catalog-import/preview",
    { method: "POST", body: fd },
    "Failed to preview Excel file.",
  );
}

export async function confirmDropshipCatalogImport(payload: {
  filename: string;
  rows: Array<{
    product_id: string;
    sku: string;
    allow_dropshipping: boolean;
    dropship_price: number | null;
    min_sell_price: number | null;
    max_sell_price: number | null;
  }>;
}): Promise<CatalogImportBatch> {
  return requestJson<CatalogImportBatch>(
    "/api/v1/admin/dropshipping/inventory/catalog-import/confirm",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "Failed to confirm catalog import.",
  );
}

export async function listDropshipCatalogImportBatches(): Promise<CatalogImportBatchListResponse> {
  return requestJson<CatalogImportBatchListResponse>(
    "/api/v1/admin/dropshipping/inventory/catalog-import/batches",
    undefined,
    "Failed to load import history.",
  );
}

export async function undoDropshipCatalogImportBatch(
  batchId: string,
): Promise<CatalogImportBatch> {
  return requestJson<CatalogImportBatch>(
    `/api/v1/admin/dropshipping/inventory/catalog-import/batches/${encodeURIComponent(batchId)}/undo`,
    { method: "POST" },
    "Failed to undo import batch.",
  );
}
