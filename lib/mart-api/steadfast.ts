/**
 * Typed Admin & Superadmin Steadfast Courier API client (Phases 23–25).
 *
 * All requests go through the admin BFF proxy (`/api/proxy/api/v1/admin/courier/steadfast/...`)
 * via `authorizedFetch`. Superadmin-only finance routes (`balance`, `payments`, `reconcile`)
 * are also strictly enforced server-side (`RequireSuperadmin`).
 */

import { MartApiError, authorizedFetch, type MartApiErrorKind } from "@/lib/mart-api/products";

export class SteadfastApiError extends MartApiError {
  readonly status: number;

  constructor(
    message: string,
    status: number,
    options: { kind?: MartApiErrorKind; code?: string | null } = {},
  ) {
    super(message, {
      kind: options.kind ?? (status >= 500 ? "server" : "request"),
      code: options.code ?? null,
    });
    this.name = "SteadfastApiError";
    this.status = status;
  }
}

async function throwSteadfastError(res: Response, fallback: string): Promise<never> {
  let message = fallback;
  let code: string | null = null;
  try {
    const parsed = (await res.json()) as {
      error?: { message?: string; code?: string; error_code?: string };
      detail?: string;
    };
    if (typeof parsed.error?.message === "string" && parsed.error.message.trim()) {
      message = parsed.error.message.trim();
    } else if (typeof parsed.detail === "string" && parsed.detail.trim()) {
      message = parsed.detail.trim();
    }
    if (typeof parsed.error?.code === "string") {
      code = parsed.error.code;
    } else if (typeof parsed.error?.error_code === "string") {
      code = parsed.error.error_code;
    }
  } catch {
    /* ignore non-JSON body */
  }
  if (message === fallback) {
    if (res.status === 401) message = "Sign in again to use courier actions.";
    else if (res.status === 403) message = "Your role does not have permission for this courier action.";
  }
  throw new SteadfastApiError(message, res.status, { code });
}

export const STEADFAST_PATHS = {
  ping: "/api/v1/admin/courier/steadfast/ping",
  bookOrder: (orderId: string) =>
    `/api/v1/admin/courier/steadfast/orders/${encodeURIComponent(orderId)}/book`,
  bulkBook: "/api/v1/admin/courier/steadfast/orders/bulk-book",
  refreshStatus: (orderId: string) =>
    `/api/v1/admin/courier/steadfast/orders/${encodeURIComponent(orderId)}/refresh-status`,
  tracking: (orderId: string) =>
    `/api/v1/admin/courier/steadfast/orders/${encodeURIComponent(orderId)}/tracking`,
  pickupRequest: "/api/v1/admin/courier/steadfast/pickup-request",
  returnRequests: "/api/v1/admin/courier/steadfast/return-requests",
  returnRequestDetail: (requestId: string) =>
    `/api/v1/admin/courier/steadfast/return-requests/${encodeURIComponent(requestId)}`,
  overview: "/api/v1/admin/courier/steadfast/overview",
  syncLocations: "/api/v1/admin/courier/steadfast/sync-locations",
  balance: "/api/v1/admin/courier/steadfast/balance",
  payments: "/api/v1/admin/courier/steadfast/payments",
  paymentDetail: (paymentId: string) =>
    `/api/v1/admin/courier/steadfast/payments/${encodeURIComponent(paymentId)}`,
  reconcilePayment: (paymentId: string) =>
    `/api/v1/admin/courier/steadfast/payments/${encodeURIComponent(paymentId)}/reconcile`,
} as const;

/**
 * Only fetch Steadfast tracking for orders that already have a Steadfast courier
 * assignment or tracking number, avoiding guaranteed 404 console noise on unbooked orders.
 */
export function shouldFetchSteadfastTracking(order: {
  courierName?: string | null;
  trackingNumber?: string | null;
}): boolean {
  const courier = (order.courierName ?? "").trim().toLowerCase();
  const tracking = (order.trackingNumber ?? "").trim();
  if (courier.includes("steadfast")) return true;
  if (!courier && tracking.length > 0) return true;
  return false;
}

