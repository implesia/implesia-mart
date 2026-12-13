/**
 * Typed BFF & Public API client for Phase 38 & Phase 39 Dropshipping Hybrid SaaS:
 * - Public SaaS Pricing Plans (`GET /api/v1/public/dropshipping/plans`)
 * - External Products CRUD + image upload
 * - Offline Orders, 1-Click Send to Implesia, Self-Fulfillment Status
 * - Incomplete Checkout Recovery
 * - Ad Spend & True Net Profit Analytics
 * - Partner Subscriptions, Wallet Pay, Manual bKash/QR Pay & Auto-Renew
 */

import { API_BASE_URL, mediaUrl } from "@/lib/mart-api/media-url";
import { parseApiErrorBody } from "@/lib/mart-api/parse-api-error";
import { MartApiError } from "@/lib/mart-api/products";

const BFF_BASE = "/api/dropshipper";

export type PlanLimitErrorInfo = {
  code: "plan_limit";
  message: string;
  messageBn: string;
  requiredPlan: string | null;
  currentPlan: string | null;
  limit: number | null;
};

export class PlanLimitApiError extends MartApiError {
  readonly status: number;
  readonly messageBn: string;
  readonly requiredPlan: string | null;
  readonly currentPlan: string | null;
  readonly limit: number | null;

  constructor(info: PlanLimitErrorInfo, status = 403) {
    super(info.message, { kind: "request", code: "plan_limit" });
    this.name = "PlanLimitApiError";
    this.status = status;
    this.messageBn = info.messageBn;
    this.requiredPlan = info.requiredPlan;
    this.currentPlan = info.currentPlan;
    this.limit = info.limit;
  }
}

export function isPlanLimitError(error: unknown): error is PlanLimitApiError {
  return (
    error instanceof PlanLimitApiError ||
    (error instanceof MartApiError && error.code === "plan_limit")
  );
}

export function parsePlanLimitPayload(parsed: Record<string, unknown>): PlanLimitErrorInfo | null {
  const errObj =
    parsed.error && typeof parsed.error === "object"
      ? (parsed.error as Record<string, unknown>)
      : null;
  if (!errObj || errObj.code !== "plan_limit") return null;
  const details =
    errObj.details && typeof errObj.details === "object"
      ? (errObj.details as Record<string, unknown>)
      : {};
  const message =
    typeof errObj.message === "string" && errObj.message.trim()
      ? errObj.message.trim()
      : "Your current plan does not include this feature. Please upgrade.";
  const messageBn =
    typeof errObj.message_bn === "string" && errObj.message_bn.trim()
      ? errObj.message_bn.trim()
      : typeof details.message_bn === "string" && details.message_bn.trim()
        ? details.message_bn.trim()
        : message;
  const requiredPlan =
    typeof errObj.required_plan === "string"
      ? errObj.required_plan
      : typeof details.required_plan === "string"
        ? details.required_plan
        : null;
  const currentPlan =
    typeof errObj.current_plan === "string"
      ? errObj.current_plan
      : typeof details.current_plan === "string"
        ? details.current_plan
        : null;
  const rawLimit = errObj.limit ?? details.limit;
  const limit = typeof rawLimit === "number" && Number.isFinite(rawLimit) ? rawLimit : null;
  return {
    code: "plan_limit",
    message,
    messageBn,
    requiredPlan,
    currentPlan,
    limit,
  };
}

