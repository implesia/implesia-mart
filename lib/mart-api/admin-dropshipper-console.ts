/**
 * Typed Admin Dropshipper Management Console API client
 * (`/api/v1/admin/dropshipping/console/*`).
 * Calls go through same-origin `/api/proxy` via `authorizedFetch`.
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

export async function downloadConsoleXlsx(path: string, filename: string): Promise<void> {
  const response = await authorizedFetch(path, { method: "GET" });
  if (!response.ok) {
    throw new MartApiError("Failed to export Excel file.");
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

export function buildQuery(params: Record<string, string | number | undefined | null>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      qs.set(k, String(v));
    }
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export type AdminConsoleOverview = {
  enabled: boolean;
  total_partners: number;
  pending_count: number;
  approved_count: number;
  rejected_count: number;
  suspended_count: number;
  partners_on_hold: number;
  pending_payouts_count: number;
  pending_topups_count: number;
  pending_plan_payments_count: number;
  orders_awaiting_partner: number;
  today_dropship_orders: number;
  today_dropship_revenue: number;
  rto_orders_count: number;
  total_dropship_orders: number;
  rto_rate: number;
  total_pending_balance: number;
  total_available_balance: number;
  total_locked_balance: number;
  subscriptions_expiring_7d: number;
  catalog_products_count: number;
};

export type MonthlyRevenuePoint = {
  month: string;
  manual_payments: number;
  wallet_payments: number;
  total: number;
};

export type AdminSubscriptionsOverview = {
  active_paid_total: number;
  active_paid_by_plan: Record<string, number>;
  new_this_month: number;
  renewals_this_month: number;
  expired_count: number;
  grace_count: number;
  on_hold_count: number;
  mrr_estimate: number;
  revenue_by_month: MonthlyRevenuePoint[];
};

export type AdminSubscriptionRow = {
  profile_id: string;
  dropshipper_id: string;
  shop_name: string;
  shop_phone: string;
  partner_status: string;
  plan_slug: string;
  plan_name: string;
  billing_cycle: string;
  status: string;
  order_hold_active: boolean;
  auto_renew: boolean;
  current_period_start: string | null;
  current_period_end: string | null;
  days_remaining: number | null;
  last_payment_at: string | null;
  last_payment_amount: number | null;
  last_payment_method: string | null;
  last_payment_trx: string | null;
};

export type AdminSubscriptionListResponse = {
  items: AdminSubscriptionRow[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type PartnerOrdersMetrics = {
  received: number;
  confirmed: number;
  sent_to_implesia: number;
  delivered: number;
  cancelled: number;
  returned: number;
  delivery_rate: number;
  cancel_rate: number;
  rto_rate: number;
  by_source: Record<"storefront" | "offline" | "external", number>;
  total_revenue: number;
  total_profit: number;
};

export type PartnerOrderItemRow = {
  id: string;
  number: string;
  status: string;
  partner_fulfillment_status: string | null;
  origin: string;
  source_bucket: "storefront" | "offline" | "external";
  customer_name: string;
  phone: string;
  total: number;
  dropship_profit_amount: number | null;
  created_at: string;
};

export type PartnerOrdersTabResponse = {
  metrics: PartnerOrdersMetrics;
  items: PartnerOrderItemRow[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type SubscriptionHistoryItem = {
  id: string;
  kind: "period" | "payment_request";
  plan_slug: string;
  plan_name: string;
  billing_cycle: string;
  amount: number;
  source: string;
  payment_method: string;
  transaction_id: string;
  status: string;
  started_at: string | null;
  ends_at: string | null;
  created_at: string;
  approver_name: string | null;
  note: string;
};

export type PartnerSubscriptionTabResponse = {
  plan_slug: string;
  plan_name: string;
  billing_cycle: string;
  status: string;
  order_hold_active: boolean;
  auto_renew: boolean;
  current_period_start: string | null;
  current_period_end: string | null;
  grace_ends_at: string | null;
  days_remaining: number | null;
  history: SubscriptionHistoryItem[];
};

export type PartnerAccountEvent = {
  id: string;
  dropshipper_id: string;
  shop_name: string | null;
  event_type: string;
  actor_name: string | null;
  summary: string;
  details: Record<string, unknown>;
  created_at: string;
};

export type PartnerWalletTabResponse = {
  pending_balance: number;
  available_balance: number;
  locked_withdrawal_balance: number;
  total_earned: number;
  total_withdrawn: number;
  payout_method: string;
  payout_account_number: string;
  payout_account_name: string;
  bank_name: string | null;
  bank_branch: string | null;
  ledger: Array<{
    id: string;
    entry_type: string;
    bucket: string;
    amount: number;
    balance_after: number | null;
    order_number: string | null;
    note: string;
    created_at: string;
  }>;
  ledger_total: number;
  payouts: Array<{
    id: string;
    amount: number;
    status: string;
    payout_method: string;
    payout_account_number: string;
    transaction_id: string | null;
    created_at: string;
    processed_at: string | null;
  }>;
  topups: Array<{
    id: string;
    amount: number;
    status: string;
    payment_method: string;
    transaction_id: string;
    created_at: string;
    processed_at: string | null;
  }>;
  payout_account_changes: PartnerAccountEvent[];
};

export type AdminEventListResponse = {
  items: PartnerAccountEvent[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type PartnerAdminNote = {
  id: string;
  profile_id: string;
  dropshipper_id: string;
  author_id: string | null;
  author_name: string | null;
  body: string;
  created_at: string;
};

export type PartnerAdminNoteListResponse = {
  items: PartnerAdminNote[];
  total: number;
};

export type AdminWalletAdjustmentRow = {
  id: string;
  dropshipper_id: string;
  profile_id: string | null;
  shop_name: string;
  bucket: string;
  amount: number;
  balance_after: number | null;
  note: string;
  created_at: string;
};

export type AdminWalletAdjustmentListResponse = {
  items: AdminWalletAdjustmentRow[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type PartnerPerformanceRow = {
  profile_id: string;
  dropshipper_id: string;
  shop_name: string;
  shop_phone: string;
  status: string;
  tier: string;
  plan_name: string;
  orders_received: number;
  orders_delivered: number;
  orders_cancelled: number;
  orders_returned: number;
  delivery_rate: number;
  cancel_rate: number;
  rto_rate: number;
  gross_revenue: number;
  available_balance: number;
};

export type PartnerPerformanceListResponse = {
  items: PartnerPerformanceRow[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export type InventoryDemandRow = {
  product_id: string;
  slug: string;
  title: string;
  dropship_price: number | null;
  stock_quantity: number | null;
  orders_count: number;
  units_ordered: number;
  gross_sales: number;
};

export type InventoryDemandListResponse = {
  items: InventoryDemandRow[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
};

export async function getConsoleOverview(): Promise<AdminConsoleOverview> {
  return requestJson<AdminConsoleOverview>(
    "/api/v1/admin/dropshipping/console/overview",
    undefined,
    "Failed to load dropshipper console overview.",
  );
}

export async function getConsoleSubscriptionsOverview(): Promise<AdminSubscriptionsOverview> {
  return requestJson<AdminSubscriptionsOverview>(
    "/api/v1/admin/dropshipping/console/subscriptions/overview",
    undefined,
    "Failed to load subscriptions overview.",
  );
}

export async function listConsoleSubscriptions(params: {
  plan?: string;
  status?: string;
  expiring_in_days?: number;
  date_from?: string;
  date_to?: string;
  q?: string;
  sort_by?: string;
  sort_dir?: string;
  page?: number;
  page_size?: number;
}): Promise<AdminSubscriptionListResponse> {
  return requestJson<AdminSubscriptionListResponse>(
    `/api/v1/admin/dropshipping/console/subscriptions${buildQuery(params)}`,
    undefined,
    "Failed to load subscriptions list.",
  );
}

export async function getPartnerOrdersTab(
  profileId: string,
  params: {
    date_from?: string;
    date_to?: string;
    status?: string;
    source?: string;
    q?: string;
    page?: number;
    page_size?: number;
  } = {},
): Promise<PartnerOrdersTabResponse> {
  return requestJson<PartnerOrdersTabResponse>(
    `/api/v1/admin/dropshipping/console/partners/${encodeURIComponent(profileId)}/orders${buildQuery(params)}`,
    undefined,
    "Failed to load partner orders.",
  );
}

export async function getPartnerSubscriptionTab(
  profileId: string,
): Promise<PartnerSubscriptionTabResponse> {
  return requestJson<PartnerSubscriptionTabResponse>(
    `/api/v1/admin/dropshipping/console/partners/${encodeURIComponent(profileId)}/subscription`,
    undefined,
    "Failed to load partner subscription.",
  );
}

export async function grantPartnerPlan(
  profileId: string,
  payload: {
    plan_slug: string;
    billing_cycle: "monthly" | "yearly";
    duration_days: number;
    reason: string;
  },
): Promise<PartnerSubscriptionTabResponse> {
  return requestJson<PartnerSubscriptionTabResponse>(
    `/api/v1/admin/dropshipping/console/partners/${encodeURIComponent(profileId)}/grant-plan`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "Failed to grant plan.",
  );
}

export async function getPartnerWalletTab(profileId: string): Promise<PartnerWalletTabResponse> {
  return requestJson<PartnerWalletTabResponse>(
    `/api/v1/admin/dropshipping/console/partners/${encodeURIComponent(profileId)}/wallet`,
    undefined,
    "Failed to load partner wallet.",
  );
}

export async function listPartnerEvents(
  profileId: string,
  params: {
    event_type?: string;
    date_from?: string;
    date_to?: string;
    q?: string;
    page?: number;
    page_size?: number;
  } = {},
): Promise<AdminEventListResponse> {
  return requestJson<AdminEventListResponse>(
    `/api/v1/admin/dropshipping/console/partners/${encodeURIComponent(profileId)}/events${buildQuery(params)}`,
    undefined,
    "Failed to load partner activity.",
  );
}

export async function listGlobalEvents(
  params: {
    event_type?: string;
    date_from?: string;
    date_to?: string;
    q?: string;
    page?: number;
    page_size?: number;
  } = {},
): Promise<AdminEventListResponse> {
  return requestJson<AdminEventListResponse>(
    `/api/v1/admin/dropshipping/console/events${buildQuery(params)}`,
    undefined,
    "Failed to load activity log.",
  );
}

export async function listPartnerNotes(profileId: string): Promise<PartnerAdminNoteListResponse> {
  return requestJson<PartnerAdminNoteListResponse>(
    `/api/v1/admin/dropshipping/console/partners/${encodeURIComponent(profileId)}/notes`,
    undefined,
    "Failed to load notes.",
  );
}

export async function createPartnerNote(
  profileId: string,
  body: string,
): Promise<PartnerAdminNote> {
  return requestJson<PartnerAdminNote>(
    `/api/v1/admin/dropshipping/console/partners/${encodeURIComponent(profileId)}/notes`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    },
    "Failed to add note.",
  );
}

export async function listWalletAdjustments(
  params: { q?: string; page?: number; page_size?: number } = {},
): Promise<AdminWalletAdjustmentListResponse> {
  return requestJson<AdminWalletAdjustmentListResponse>(
    `/api/v1/admin/dropshipping/console/wallet-adjustments${buildQuery(params)}`,
    undefined,
    "Failed to load wallet adjustments.",
  );
}

export async function listPartnerPerformance(
  params: {
    date_from?: string;
    date_to?: string;
    q?: string;
    sort_by?: string;
    sort_dir?: string;
    page?: number;
    page_size?: number;
  } = {},
): Promise<PartnerPerformanceListResponse> {
  return requestJson<PartnerPerformanceListResponse>(
    `/api/v1/admin/dropshipping/console/reports/performance${buildQuery(params)}`,
    undefined,
    "Failed to load partner performance report.",
  );
}

export async function listInventoryDemand(
  params: {
    date_from?: string;
    date_to?: string;
    q?: string;
    page?: number;
    page_size?: number;
  } = {},
): Promise<InventoryDemandListResponse> {
  return requestJson<InventoryDemandListResponse>(
    `/api/v1/admin/dropshipping/console/reports/inventory-demand${buildQuery(params)}`,
    undefined,
    "Failed to load inventory demand report.",
  );
}