export type SteadfastPingResult = {
  configured: boolean;
  ok: boolean;
  balance: number | null;
  circuitOpen: boolean;
  circuitRetryAfterSeconds: number;
  consecutiveAuthFailures: number;
  error: string | null;
};

export type SteadfastTrackingEvent = {
  status?: string;
  message?: string;
  trackingMessage?: string;
  timestamp?: string | null;
  source?: string;
  raw?: Record<string, unknown>;
};

export type SteadfastShipment = {
  id: string;
  orderId: string | null;
  provider: string;
  invoice: string;
  consignmentId: string | null;
  trackingCode: string;
  codAmount: number;
  deliveryStatus: string;
  returnStatus: string | null;
  isFinal: boolean;
  isReturnReceived: boolean;
  trackingEvents: SteadfastTrackingEvent[];
  lastSyncedAt: string | null;
  bookedById: string | null;
  bookedAt: string | null;
  settledPaymentId: string | null;
  settledAmount: number | null;
  settledAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BookOrderInput = {
  note?: string;
  codAmountOverride?: number;
  recipientName?: string;
  recipientPhone?: string;
  recipientAddress?: string;
  deliveryType?: 0 | 1;
};

export type BulkBookOrdersInput = {
  orderIds: string[];
  note?: string;
};

export type BulkBookItemResult = {
  orderId: string;
  orderNumber: string | null;
  status: "booked" | "skipped" | "error";
  shipment: SteadfastShipment | null;
  errors: Record<string, unknown>;
  message: string;
};

export type BulkBookResult = {
  requested: number;
  booked: number;
  skipped: number;
  failed: number;
  results: BulkBookItemResult[];
};

export type RefreshStatusResult = {
  shipment: SteadfastShipment;
  orderStatus: string | null;
  cooldownCached: boolean;
  trackingEvents: SteadfastTrackingEvent[];
};

export type OrderCourierTrackingResult = {
  shipment: SteadfastShipment;
  trackingEvents: SteadfastTrackingEvent[];
  cached: boolean;
};

export type PickupRequestInput = {
  address?: string;
  phone?: string;
  note?: string;
};

export type PickupRequestResult = {
  ok: boolean;
  raw: Record<string, unknown>;
};

export type ReturnRequestInput = {
  orderId?: string;
  consignmentId?: string;
  invoice?: string;
  trackingCode?: string;
  reason?: string;
};

export type ReturnRequestResult = {
  ok: boolean;
  data: Record<string, unknown>;
};

export type ReturnRequestItem = {
  id: string;
  consignmentId: string | null;
  invoice: string | null;
  trackingCode: string | null;
  reason: string;
  status: string;
  isReturnReceived: boolean;
  createdAt: string | null;
  raw: Record<string, unknown>;
};

export type SteadfastOverview = {
  balance: number | null;
  parcelStates: Record<string, unknown>;
  stats: Record<string, unknown> | null;
  cached: boolean;
};

export type SyncLocationsResult = {
  provider: string;
  syncedCount: number;
  districtsCount: number;
  syncedAt: string;
};

export type SteadfastBalanceResult = {
  currentBalance: number | null;
  raw: Record<string, unknown>;
};

export type SteadfastPaymentItem = {
  id: string;
  amount: number | null;
  status: string;
  method: string;
  createdAt: string | null;
  parcelCount: number | null;
  raw: Record<string, unknown>;
};

export type SteadfastPaymentsPage = {
  items: SteadfastPaymentItem[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};

export type ReconcileMatchedOrder = {
  orderId: string;
  orderNumber: string;
  shipmentId: string | null;
  consignmentId: string | null;
  orderTotal: number;
  paidBefore: number;
  dueBefore: number;
  settledAmount: number;
  alreadyReconciled: boolean;
  settledPaymentId: string | null;
};

export type SteadfastPaymentDetail = {
  payment: Record<string, unknown>;
  matchedOrders: ReconcileMatchedOrder[];
  unmatchedParcels: Record<string, unknown>[];
  alreadyReconciledCount: number;
  pendingReconcileCount: number;
};

export type SteadfastReconcileResult = {
  paymentId: string;
  reconciledCount: number;
  alreadyReconciledCount: number;
  unmatchedCount: number;
  totalAmountApplied: number;
  matchedOrders: ReconcileMatchedOrder[];
  unmatchedParcels: Record<string, unknown>[];
};

// ---------------------------------------------------------------------------
// Pure Mapping & Display Helpers (tested in tests/steadfast-admin.test.ts)
// ---------------------------------------------------------------------------

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

function asStr(val: unknown, fallback = ""): string {
  if (typeof val === "string") return val;
  if (typeof val === "number") return String(val);
  return fallback;
}

function asOptStr(val: unknown): string | null {
  const s = asStr(val).trim();
  return s ? s : null;
}

function asNum(val: unknown, fallback = 0): number {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim()) {
    const parsed = Number(val.replace(/,/g, ""));
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function asOptNum(val: unknown): number | null {
  if (val === null || val === undefined || typeof val === "boolean") return null;
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim()) {
    const parsed = Number(val.replace(/,/g, ""));
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export function mapTrackingEvents(raw: unknown): SteadfastTrackingEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry) => entry && typeof entry === "object")
    .map((entry) => {
      const rec = entry as Record<string, unknown>;
      return {
        status: asOptStr(rec.delivery_status ?? rec.status ?? rec.state) ?? undefined,
        message: asOptStr(rec.message ?? rec.tracking_message ?? rec.event ?? rec.description) ?? undefined,
        trackingMessage: asOptStr(rec.tracking_message) ?? undefined,
        timestamp: asOptStr(rec.timestamp ?? rec.created_at ?? rec.updated_at ?? rec.time ?? rec.date),
        source: asOptStr(rec.source) ?? undefined,
        raw: rec,
      };
    });
}

export function mapShipment(raw: unknown): SteadfastShipment {
  const r = asRecord(raw);
  return {
    id: asStr(r.id),
    orderId: asOptStr(r.order_id),
    provider: asStr(r.provider, "steadfast"),
    invoice: asStr(r.invoice),
    consignmentId: asOptStr(r.consignment_id),
    trackingCode: asStr(r.tracking_code),
    codAmount: Math.trunc(asNum(r.cod_amount, 0)),
    deliveryStatus: asStr(r.delivery_status, "in_review"),
    returnStatus: asOptStr(r.return_status),
    isFinal: Boolean(r.is_final),
    isReturnReceived: Boolean(r.is_return_received),
    trackingEvents: mapTrackingEvents(r.tracking_events),
    lastSyncedAt: asOptStr(r.last_synced_at),
    bookedById: asOptStr(r.booked_by_id),
    bookedAt: asOptStr(r.booked_at),
    settledPaymentId: asOptStr(r.settled_payment_id),
    settledAmount: asOptNum(r.settled_amount),
    settledAt: asOptStr(r.settled_at),
    createdAt: asStr(r.created_at),
    updatedAt: asStr(r.updated_at),
  };
}

function mapMatchedOrder(raw: unknown): ReconcileMatchedOrder {
  const r = asRecord(raw);
  return {
    orderId: asStr(r.order_id),
    orderNumber: asStr(r.order_number),
    shipmentId: asOptStr(r.shipment_id),
    consignmentId: asOptStr(r.consignment_id),
    orderTotal: Math.trunc(asNum(r.order_total, 0)),
    paidBefore: Math.trunc(asNum(r.paid_before, 0)),
    dueBefore: Math.trunc(asNum(r.due_before, 0)),
    settledAmount: Math.trunc(asNum(r.settled_amount, 0)),
    alreadyReconciled: Boolean(r.already_reconciled),
    settledPaymentId: asOptStr(r.settled_payment_id),
  };
}

export function mapReturnRequestItem(raw: unknown): ReturnRequestItem {
  const r = asRecord(raw);
  const status = asStr(r.status ?? r.return_status, "pending").toLowerCase();
  const received =
    Boolean(r.is_return_received) ||
    status === "cancelled_return_received" ||
    status === "partial_delivered_return_received" ||
    status === "received" ||
    status === "completed";
  return {
    id: asStr(r.id ?? r.request_id ?? r.consignment_id ?? Math.random().toString(36).slice(2)),
    consignmentId: asOptStr(r.consignment_id),
    invoice: asOptStr(r.invoice),
    trackingCode: asOptStr(r.tracking_code),
    reason: asStr(r.reason ?? r.note, ""),
    status,
    isReturnReceived: received,
    createdAt: asOptStr(r.created_at ?? r.updated_at),
    raw: r,
  };
}

export function mapPaymentItem(raw: unknown): SteadfastPaymentItem {
  const r = asRecord(raw);
  return {
    id: asStr(r.id ?? r.payment_id),
    amount: asOptNum(r.amount ?? r.total_amount ?? r.payable_amount ?? r.cod_amount),
    status: asStr(r.status, "paid"),
    method: asStr(r.payment_method ?? r.method ?? r.bank_name, "Bank / MFS"),
    createdAt: asOptStr(r.created_at ?? r.paid_at ?? r.date),
    parcelCount: asOptNum(r.parcel_count ?? r.total_parcels ?? r.consignments_count),
    raw: r,
  };
}

export type SteadfastStatusBadgeMeta = {
  label: string;
  tone: "emerald" | "amber" | "rose" | "indigo" | "slate";
  isPendingApproval: boolean;
  isConfirmed: boolean;
};

export function formatSteadfastStatusMeta(rawStatus: string | null | undefined): SteadfastStatusBadgeMeta {
  const key = (rawStatus ?? "").trim().toLowerCase();
  if (!key) {
    return { label: "In Review", tone: "slate", isPendingApproval: false, isConfirmed: false };
  }
  if (key.endsWith("_approval_pending") || key.includes("approval_pending")) {
    const prefix = key.startsWith("delivered")
      ? "Delivered"
      : key.startsWith("partial")
        ? "Partial"
        : key.startsWith("cancelled")
          ? "Cancelled"
          : "Status";
    return {
      label: `${prefix} · Pending Rider Approval`,
      tone: "amber",
      isPendingApproval: true,
      isConfirmed: false,
    };
  }
  if (key === "delivered") {
    return { label: "Delivered (Confirmed)", tone: "emerald", isPendingApproval: false, isConfirmed: true };
  }
  if (key === "partial_delivered") {
    return {
      label: "Partial Delivered · Review Required",
      tone: "amber",
      isPendingApproval: false,
      isConfirmed: true,
    };
  }
  if (key === "cancelled") {
    return { label: "Cancelled (Confirmed)", tone: "rose", isPendingApproval: false, isConfirmed: true };
  }
  if (key === "hold" || key === "exceptional") {
    return {
      label: key === "hold" ? "On Hold" : "Exceptional Alert",
      tone: "rose",
      isPendingApproval: false,
      isConfirmed: false,
    };
  }
  if (key === "in_review") {
    return { label: "In Review", tone: "indigo", isPendingApproval: false, isConfirmed: false };
  }
  if (key === "pending") {
    return { label: "Pending Pickup / Transit", tone: "indigo", isPendingApproval: false, isConfirmed: false };
  }
  return {
    label: key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    tone: "slate",
    isPendingApproval: false,
    isConfirmed: false,
  };
}

export type ReturnStageBadgeMeta = {
  label: string;
  tone: "emerald" | "amber" | "slate";
  received: boolean;
};

export function formatReturnStageMeta(
  returnStatus: string | null | undefined,
  isReturnReceived: boolean,
): ReturnStageBadgeMeta | null {
  const key = (returnStatus ?? "").trim().toLowerCase();
  if (
    isReturnReceived ||
    key === "cancelled_return_received" ||
    key === "partial_delivered_return_received"
  ) {
    return { label: "Return Received", tone: "emerald", received: true };
  }
  if (!key) return null;
  if (key.includes("rider_assigned")) {
    return { label: "Return Rider Assigned", tone: "amber", received: false };
  }
  if (key.includes("return")) {
    return { label: "Return Processing", tone: "slate", received: false };
  }
  return null;
}

export type SteadfastKpiBucket = {
  count: number;
  codAmount: number;
};

export type SteadfastOverviewKpis = {
  inReview: SteadfastKpiBucket;
  deliveryProcessing: SteadfastKpiBucket;
  codProcessing: SteadfastKpiBucket;
  returnRequests: SteadfastKpiBucket;
};

function readBucket(source: Record<string, unknown>, keys: string[]): SteadfastKpiBucket {
  for (const key of keys) {
    const val = source[key];
    if (typeof val === "number" && Number.isFinite(val)) {
      return { count: Math.trunc(val), codAmount: 0 };
    }
    if (val && typeof val === "object" && !Array.isArray(val)) {
      const obj = val as Record<string, unknown>;
      return {
        count: Math.trunc(asNum(obj.count ?? obj.total ?? obj.parcels ?? obj.parcel_count, 0)),
        codAmount: Math.trunc(asNum(obj.cod_amount ?? obj.cod ?? obj.amount ?? obj.total_cod, 0)),
      };
    }
  }
  return { count: 0, codAmount: 0 };
}

export function extractOverviewKpis(parcelStates: Record<string, unknown>): SteadfastOverviewKpis {
  const nestedData = asRecord(parcelStates.data);
  const nestedStates = asRecord(parcelStates.states);
  const dataStates = asRecord(nestedData.states);
  const src: Record<string, unknown> = {
    ...parcelStates,
    ...nestedData,
    ...nestedStates,
    ...dataStates,
  };
  return {
    inReview: readBucket(src, ["in_review", "inReview", "pending_review"]),
    deliveryProcessing: readBucket(src, [
      "delivery_processing",
      "pending",
      "in_transit",
      "processing",
    ]),
    codProcessing: readBucket(src, ["cod_processing", "cod_pending", "delivered_approval_pending"]),
    returnRequests: readBucket(src, ["return_requests", "returns", "cancelled_return_processing", "cancelled"]),
  };
}

// ---------------------------------------------------------------------------
// API Methods
// ---------------------------------------------------------------------------

export async function pingSteadfast(): Promise<SteadfastPingResult> {
  const res = await authorizedFetch(STEADFAST_PATHS.ping);
  if (!res.ok) await throwSteadfastError(res, "Could not ping Steadfast.");
  const r = asRecord(await res.json());
  return {
    configured: Boolean(r.configured),
    ok: Boolean(r.ok),
    balance: asOptNum(r.balance),
    circuitOpen: Boolean(r.circuit_open),
    circuitRetryAfterSeconds: Math.trunc(asNum(r.circuit_retry_after_seconds, 0)),
    consecutiveAuthFailures: Math.trunc(asNum(r.consecutive_auth_failures, 0)),
    error: asOptStr(r.error),
  };
}

export async function bookOrder(orderId: string, input: BookOrderInput = {}): Promise<SteadfastShipment> {
  const body: Record<string, unknown> = {};
  if (input.note !== undefined) body.note = input.note;
  if (input.codAmountOverride !== undefined) body.cod_amount_override = input.codAmountOverride;
  if (input.recipientName !== undefined) body.recipient_name = input.recipientName;
  if (input.recipientPhone !== undefined) body.recipient_phone = input.recipientPhone;
  if (input.recipientAddress !== undefined) body.recipient_address = input.recipientAddress;
  if (input.deliveryType !== undefined) body.delivery_type = input.deliveryType;

  const res = await authorizedFetch(STEADFAST_PATHS.bookOrder(orderId), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) await throwSteadfastError(res, "Could not book order on Steadfast.");
  return mapShipment(await res.json());
}

export async function bulkBookOrders(input: BulkBookOrdersInput): Promise<BulkBookResult> {
  const res = await authorizedFetch(STEADFAST_PATHS.bulkBook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      order_ids: input.orderIds,
      ...(input.note !== undefined ? { note: input.note } : {}),
    }),
  });
  if (!res.ok) await throwSteadfastError(res, "Bulk booking on Steadfast failed.");
  const r = asRecord(await res.json());
  const rawResults = Array.isArray(r.results) ? r.results : [];
  return {
    requested: Math.trunc(asNum(r.requested, input.orderIds.length)),
    booked: Math.trunc(asNum(r.booked, 0)),
    skipped: Math.trunc(asNum(r.skipped, 0)),
    failed: Math.trunc(asNum(r.failed, 0)),
    results: rawResults.map((item) => {
      const rec = asRecord(item);
      const st = asStr(rec.status, "error");
      const status: BulkBookItemResult["status"] =
        st === "booked" || st === "skipped" ? st : "error";
      return {
        orderId: asStr(rec.order_id),
        orderNumber: asOptStr(rec.order_number),
        status,
        shipment: rec.shipment ? mapShipment(rec.shipment) : null,
        errors: asRecord(rec.errors),
        message: asStr(rec.message),
      };
    }),
  };
}