async function bffJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BFF_BASE}/${path}`, {
    ...init,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(init?.body && !(init.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 204) {
    return undefined as unknown as T;
  }
  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    parsed = {};
  }
  if (!res.ok) {
    const planLimit = parsePlanLimitPayload(parsed);
    if (planLimit) {
      throw new PlanLimitApiError(planLimit, res.status);
    }
    const apiError = parseApiErrorBody(parsed, "Request failed.");
    const fieldErrors = Array.isArray(apiError.details)
      ? apiError.details
          .map((d) => {
            if (!d || typeof d !== "object") return null;
            const rec = d as Record<string, unknown>;
            const rawField =
              typeof rec.field === "string"
                ? rec.field
                : Array.isArray(rec.loc)
                  ? String(rec.loc[rec.loc.length - 1] ?? "")
                  : "";
            const msg =
              typeof rec.message === "string"
                ? rec.message
                : typeof rec.msg === "string"
                  ? rec.msg
                  : "";
            return rawField && msg ? { field: rawField, message: msg, fix: "" } : null;
          })
          .filter((x): x is { field: string; message: string; fix: string } => x !== null)
      : [];
    throw new MartApiError(apiError.message, { code: apiError.code, fieldErrors });
  }
  return parsed as T;
}

// ---------------------------------------------------------------------------
// Plans & Subscriptions
// ---------------------------------------------------------------------------

export type DropshipperPlan = {
  id: string;
  slug: string;
  name: string;
  name_bn?: string;
  description: string;
  description_bn?: string;
  monthly_price: number | null;
  yearly_price: number | null;
  monthly_price_tbd?: boolean;
  yearly_price_tbd?: boolean;
  max_external_products: number | null;
  max_monthly_offline_orders: number | null;
  max_templates?: number | null;
  allow_landing_funnel: boolean;
  allow_incomplete_recovery: boolean;
  allow_capi_and_gtm: boolean;
  allow_ad_profit_analytics?: boolean;
  allow_custom_domain: boolean;
  allow_own_courier_api: boolean;
  allow_priority_support?: boolean;
  hide_powered_by: boolean;
  is_public?: boolean;
  highlight_badge?: string | null;
  is_active: boolean;
  is_price_tbd?: boolean;
  sort_order: number;
};

export type DropshipperPlanListMeta = {
  items: DropshipperPlan[];
  launch_free_mode: boolean;
  launch_free_active: boolean;
  launch_free_ends_at: string | null;
  launch_notice_days: number;
  subscription_grace_days: number;
};

export type DropshipperSubscription = {
  id: string;
  plan_id: string;
  plan_slug: string;
  plan_name: string;
  billing_cycle: "monthly" | "yearly";
  status: "active" | "grace" | "expired";
  auto_renew: boolean;
  current_period_start: string | null;
  current_period_end: string | null;
  grace_ends_at: string | null;
  warned_7d_at: string | null;
  warned_3d_at: string | null;
  warned_1d_at: string | null;
  warned_expired_at?: string | null;
  warned_grace_last_day_at?: string | null;
  order_hold_active?: boolean;
  order_hold_started_at?: string | null;
};

export type EffectivePlan = {
  plan: DropshipperPlan;
  subscription: DropshipperSubscription | null;
  in_grace_period: boolean;
  days_remaining: number | null;
  order_hold_active?: boolean;
  order_hold_started_at?: string | null;
  subscription_expiry_policy?: string;
  subscription_grace_days?: number;
  usage: {
    external_products_count: number;
    monthly_offline_orders_count: number;
  };
  launch_free_mode?: boolean;
  launch_free_active?: boolean;
  launch_free_ends_at?: string | null;
};

export type DropshipperSubscriptionPeriod = {
  id: string;
  dropshipper_id: string;
  plan_id: string;
  plan_slug: string;
  plan_name: string;
  plan_name_bn: string;
  billing_cycle: string;
  period_start: string;
  period_end: string | null;
  amount: number;
  payment_method: string;
  payment_reference: string | null;
  status: string;
  approved_by: string | null;
  approved_by_name: string | null;
  reason: string | null;
  created_at: string;
};

export type DropshipperAccountEvent = {
  id: string;
  dropshipper_id: string;
  event_type: string;
  actor_type: string;
  actor_user_id: string | null;
  actor_name: string | null;
  occurred_at: string;
  plan_id: string | null;
  plan_slug: string | null;
  plan_name: string | null;
  amount: number | null;
  method: string | null;
  reference: string | null;
  status: string | null;
  reason: string | null;
  metadata: Record<string, unknown>;
};

export type PartnerHistoryResponse = {
  periods: DropshipperSubscriptionPeriod[];
  events: DropshipperAccountEvent[];
};

export type PlanPaymentRequest = {
  id: string;
  dropshipper_id: string;
  plan_id: string;
  plan_slug: string;
  plan_name: string;
  billing_cycle: "monthly" | "yearly";
  amount: number;
  payment_method: string;
  sender_number: string;
  transaction_id: string;
  status: "pending" | "approved" | "rejected";
  admin_note: string;
  processed_at: string | null;
  created_at: string;
};

/** SSR-safe public plans fetcher for `/dropshipping` pricing page. */
export async function getPublicDropshippingPlans(): Promise<DropshipperPlan[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/public/dropshipping/plans`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: DropshipperPlan[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export type PublicDropshippingSettings = {
  enabled: boolean;
  registration_fee: number;
  payout_unlock_days: number;
  min_withdrawal_amount: number;
  require_cod_reconciled: boolean;
  launch_free_mode?: boolean;
  launch_free_ends_at?: string | null;
  rto_charge_mode?: "order_shipping" | "fixed";
  rto_fixed_fee?: number;
  approval_review_time_bn?: string;
  approval_review_time_en?: string;
  launch_mode_enabled?: boolean;
  launch_mode_note_bn?: string;
  launch_mode_note_en?: string;
  calc_example_title_bn?: string;
  calc_example_title_en?: string;
  calc_example_retail_price?: number;
  calc_example_profit_min?: number;
  calc_example_profit_max?: number;
  active_catalog_count?: number;
  active_partners_count?: number | null;
  show_home_dual_strip?: boolean;
  payout_methods: string[];
};

export const DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS: PublicDropshippingSettings = {
  enabled: true,
  registration_fee: 0,
  payout_unlock_days: 3,
  min_withdrawal_amount: 500,
  require_cod_reconciled: true,
  launch_free_mode: false,
  launch_free_ends_at: null,
  rto_charge_mode: "order_shipping",
  rto_fixed_fee: 130,
  approval_review_time_bn: "২৪–৪৮ ঘণ্টার মধ্যে অ্যাডমিন যাচাই",
  approval_review_time_en: "Admin review within 24–48 hours",
  launch_mode_enabled: false,
  launch_mode_note_bn: "",
  launch_mode_note_en: "",
  calc_example_title_bn: "ওয়্যারলেস ইয়ারবাডস / স্মার্টওয়াচ",
  calc_example_title_en: "Wireless Earbuds / Smartwatch",
  calc_example_retail_price: 1290,
  calc_example_profit_min: 220,
  calc_example_profit_max: 350,
  active_catalog_count: 0,
  active_partners_count: null,
  show_home_dual_strip: true,
  payout_methods: ["bkash", "nagad", "bank"],
};

export type PublicCatalogPreviewItem = {
  id: string;
  title: string;
  image: string | null;
  retail_price: number;
  estimated_profit_min: number;
  estimated_profit_max: number;
};

/** SSR-safe public settings fetcher for `/dropshipping` honest copy. */
export async function getPublicDropshippingSettings(): Promise<PublicDropshippingSettings> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/public/dropshipping/settings`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS;
    const data = (await res.json()) as Partial<PublicDropshippingSettings>;
    return {
      ...DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS,
      ...data,
      enabled: data.enabled ?? DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS.enabled,
      registration_fee:
        typeof data.registration_fee === "number"
          ? data.registration_fee
          : DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS.registration_fee,
      payout_unlock_days:
        typeof data.payout_unlock_days === "number"
          ? data.payout_unlock_days
          : DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS.payout_unlock_days,
      min_withdrawal_amount:
        typeof data.min_withdrawal_amount === "number"
          ? data.min_withdrawal_amount
          : DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS.min_withdrawal_amount,
      require_cod_reconciled:
        data.require_cod_reconciled ??
        DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS.require_cod_reconciled,
      launch_free_mode: Boolean(data.launch_free_mode ?? false),
      launch_free_ends_at:
        typeof data.launch_free_ends_at === "string" ? data.launch_free_ends_at : null,
      payout_methods:
        Array.isArray(data.payout_methods) && data.payout_methods.length > 0
          ? data.payout_methods
          : DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS.payout_methods,
    };
  } catch {
    return DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS;
  }
}

/** SSR-safe public catalog preview fetcher (safe fields only: title, image, retail price, profit range). */
export async function getPublicDropshippingCatalogPreview(
  limit = 6,
): Promise<PublicCatalogPreviewItem[]> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/api/v1/public/dropshipping/catalog-preview?limit=${encodeURIComponent(String(limit))}`,
      {
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(6_000),
      },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: PublicCatalogPreviewItem[] };
    return (data.items ?? []).map((item) => ({
      ...item,
      image: item.image ? mediaUrl(item.image) : null,
    }));
  } catch {
    return [];
  }
}

