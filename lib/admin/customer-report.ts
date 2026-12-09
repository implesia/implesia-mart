/**
 * Pure helpers for Admin › Orders › Customer Report.
 * Counts, money, and courier risk come from the API. This module does not
 * fetch and does not send analytics.
 */

import { isOrderOrigin, normalizeBdPhone } from "@/lib/admin/orders-desk";

export const CUSTOMER_REPORT_HREF = "/admin/orders/customer-report";

/** Shown when no courier provider is connected. */
export const COURIER_NOT_CONFIGURED_MESSAGE = "Courier API এখনো যুক্ত করা হয়নি";

export const CUSTOMER_REPORT_STATUSES = [
  "new",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
] as const;

export type CustomerReportStatus = (typeof CUSTOMER_REPORT_STATUSES)[number];

export const COURIER_RISK_LEVELS = ["unknown", "low", "medium", "high"] as const;
export type CourierRiskLevel = (typeof COURIER_RISK_LEVELS)[number];

export const COURIER_PROVIDER_STATUSES = ["not_configured", "ok", "error", "unverified"] as const;
export type CourierProviderStatus = (typeof COURIER_PROVIDER_STATUSES)[number];

export type RiskTone = "green" | "amber" | "red" | "grey";

export type CustomerReportCustomer = {
  id: string;
  name: string;
  email: string;
};

export type CustomerReportSummary = {
  totalOrders: number;
  byStatus: Record<CustomerReportStatus, number>;
  deliveredCount: number;
  cancelledCount: number;
  returnedCount: number;
  /** Percent, 0–100, or null when the API has no rate. */
  successRate: number | null;
  totalSpent: number;
  firstOrderAt: string | null;
  lastOrderAt: string | null;
  onlineCount: number;
  offlineCount: number;
};

export type CustomerReportOrder = {
  id: string;
  number: string;
  status: string;
  origin: string;
  total: number;
  createdAt: string;
  trackingNumber: string;
};

export type CourierProviderRow = {
  provider: string;
  status: CourierProviderStatus;
  totalParcels: number;
  delivered: number;
  returnedOrCancelled: number;
  successRate: number | null;
  errorMessage: string | null;
  deliveryRatio?: number | null;
  cancellationRatio?: number | null;
  volumeBand?: string | null;
  volumeRange?: string | null;
  fraudReportsCount?: number | null;
  fraudCategories?: string[];
  fraudKeywords?: string[];
  reportedByYou?: boolean;
};

export type CourierTotals = {
  totalParcels: number;
  delivered: number;
  returnedOrCancelled: number;
  successRate: number | null;
};

export type CourierCheck = {
  enabled: boolean;
  checkedAt: string | null;
  stale: boolean;
  totals: CourierTotals;
  riskLevel: CourierRiskLevel;
  providers: CourierProviderRow[];
};

export type CustomerReport = {
  phone: string;
  customer: CustomerReportCustomer | null;
  summary: CustomerReportSummary;
  orders: CustomerReportOrder[];
  courierCheck: CourierCheck;
};

const PHONE_ERROR = "Enter an 11-digit Bangladesh mobile number.";

/** Null when the value is a Bangladesh mobile. Same rule as offline create. */
export function customerReportPhoneError(value: string) {
  const trimmed = value.trim();
  if (!trimmed || !normalizeBdPhone(trimmed)) return PHONE_ERROR;
  return null;
}

export function customerReportHref(phone: string) {
  const normalized = normalizeBdPhone(phone) ?? phone.trim();
  return `${CUSTOMER_REPORT_HREF}?phone=${encodeURIComponent(normalized)}`;
}

export function courierRiskBadge(level: CourierRiskLevel): { label: string; tone: RiskTone } {
  switch (level) {
    case "low":
      return { label: "Low risk", tone: "green" };
    case "medium":
      return { label: "Medium risk", tone: "amber" };
    case "high":
      return { label: "High risk", tone: "red" };
    default:
      return { label: "Unknown", tone: "grey" };
  }
}

