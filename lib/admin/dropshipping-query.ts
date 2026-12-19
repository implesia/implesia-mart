import { datePresetRange, type DatePreset } from "@/lib/admin/order-item-link";
import type { DropshipperStatus } from "@/lib/mart-api/admin-dropshipping";

export type PartnerStatusFilter = DropshipperStatus | "all";
export type PlansTab = "plans" | "payments";
export type SubscriptionStatusFilter = "all" | "active" | "grace" | "expired" | "hold";
export type SubscriptionExpiringFilter = "" | "7" | "14" | "30";

const VALID_PARTNER_STATUSES = new Set<DropshipperStatus>([
  "pending",
  "approved",
  "suspended",
  "rejected",
]);

const VALID_SUBSCRIPTION_STATUSES = new Set<SubscriptionStatusFilter>([
  "all",
  "active",
  "grace",
  "expired",
  "hold",
]);

const VALID_EXPIRING = new Set<SubscriptionExpiringFilter>(["", "7", "14", "30"]);

export function parsePartnerStatusParam(raw: string | null | undefined): PartnerStatusFilter {
  const val = (raw ?? "").trim().toLowerCase() as DropshipperStatus;
  return VALID_PARTNER_STATUSES.has(val) ? val : "all";
}

export function partnersHeadingForStatus(status: PartnerStatusFilter): {
  title: string;
  description: string;
} {
  if (status === "pending") {
    return {
      title: "Partner Applications & KYC",
      description:
        "Review pending dropshipper applications, inspect NID OCR checks, and approve or reject partner onboarding.",
    };
  }
  if (status === "suspended") {
    return {
      title: "Suspended & On-Hold Partners",
      description:
        "Review suspended or order-held dropshipper accounts, inspect suspension reasons, and reactivate eligible partners.",
    };
  }
  if (status === "approved") {
    return {
      title: "Approved Partners",
      description:
        "Active Implesia dropshipper storefronts, plans, wallet balances, and fulfillment performance.",
    };
  }
  if (status === "rejected") {
    return {
      title: "Rejected Partner Applications",
      description: "Previously rejected dropshipper applications with audit trail and reasons.",
    };
  }
  return {
    title: "Dropshipping Partners",
    description:
      "Review partner applications, verify NID KYC & OCR status, monitor storefronts, and manage plans & wallets.",
  };
}

export function buildPartnersUrl(params: {
  status?: PartnerStatusFilter;
  q?: string;
}): string {
  const qs = new URLSearchParams();
  if (params.status && params.status !== "all") qs.set("status", params.status);
  if (params.q?.trim()) qs.set("q", params.q.trim());
  const str = qs.toString();
  return str ? `/admin/dropshipping/partners?${str}` : "/admin/dropshipping/partners";
}

export function parseSubscriptionStatusParam(
  raw: string | null | undefined,
): SubscriptionStatusFilter {
  const val = (raw ?? "").trim().toLowerCase() as SubscriptionStatusFilter;
  return VALID_SUBSCRIPTION_STATUSES.has(val) ? val : "all";
}

export function parseSubscriptionExpiringParam(
  raw: string | null | undefined,
): SubscriptionExpiringFilter {
  const val = (raw ?? "").trim() as SubscriptionExpiringFilter;
  return VALID_EXPIRING.has(val) ? val : "";
}

export function subscriptionsHeadingForParams(
  expiring: SubscriptionExpiringFilter,
  status: SubscriptionStatusFilter,
): { title: string; description: string } {
  if (expiring) {
    return {
      title: `Active & Expiring Subscriptions (≤${expiring}d)`,
      description: `Partner subscriptions expiring within the next ${expiring} days — follow up on renewals before order-hold kicks in.`,
    };
  }
  if (status === "hold") {
    return {
      title: "Subscriptions on Order Hold",
      description:
        "Partners currently on order hold due to expired subscriptions. Renew or reactivate plans to restore storefront orders.",
    };
  }
  if (status === "grace") {
    return {
      title: "Subscriptions in Grace Period",
      description:
        "Partner plans inside their grace window before automatic downgrade or order hold.",
    };
  }
  return {
    title: "Subscriptions Overview & Directory",
    description:
      "Track active paid plans, MRR estimate, monthly revenue, upcoming expirations (7/14/30 days), and partner renewals.",
  };
}

export function buildSubscriptionsUrl(params: {
  expiring?: SubscriptionExpiringFilter;
  status?: SubscriptionStatusFilter;
  plan?: string;
  q?: string;
}): string {
  const qs = new URLSearchParams();
  if (params.expiring) qs.set("expiring", params.expiring);
  if (params.status && params.status !== "all") qs.set("status", params.status);
  if (params.plan && params.plan !== "all") qs.set("plan", params.plan);
  if (params.q?.trim()) qs.set("q", params.q.trim());
  const str = qs.toString();
  return str ? `/admin/dropshipping/subscriptions?${str}` : "/admin/dropshipping/subscriptions";
}

export function parsePlansTabParam(raw: string | null | undefined): PlansTab {
  return (raw ?? "").trim().toLowerCase() === "payments" ? "payments" : "plans";
}

export function plansHeadingForTab(tab: PlansTab): {
  title: string;
  description: string;
} {
  if (tab === "payments") {
    return {
      title: "Plan Payments Queue",
      description:
        "Verify manual bKash, Nagad, and Bangla QR subscription upgrade payments and activate partner plans.",
    };
  }
  return {
    title: "Plans & Pricing",
    description:
      "Edit Starter, Growth, and Business pricing, quotas, launch free mode, and grace period settings live.",
  };
}

export function buildPlansUrl(tab: PlansTab): string {
  return tab === "payments"
    ? "/admin/dropshipping/plans?tab=payments"
    : "/admin/dropshipping/plans";
}

export type DropshippingOverviewFilters = {
  preset: DatePreset;
  dateFrom: string;
  dateTo: string;
  partnerStatus: PartnerStatusFilter;
  plan: string;
  q: string;
};

export const EMPTY_DROPSHIPPING_OVERVIEW_FILTERS: DropshippingOverviewFilters = {
  preset: "all",
  dateFrom: "",
  dateTo: "",
  partnerStatus: "all",
  plan: "all",
  q: "",
};

export function hasActiveDropshippingOverviewFilters(
  filters: DropshippingOverviewFilters,
): boolean {
  return Boolean(
    filters.dateFrom.trim() ||
      filters.dateTo.trim() ||
      filters.partnerStatus !== "all" ||
      filters.plan !== "all" ||
      filters.q.trim(),
  );
}

export function applyOverviewDatePreset(
  current: DropshippingOverviewFilters,
  preset: DatePreset,
  now?: Date,
): DropshippingOverviewFilters {
  if (preset === "all") {
    return { ...current, preset: "all", dateFrom: "", dateTo: "" };
  }
  if (preset === "custom") {
    return { ...current, preset: "custom" };
  }
  const { dateFrom, dateTo } = datePresetRange(preset, now);
  return { ...current, preset, dateFrom, dateTo };
}

export function buildDropshipOrdersDrilldownUrl(filters: {
  dateFrom?: string;
  dateTo?: string;
  q?: string;
}): string {
  const qs = new URLSearchParams();
  qs.set("channel", "dropship");
  if (filters.dateFrom?.trim()) qs.set("date_from", filters.dateFrom.trim());
  if (filters.dateTo?.trim()) qs.set("date_to", filters.dateTo.trim());
  if (filters.q?.trim()) qs.set("q", filters.q.trim());
  return `/admin/orders/list?${qs.toString()}`;
}