export async function listPartnerBillingPlans(): Promise<DropshipperPlan[]> {
  const data = await bffJson<DropshipperPlanListMeta>("billing/plans");
  return data.items ?? [];
}

export async function listPartnerBillingPlansWithMeta(): Promise<DropshipperPlanListMeta> {
  return bffJson<DropshipperPlanListMeta>("billing/plans");
}

export async function getMySubscription(): Promise<EffectivePlan> {
  return bffJson<EffectivePlan>("billing/subscription");
}

export async function getMyBillingHistory(eventType?: string): Promise<PartnerHistoryResponse> {
  const qs = eventType ? `?event_type=${encodeURIComponent(eventType)}` : "";
  return bffJson<PartnerHistoryResponse>(`billing/history${qs}`);
}

export async function subscribePlanWithWallet(
  input: {
    plan_id: string;
    billing_cycle: "monthly" | "yearly";
    auto_renew?: boolean;
  },
  idempotencyKey?: string,
): Promise<EffectivePlan> {
  const headers: Record<string, string> = {};
  const trimmed = idempotencyKey?.trim();
  if (trimmed) {
    headers["Idempotency-Key"] = trimmed;
  }
  return bffJson<EffectivePlan>("billing/subscribe-wallet", {
    method: "POST",
    headers,
    body: JSON.stringify(input),
  });
}

