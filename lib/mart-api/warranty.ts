/**
 * Phase 9 (F4): Verified badge, product warranty terms, and warranty claim API client.
 */

import { MartApiError } from "@/lib/mart-api/products";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_MART_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

async function readApiError(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: unknown; message?: unknown };
    if (typeof data.detail === "string" && data.detail.trim()) return data.detail;
    if (typeof data.message === "string" && data.message.trim()) return data.message;
  } catch {
    /* ignore */
  }
  return fallback;
}

export type PublicWarrantyClaim = {
  claim_number: string;
  order_number: string;
  product_title: string;
  quantity: number;
  status: string;
  status_label_bn: string;
  status_label_en: string;
  rejection_reason: string;
  created_at_dhaka: string;
  updated_at_dhaka: string;
};

export type WarrantyClaimItem = {
  id: string;
  claim_number: string;
  order_number: string;
  product_title: string;
  quantity: number;
  description: string;
  status: string;
  status_label_bn: string;
  status_label_en: string;
  partner_note: string;
  partner_forwarded_at: string | null;
  admin_note: string;
  rejection_reason: string;
  warranty_expires_at: string | null;
  created_at: string;
  updated_at: string;
};

export type WarrantyClaimListResponse = {
  items: WarrantyClaimItem[];
  total: number;
  page: number;
  pages: number;
};

export type ProductClaimRateRow = {
  product_id: string;
  product_title: string;
  is_verified: boolean;
  warranty_months: number;
  delivered_units: number;
  claim_count: number;
  claim_rate_pct: number;
};

export async function submitPublicStoreWarrantyClaim(
  slug: string,
  payload: {
    token?: string;
    order_number?: string;
    phone?: string;
    order_item_id: string;
    quantity: number;
    description: string;
    proof_keys?: string[];
  },
): Promise<PublicWarrantyClaim> {
  const encoded = encodeURIComponent(slug.trim().toLowerCase());
  const res = await fetch(
    `${API_BASE_URL}/api/v1/public/stores/${encoded}/warranty-claims`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      cache: "no-store",
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new MartApiError(
      await readApiError(res, "ওয়ারেন্টি ক্লেইম জমা দেওয়া যায়নি।"),
    );
  }
  return (await res.json()) as PublicWarrantyClaim;
}

export async function listPublicStoreWarrantyClaims(
  slug: string,
  payload: { token?: string; order_number?: string; phone?: string },
): Promise<PublicWarrantyClaim[]> {
  const encoded = encodeURIComponent(slug.trim().toLowerCase());
  const res = await fetch(
    `${API_BASE_URL}/api/v1/public/stores/${encoded}/warranty-claims/status`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      cache: "no-store",
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new MartApiError(
      await readApiError(res, "ওয়ারেন্টি ক্লেইম খুঁজে পাওয়া যায়নি।"),
    );
  }
  return (await res.json()) as PublicWarrantyClaim[];
}

export async function listPartnerWarrantyClaims(params?: {
  status?: string;
  page?: number;
}): Promise<WarrantyClaimListResponse> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.page) qs.set("page", String(params.page));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const res = await fetch(`/api/dropshipper/warranty-claims${suffix}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new MartApiError(
      await readApiError(res, "Failed to load warranty claims."),
    );
  }
  return (await res.json()) as WarrantyClaimListResponse;
}

export async function forwardPartnerWarrantyClaim(
  claimId: string,
  partnerNote: string,
): Promise<WarrantyClaimItem> {
  const res = await fetch(
    `/api/dropshipper/warranty-claims/${encodeURIComponent(claimId)}/forward`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ partner_note: partnerNote }),
    },
  );
  if (!res.ok) {
    throw new MartApiError(
      await readApiError(res, "Failed to forward warranty claim."),
    );
  }
  return (await res.json()) as WarrantyClaimItem;
}

export async function listAdminWarrantyClaims(params?: {
  status?: string;
  page?: number;
}): Promise<WarrantyClaimListResponse> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.page) qs.set("page", String(params.page));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const res = await fetch(`/api/proxy/admin/warranty-claims${suffix}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new MartApiError(
      await readApiError(res, "Failed to load admin warranty claims."),
    );
  }
  return (await res.json()) as WarrantyClaimListResponse;
}

export async function decideAdminWarrantyClaim(
  claimId: string,
  payload: {
    status:
      | "info_requested"
      | "approved_replace"
      | "approved_repair"
      | "rejected"
      | "completed";
    admin_note?: string;
    rejection_reason?: string;
  },
): Promise<WarrantyClaimItem> {
  const res = await fetch(
    `/api/proxy/admin/warranty-claims/${encodeURIComponent(claimId)}/decision`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new MartApiError(
      await readApiError(res, "Failed to update warranty claim decision."),
    );
  }
  return (await res.json()) as WarrantyClaimItem;
}

export async function getAdminWarrantyClaimRateReport(): Promise<
  ProductClaimRateRow[]
> {
  const res = await fetch("/api/proxy/admin/warranty-claims/report", {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new MartApiError(
      await readApiError(res, "Failed to load warranty claim report."),
    );
  }
  return (await res.json()) as ProductClaimRateRow[];
}