export async function refreshOrderStatus(orderId: string): Promise<RefreshStatusResult> {
  const res = await authorizedFetch(STEADFAST_PATHS.refreshStatus(orderId), { method: "POST" });
  if (!res.ok) await throwSteadfastError(res, "Could not refresh Steadfast status.");
  const r = asRecord(await res.json());
  return {
    shipment: mapShipment(r.shipment),
    orderStatus: asOptStr(r.order_status),
    cooldownCached: Boolean(r.cooldown_cached),
    trackingEvents: mapTrackingEvents(r.tracking_events),
  };
}

export async function getOrderCourierTracking(orderId: string): Promise<OrderCourierTrackingResult> {
  const res = await authorizedFetch(STEADFAST_PATHS.tracking(orderId));
  if (!res.ok) await throwSteadfastError(res, "Could not load courier tracking.");
  const r = asRecord(await res.json());
  return {
    shipment: mapShipment(r.shipment),
    trackingEvents: mapTrackingEvents(r.tracking_events),
    cached: Boolean(r.cached),
  };
}

export async function createPickupRequest(input: PickupRequestInput = {}): Promise<PickupRequestResult> {
  const body: Record<string, unknown> = {};
  if (input.address?.trim()) body.address = input.address.trim();
  if (input.phone?.trim()) body.phone = input.phone.trim();
  if (input.note?.trim()) body.note = input.note.trim();

  const res = await authorizedFetch(STEADFAST_PATHS.pickupRequest, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) await throwSteadfastError(res, "Could not submit pickup request.");
  const r = asRecord(await res.json());
  return { ok: Boolean(r.ok ?? true), raw: asRecord(r.raw) };
}