/** Existing admin tones. Green, amber, red, and grey for unknown. */
export const RISK_TONE_CLASS: Record<RiskTone, string> = {
  green: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  amber: "bg-amber-50 text-amber-900 ring-amber-200",
  red: "bg-rose-50 text-rose-800 ring-rose-200",
  grey: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function formatSuccessRate(value: number | null) {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(2)}%`;
}

/** True when the card should say the courier API is not connected. */
export function courierCheckIsUnconfigured(check: {
  enabled: boolean;
  providers: readonly { status: string; provider?: string }[];
}) {
  if (!check.enabled) return true;
  if (check.providers.length === 0) return true;
  return check.providers.every((provider) => provider.status === "not_configured");
}

/**
 * Quick summary for the order page and the create form.
 * Courier risk is included only when a check has been stored (`checked_at`).
 */
export function customerRiskSummary(report: Pick<CustomerReport, "summary" | "courierCheck">) {
  const total = report.summary.totalOrders;
  const checkedAt = report.courierCheck.checkedAt?.trim() ?? "";
  return {
    ordersLabel: `${total} past ${total === 1 ? "order" : "orders"}`,
    successLabel: formatSuccessRate(report.summary.successRate),
    risk: checkedAt ? courierRiskBadge(report.courierCheck.riskLevel) : null,
  };
}

export function emptyStatusCounts(): Record<CustomerReportStatus, number> {
  return {
    new: 0,
    confirmed: 0,
    packed: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    returned: 0,
  };
}

export function isCourierRiskLevel(value: unknown): value is CourierRiskLevel {
  return value === "unknown" || value === "low" || value === "medium" || value === "high";
}

export function isCourierProviderStatus(value: unknown): value is CourierProviderStatus {
  return value === "not_configured" || value === "ok" || value === "error" || value === "unverified";
}

export function isCustomerReportStatus(value: unknown): value is CustomerReportStatus {
  return typeof value === "string" && (CUSTOMER_REPORT_STATUSES as readonly string[]).includes(value);
}

export function emptyCourierCheck(): CourierCheck {
  return {
    enabled: false,
    checkedAt: null,
    stale: false,
    totals: { totalParcels: 0, delivered: 0, returnedOrCancelled: 0, successRate: null },
    riskLevel: "unknown",
    providers: [],
  };
}

function readNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function readRate(value: unknown): number | null {
  if (value == null || value === "") return null;
  let parsed: number | null = null;
  if (typeof value === "number" && Number.isFinite(value)) parsed = value;
  else if (typeof value === "string" && value.trim()) {
    const n = Number(value);
    if (Number.isFinite(n)) parsed = n;
  }
  if (parsed == null) return null;
  // Backend sends 0–1 ratios (e.g. 0.84 for 84%, 1.0 for 100%). Normalize to 0–100 percent.
  if (parsed > 0 && parsed <= 1) return Math.round(parsed * 10000) / 100;
  return parsed;
}

function readPercent(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function readNullableNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function readStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function readText(value: unknown) {
  return typeof value === "string" ? value : "";
}

function readNullableText(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

export function mapCourierCheck(body: unknown): CourierCheck {
  if (!body || typeof body !== "object") return emptyCourierCheck();
  const row = body as Record<string, unknown>;
  const totalsRaw = (row.totals && typeof row.totals === "object" ? row.totals : {}) as Record<string, unknown>;
  const providersRaw = Array.isArray(row.providers) ? row.providers : [];
  const providers = providersRaw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const provider = item as Record<string, unknown>;
    const status = isCourierProviderStatus(provider.status) ? provider.status : "error";
    return [
      {
        provider: readText(provider.provider) || "Courier",
        status,
        totalParcels: readNumber(provider.total_parcels),
        delivered: readNumber(provider.delivered),
        returnedOrCancelled: readNumber(provider.returned_or_cancelled),
        successRate: readRate(provider.success_rate),
        errorMessage: readNullableText(provider.error_message),
        deliveryRatio: readPercent(provider.delivery_ratio),
        cancellationRatio: readPercent(provider.cancellation_ratio),
        volumeBand: readNullableText(provider.volume_band),
        volumeRange: readNullableText(provider.volume_range),
        fraudReportsCount: readNullableNumber(provider.fraud_reports_count),
        fraudCategories: readStringList(provider.fraud_categories),
        fraudKeywords: readStringList(provider.fraud_keywords),
        reportedByYou: provider.reported_by_you === true,
      } satisfies CourierProviderRow,
    ];
  });
  return {
    enabled: row.enabled === true,
    checkedAt: readNullableText(row.checked_at),
    stale: row.stale === true,
    totals: {
      totalParcels: readNumber(totalsRaw.total_parcels),
      delivered: readNumber(totalsRaw.delivered),
      returnedOrCancelled: readNumber(totalsRaw.returned_or_cancelled),
      successRate: readRate(totalsRaw.success_rate),
    },
    riskLevel: isCourierRiskLevel(row.risk_level) ? row.risk_level : "unknown",
    providers,
  };
}

/** Maps the admin JSON. Throws when the body is not an object. */
export function mapCustomerReport(body: unknown, fallbackPhone = ""): CustomerReport {
  if (!body || typeof body !== "object") {
    throw new Error("Customer report response was empty.");
  }
  const row = body as Record<string, unknown>;
  const summaryRaw = (row.summary && typeof row.summary === "object" ? row.summary : {}) as Record<string, unknown>;
  const byRaw = (summaryRaw.by_status && typeof summaryRaw.by_status === "object" ? summaryRaw.by_status : {}) as Record<
    string,
    unknown
  >;
  const byStatus = emptyStatusCounts();
  for (const status of CUSTOMER_REPORT_STATUSES) byStatus[status] = readNumber(byRaw[status]);
  const customerRaw = row.customer;
  let customer: CustomerReportCustomer | null = null;
  if (customerRaw && typeof customerRaw === "object") {
    const person = customerRaw as Record<string, unknown>;
    customer = {
      id: readText(person.id),
      name: readText(person.name),
      email: readText(person.email),
    };
  }
  const ordersRaw = Array.isArray(row.orders) ? row.orders : [];
  const orders = ordersRaw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const order = item as Record<string, unknown>;
    if (typeof order.id !== "string" || !order.id || typeof order.number !== "string" || !order.number) return [];
    return [
      {
        id: order.id,
        number: order.number,
        status: readText(order.status),
        origin: isOrderOrigin(order.origin) ? order.origin : readText(order.origin),
        total: readNumber(order.total),
        createdAt: readText(order.created_at),
        trackingNumber: readText(order.tracking_number),
      } satisfies CustomerReportOrder,
    ];
  });
  return {
    phone: readText(row.phone) || fallbackPhone,
    customer,
    summary: {
      totalOrders: readNumber(summaryRaw.total_orders),
      byStatus,
      deliveredCount: readNumber(summaryRaw.delivered_count),
      cancelledCount: readNumber(summaryRaw.cancelled_count),
      returnedCount: readNumber(summaryRaw.returned_count),
      successRate: readRate(summaryRaw.success_rate),
      totalSpent: readNumber(summaryRaw.total_spent),
      firstOrderAt: readNullableText(summaryRaw.first_order_at),
      lastOrderAt: readNullableText(summaryRaw.last_order_at),
      onlineCount: readNumber(summaryRaw.online_count),
      offlineCount: readNumber(summaryRaw.offline_count),
    },
    orders,
    courierCheck: row.courier_check == null ? emptyCourierCheck() : mapCourierCheck(row.courier_check),
  };
}