export async function createManualPlanPayment(
  input: {
    plan_id: string;
    billing_cycle: "monthly" | "yearly";
    payment_method: "bkash" | "nagad" | "rocket" | "bangla_qr" | "bank";
    sender_number: string;
    transaction_id: string;
  },
  idempotencyKey?: string,
): Promise<PlanPaymentRequest> {
  const headers: Record<string, string> = {};
  const trimmed = idempotencyKey?.trim();
  if (trimmed) {
    headers["Idempotency-Key"] = trimmed;
  }
  return bffJson<PlanPaymentRequest>("billing/manual-payment", {
    method: "POST",
    headers,
    body: JSON.stringify(input),
  });
}

export async function listMyManualPlanPayments(): Promise<PlanPaymentRequest[]> {
  const data = await bffJson<{ items: PlanPaymentRequest[]; total: number }>(
    "billing/manual-payments",
  );
  return data.items ?? [];
}

export async function setSubscriptionAutoRenew(autoRenew: boolean): Promise<EffectivePlan> {
  return bffJson<EffectivePlan>("billing/auto-renew", {
    method: "PATCH",
    body: JSON.stringify({ auto_renew: autoRenew }),
  });
}

// ---------------------------------------------------------------------------
// External Products
// ---------------------------------------------------------------------------

export type ExternalProduct = {
  id: string;
  dropshipper_id: string;
  store_id: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  compare_at_price: number | null;
  cost_price: number | null;
  stock: number;
  weight_grams: number;
  sku: string;
  image_urls: string[];
  variants_json: Record<string, unknown>[];
  is_featured: boolean;
  is_active: boolean;
  hidden_over_plan_limit?: boolean;
  created_at: string;
  updated_at: string;
};