export async function createReturnRequest(input: ReturnRequestInput): Promise<ReturnRequestResult> {
  const body: Record<string, unknown> = {};
  if (input.orderId) body.order_id = input.orderId;
  if (input.consignmentId) body.consignment_id = input.consignmentId;
  if (input.invoice) body.invoice = input.invoice;
  if (input.trackingCode) body.tracking_code = input.trackingCode;
  if (input.reason !== undefined) body.reason = input.reason;

  const res = await authorizedFetch(STEADFAST_PATHS.returnRequests, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) await throwSteadfastError(res, "Could not create return request.");
  const r = asRecord(await res.json());
  return { ok: Boolean(r.ok ?? true), data: asRecord(r.data) };
}

export async function listReturnRequests(): Promise<ReturnRequestItem[]> {
  const res = await authorizedFetch(STEADFAST_PATHS.returnRequests);
  if (!res.ok) await throwSteadfastError(res, "Could not load return requests.");
  const data = await res.json();
  return Array.isArray(data) ? data.map(mapReturnRequestItem) : [];
}

export async function getOverview(params?: {
  startDate?: string;
  endDate?: string;
}): Promise<SteadfastOverview> {
  const query = new URLSearchParams();
  if (params?.startDate) query.set("start_date", params.startDate);
  if (params?.endDate) query.set("end_date", params.endDate);
  const qs = query.toString();
  const res = await authorizedFetch(`${STEADFAST_PATHS.overview}${qs ? `?${qs}` : ""}`);
  if (!res.ok) await throwSteadfastError(res, "Could not load Steadfast overview.");
  const r = asRecord(await res.json());
  return {
    balance: asOptNum(r.balance),
    parcelStates: asRecord(r.parcel_states),
    stats: r.stats ? asRecord(r.stats) : null,
    cached: Boolean(r.cached),
  };
}

