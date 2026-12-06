import { authorizedFetch, MartApiError } from "@/lib/mart-api/products";

export type RiskLevel = "low" | "medium" | "high" | "unknown";

export type OwnDbRiskSummary = {
  totalOrders: number;
  delivered: number;
  returned: number;
  cancelled: number;
  successRatio: number | null;
  totalOrders90d: number;
  delivered90d: number;
  returned90d: number;
  cancelled90d: number;
  successRatio90d: number | null;
  ordersLast24h: number;
};

export type OrderRiskAssessment = {
  riskLevel: RiskLevel;
  isNewCustomer: boolean;
  callFirst: boolean;
  advanceRequired: boolean;
  reasonsBn: string[];
  reasonsEn: string[];
  ownDb: OwnDbRiskSummary;
  courierSuccessRate: number | null;
  courierFinishedParcels: number;
  courierCheckedAt: string | null;
};

export function mapOrderRiskAssessment(raw: Record<string, unknown>): OrderRiskAssessment {
  const levelRaw = String(raw.risk_level ?? "unknown");
  const riskLevel: RiskLevel =
    levelRaw === "low" || levelRaw === "medium" || levelRaw === "high" ? levelRaw : "unknown";
  const ownRaw = (raw.own_db && typeof raw.own_db === "object"
    ? raw.own_db
    : {}) as Record<string, unknown>;
  return {
    riskLevel,
    isNewCustomer: Boolean(raw.is_new_customer),
    callFirst: Boolean(raw.call_first),
    advanceRequired: Boolean(raw.advance_required),
    reasonsBn: Array.isArray(raw.reasons_bn) ? raw.reasons_bn.map(String) : [],
    reasonsEn: Array.isArray(raw.reasons_en) ? raw.reasons_en.map(String) : [],
    ownDb: {
      totalOrders: Number(ownRaw.total_orders ?? 0),
      delivered: Number(ownRaw.delivered ?? 0),
      returned: Number(ownRaw.returned ?? 0),
      cancelled: Number(ownRaw.cancelled ?? 0),
      successRatio: typeof ownRaw.success_ratio === "number" ? ownRaw.success_ratio : null,
      totalOrders90d: Number(ownRaw.total_orders_90d ?? 0),
      delivered90d: Number(ownRaw.delivered_90d ?? 0),
      returned90d: Number(ownRaw.returned_90d ?? 0),
      cancelled90d: Number(ownRaw.cancelled_90d ?? 0),
      successRatio90d:
        typeof ownRaw.success_ratio_90d === "number" ? ownRaw.success_ratio_90d : null,
      ordersLast24h: Number(ownRaw.orders_last_24h ?? 0),
    },
    courierSuccessRate:
      typeof raw.courier_success_rate === "number" ? raw.courier_success_rate : null,
    courierFinishedParcels: Number(raw.courier_finished_parcels ?? 0),
    courierCheckedAt:
      typeof raw.courier_checked_at === "string" ? raw.courier_checked_at : null,
  };
}

export async function getAdminOrderRisk(
  phone: string,
  refresh = false,
): Promise<OrderRiskAssessment> {
  const qs = new URLSearchParams({ phone, refresh: String(refresh) });
  const response = await authorizedFetch(`/api/v1/admin/customers/risk-check?${qs.toString()}`);
  if (!response.ok) {
    throw new MartApiError("Could not load customer risk assessment.");
  }
  return mapOrderRiskAssessment((await response.json()) as Record<string, unknown>);
}

export async function getPartnerOrderRisk(
  phone: string,
  refresh = false,
): Promise<OrderRiskAssessment> {
  const qs = new URLSearchParams({ phone, refresh: String(refresh) });
  const response = await fetch(`/api/dropshipper/risk-check?${qs.toString()}`, {
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new MartApiError("Could not load customer risk assessment.");
  }
  return mapOrderRiskAssessment((await response.json()) as Record<string, unknown>);
}

export async function overrideOrderRiskAdvance(
  orderId: string,
  reason: string,
): Promise<{ orderNumber: string; reason: string; overriddenAt: string }> {
  const response = await authorizedFetch(
    `/api/v1/admin/orders/${encodeURIComponent(orderId)}/risk-advance-override`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    },
  );
  if (!response.ok) {
    throw new MartApiError("Could not record high-risk advance override.");
  }
  const raw = (await response.json()) as Record<string, unknown>;
  return {
    orderNumber: String(raw.order_number ?? ""),
    reason: String(raw.risk_advance_override_reason ?? reason),
    overriddenAt: String(raw.risk_advance_override_at ?? ""),
  };
}