export type ExternalProductPageResult = {
  items: ExternalProduct[];
  total: number;
  page: number;
  limit: number;
};

export function getExternalProductPaginationMeta(total: number, page: number, limit: number) {
  const safeLimit = Math.max(1, limit);
  const safeTotal = Math.max(0, total);
  const totalPages = Math.max(1, Math.ceil(safeTotal / safeLimit));
  const safePage = Math.min(Math.max(1, page), totalPages);
  return {
    showControls: safeTotal > safeLimit,
    page: safePage,
    limit: safeLimit,
    total: safeTotal,
    totalPages,
    hasPrev: safePage > 1,
    hasNext: safePage < totalPages,
  };
}

export async function listExternalProductsPage(params?: {
  q?: string;
  activeOnly?: boolean;
  page?: number;
  limit?: number;
  signal?: AbortSignal;
}): Promise<ExternalProductPageResult> {
  const sp = new URLSearchParams();
  if (params?.q?.trim()) sp.set("q", params.q.trim());
  if (params?.activeOnly) sp.set("active_only", "true");
  if (params?.page && params.page > 0) sp.set("page", String(params.page));
  if (params?.limit && params.limit > 0) sp.set("limit", String(params.limit));
  const qs = sp.toString() ? `?${sp.toString()}` : "";
  const data = await bffJson<{
    items: ExternalProduct[];
    total: number;
    page?: number;
    limit?: number;
  }>(`external-products${qs}`, params?.signal ? { signal: params.signal } : undefined);
  const items = data.items ?? [];
  return {
    items,
    total: typeof data.total === "number" ? data.total : items.length,
    page: typeof data.page === "number" ? data.page : (params?.page ?? 1),
    limit: typeof data.limit === "number" ? data.limit : (params?.limit ?? 100),
  };
}

export async function getExternalProduct(productId: string): Promise<ExternalProduct> {
  return bffJson<ExternalProduct>(`external-products/${encodeURIComponent(productId)}`);
}

export async function listExternalProducts(q?: string): Promise<ExternalProduct[]> {
  const pageSize = 200;
  const first = await listExternalProductsPage({ q, page: 1, limit: pageSize });
  const all = [...first.items];
  const totalPages = Math.ceil(first.total / pageSize);
  for (let p = 2; p <= totalPages; p += 1) {
    const next = await listExternalProductsPage({ q, page: p, limit: pageSize });
    all.push(...next.items);
    if (next.items.length === 0) break;
  }
  return all;
}