export async function syncLocations(): Promise<SyncLocationsResult> {
  const res = await authorizedFetch(STEADFAST_PATHS.syncLocations, { method: "POST" });
  if (!res.ok) await throwSteadfastError(res, "Could not sync delivery thanas.");
  const r = asRecord(await res.json());
  return {
    provider: asStr(r.provider, "steadfast"),
    syncedCount: Math.trunc(asNum(r.synced_count, 0)),
    districtsCount: Math.trunc(asNum(r.districts_count, 0)),
    syncedAt: asStr(r.synced_at),
  };
}

// ---------------------------------------------------------------------------
// Superadmin-Only Finance & COD Reconciliation
// ---------------------------------------------------------------------------

export async function getBalance(): Promise<SteadfastBalanceResult> {
  const res = await authorizedFetch(STEADFAST_PATHS.balance);
  if (!res.ok) await throwSteadfastError(res, "Could not load Steadfast balance.");
  const r = asRecord(await res.json());
  return {
    currentBalance: asOptNum(r.current_balance),
    raw: asRecord(r.raw),
  };
}

export async function listPayments(params?: {
  page?: number;
  pageSize?: number;
}): Promise<SteadfastPaymentsPage> {
  const query = new URLSearchParams();
  if (params?.page) query.set("page", String(params.page));
  if (params?.pageSize) query.set("page_size", String(params.pageSize));
  const qs = query.toString();
  const res = await authorizedFetch(`${STEADFAST_PATHS.payments}${qs ? `?${qs}` : ""}`);
  if (!res.ok) await throwSteadfastError(res, "Could not load Steadfast payouts.");
  const r = asRecord(await res.json());
  const rawItems = Array.isArray(r.items) ? r.items : [];
  return {
    items: rawItems.map(mapPaymentItem),
    total: Math.trunc(asNum(r.total, rawItems.length)),
    page: Math.trunc(asNum(r.page, params?.page ?? 1)),
    pageSize: Math.trunc(asNum(r.page_size, params?.pageSize ?? 20)),
    pages: Math.trunc(asNum(r.pages, 0)),
  };
}

export async function getPaymentDetail(paymentId: string): Promise<SteadfastPaymentDetail> {
  const res = await authorizedFetch(STEADFAST_PATHS.paymentDetail(paymentId));
  if (!res.ok) await throwSteadfastError(res, "Could not load payout details.");
  const r = asRecord(await res.json());
  return {
    payment: asRecord(r.payment),
    matchedOrders: Array.isArray(r.matched_orders) ? r.matched_orders.map(mapMatchedOrder) : [],
    unmatchedParcels: Array.isArray(r.unmatched_parcels)
      ? r.unmatched_parcels.map((p) => asRecord(p))
      : [],
    alreadyReconciledCount: Math.trunc(asNum(r.already_reconciled_count, 0)),
    pendingReconcileCount: Math.trunc(asNum(r.pending_reconcile_count, 0)),
  };
}

export async function reconcilePayment(paymentId: string): Promise<SteadfastReconcileResult> {
  const res = await authorizedFetch(STEADFAST_PATHS.reconcilePayment(paymentId), {
    method: "POST",
  });
  if (!res.ok) await throwSteadfastError(res, "Could not reconcile Steadfast payout.");
  const r = asRecord(await res.json());
  return {
    paymentId: asStr(r.payment_id, paymentId),
    reconciledCount: Math.trunc(asNum(r.reconciled_count, 0)),
    alreadyReconciledCount: Math.trunc(asNum(r.already_reconciled_count, 0)),
    unmatchedCount: Math.trunc(asNum(r.unmatched_count, 0)),
    totalAmountApplied: Math.trunc(asNum(r.total_amount_applied, 0)),
    matchedOrders: Array.isArray(r.matched_orders) ? r.matched_orders.map(mapMatchedOrder) : [],
    unmatchedParcels: Array.isArray(r.unmatched_parcels)
      ? r.unmatched_parcels.map((p) => asRecord(p))
      : [],
  };
}