export async function createExternalProduct(input: {
  title: string;
  slug?: string;
  description?: string;
  price: number;
  compare_at_price?: number | null;
  cost_price?: number | null;
  stock: number;
  weight_grams?: number;
  sku?: string;
  image_urls?: string[];
  is_featured?: boolean;
  is_active?: boolean;
}): Promise<ExternalProduct> {
  return bffJson<ExternalProduct>("external-products", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateExternalProduct(
  id: string,
  input: Partial<{
    title: string;
    description: string;
    price: number;
    compare_at_price: number | null;
    cost_price: number | null;
    stock: number;
    weight_grams: number;
    sku: string;
    image_urls: string[];
    is_featured: boolean;
    is_active: boolean;
  }>,
): Promise<ExternalProduct> {
  return bffJson<ExternalProduct>(`external-products/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function deleteExternalProduct(id: string): Promise<void> {
  await bffJson<void>(`external-products/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function uploadExternalProductImage(
  file: File,
): Promise<{ url: string; previewUrl: string }> {
  const form = new FormData();
  form.append("file", file);
  const res = await bffJson<{ url: string }>("external-products/upload-image", {
    method: "POST",
    body: form,
  });
  return { url: res.url, previewUrl: mediaUrl(res.url) };
}

// ---------------------------------------------------------------------------
// 1-Click Send to Implesia, Offline Orders & Self-Status
// ---------------------------------------------------------------------------

export async function sendOrderToImplesia(orderNumber: string): Promise<Record<string, unknown>> {
  return bffJson<Record<string, unknown>>(
    `orders/${encodeURIComponent(orderNumber)}/send-to-implesia`,
    { method: "POST" },
  );
}

export async function updateSelfFulfilledOrderStatus(
  orderNumber: string,
  status: "new" | "confirmed" | "packed" | "shipped" | "delivered" | "cancelled" | "returned",
  note = "",
): Promise<Record<string, unknown>> {
  return bffJson<Record<string, unknown>>(
    `orders/${encodeURIComponent(orderNumber)}/self-status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status, note }),
    },
  );
}

export async function createDropshipOfflineOrder(
  input: {
    items: Array<{
      source_type: "implesia" | "external";
      product_id: string;
      variant_id?: string | null;
      quantity: number;
      selling_price?: number;
    }>;
    customer_name: string;
    phone: string;
    district: string;
    area?: string;
    address: string;
    delivery_zone?: "inside" | "suburban" | "outside" | null;
    shipping_override?: number | null;
    note?: string;
    send_to_implesia_now?: boolean;
    incomplete_order_id?: string | null;
  },
  idempotencyKey: string,
): Promise<{ number: string; status: string; customer_total: number }> {
  return bffJson<{ number: string; status: string; customer_total: number }>("orders/offline", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(input),
  });
}

// ---------------------------------------------------------------------------
// Incomplete Checkout Recovery
// ---------------------------------------------------------------------------

export type IncompleteOrder = {
  id: string;
  store_id: string;
  customer_name: string;
  phone: string;
  district: string;
  area: string;
  address: string;
  items_json: Record<string, unknown>[];
  estimated_total: number;
  source_path: string;
  status: "open" | "contacted" | "converted" | "dismissed";
  converted_order_number: string | null;
  created_at: string;
  updated_at: string;
};

export async function listIncompleteOrders(status?: string): Promise<IncompleteOrder[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  const data = await bffJson<{ items: IncompleteOrder[]; total: number }>(
    `incomplete-orders${qs}`,
  );
  return data.items ?? [];
}

export async function getIncompleteOrder(id: string): Promise<IncompleteOrder> {
  return bffJson<IncompleteOrder>(`incomplete-orders/${encodeURIComponent(id)}`);
}

export async function updateIncompleteOrderStatus(
  id: string,
  status: "open" | "contacted" | "converted" | "dismissed",
): Promise<IncompleteOrder> {
  return bffJson<IncompleteOrder>(`incomplete-orders/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

// ---------------------------------------------------------------------------
// Ad Spend & True Net Profit Analytics
// ---------------------------------------------------------------------------

export type AdSpendEntry = {
  id: string;
  spend_date: string;
  platform: "meta" | "tiktok" | "google" | "other";
  amount_bdt: number;
  note: string;
  created_at: string;
};

export type PartnerAnalyticsOverview = {
  gross_profit_bdt: number;
  rto_deductions_bdt: number;
  ad_spend_bdt: number;
  net_profit_bdt: number;
  total_orders: number;
  implesia_orders_count: number;
  external_orders_count: number;
  delivered_count: number;
  returned_count: number;
  pending_partner_count: number;
  incomplete_open_count: number;
  incomplete_converted_count: number;
};

export async function listAdSpends(): Promise<{ items: AdSpendEntry[]; total_amount_bdt: number }> {
  return bffJson<{ items: AdSpendEntry[]; total_amount_bdt: number }>("analytics/ad-spend");
}

export async function createAdSpend(input: {
  spend_date: string;
  platform: "meta" | "tiktok" | "google" | "other";
  amount_bdt: number;
  note?: string;
}): Promise<AdSpendEntry> {
  return bffJson<AdSpendEntry>("analytics/ad-spend", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function deleteAdSpend(id: string): Promise<void> {
  await bffJson<void>(`analytics/ad-spend/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function getPartnerAnalyticsOverview(): Promise<PartnerAnalyticsOverview> {
  return bffJson<PartnerAnalyticsOverview>("analytics/overview");
}
