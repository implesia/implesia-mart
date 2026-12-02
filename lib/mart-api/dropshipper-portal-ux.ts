/**
 * Typed BFF API client for Phase 4B Dropshipper Portal UX
 * (`/api/dropshipper/onboarding*`, `/catalog/bulk-add`, `/orders/bulk-confirm`,
 * `/billing/history`, `/wallet/payout-account-change`).
 */

import { MartApiError } from "@/lib/mart-api/products";

const BFF_BASE = "/api/dropshipper";

async function bffJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BFF_BASE}/${path}`, {
    ...init,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    parsed = {};
  }
  if (!res.ok) {
    const errObj = parsed.error as { message?: string; code?: string } | undefined;
    const detail = typeof parsed.detail === "string" ? parsed.detail : undefined;
    throw new MartApiError(errObj?.message || detail || "Request failed.", {
      code: errObj?.code,
    });
  }
  return parsed as T;
}

export type OnboardingStep = {
  key:
    | "add_email"
    | "verified_payout"
    | "first_product"
    | "set_prices"
    | "go_live"
    | "share_store_link"
    | "first_order"
    | string;
  completed: boolean;
  href: string;
};

export type OnboardingChecklist = {
  steps: OnboardingStep[];
  completed_count: number;
  total_count: number;
  percent: number;
  dismissed: boolean;
  help_video_url: string | null;
  store_slug: string | null;
};

export type PartnerBillingHistoryItem = {
  id: string;
  source: "manual_payment" | "wallet_payment";
  plan_name: string;
  billing_cycle: string;
  amount: number;
  payment_method: string;
  transaction_id: string;
  status: string;
  created_at: string;
  processed_at: string | null;
  note: string;
};

export type PayoutAccountChangeRequest = {
  id: string;
  payout_method: "bkash" | "nagad" | "rocket" | "bank" | string;
  payout_account_number: string;
  payout_account_name: string;
  bank_name: string | null;
  bank_branch: string | null;
  reason: string;
  status: "pending" | "approved" | "rejected" | string;
  admin_note: string;
  created_at: string;
  processed_at: string | null;
};

export async function getOnboardingChecklist(): Promise<OnboardingChecklist> {
  return bffJson<OnboardingChecklist>("onboarding");
}

export async function dismissOnboardingChecklist(): Promise<OnboardingChecklist> {
  return bffJson<OnboardingChecklist>("onboarding/dismiss", { method: "POST" });
}

export async function markOnboardingStoreShared(): Promise<OnboardingChecklist> {
  return bffJson<OnboardingChecklist>("onboarding/mark-shared", { method: "POST" });
}

export async function bulkAddCatalogProducts(
  productIds: string[],
): Promise<{ added: number; skipped: number }> {
  return bffJson<{ added: number; skipped: number }>("catalog/bulk-add", {
    method: "POST",
    body: JSON.stringify({ product_ids: productIds }),
  });
}

export async function bulkConfirmDropshipOrders(orderNumbers: string[]): Promise<{
  confirmed: string[];
  failed: Array<{ order_number: string; reason: string }>;
}> {
  return bffJson("orders/bulk-confirm", {
    method: "POST",
    body: JSON.stringify({ order_numbers: orderNumbers }),
  });
}

export async function getPartnerBillingHistory(): Promise<{
  items: PartnerBillingHistoryItem[];
  total: number;
}> {
  return bffJson("billing/history");
}

export async function listPayoutAccountChangeRequests(): Promise<{
  items: PayoutAccountChangeRequest[];
  total: number;
}> {
  return bffJson("wallet/payout-account-change");
}

export async function createPayoutAccountChangeRequest(payload: {
  payout_method: "bkash" | "nagad" | "rocket" | "bank";
  payout_account_number: string;
  payout_account_name: string;
  bank_name?: string;
  bank_branch?: string;
  reason: string;
}): Promise<PayoutAccountChangeRequest> {
  return bffJson("wallet/payout-account-change", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/** Share-kit helper: generates a clean Bangla Facebook caption with price & store link. */
export function buildBanglaFacebookCaption(args: {
  title: string;
  price: number;
  storeUrl: string;
  shopName?: string;
}): string {
  const shop = args.shopName ? `${args.shopName} — ` : "";
  return [
    `🔥 ${shop}${args.title}`,
    `💰 মূল্য: মাত্র ৳${Number(args.price || 0).toLocaleString("en-US")}`,
    `🚚 সারাদেশে ক্যাশ অন ডেলিভারি (পণ্য হাতে পেয়ে টাকা দিন)`,
    `🛒 অর্ডার করুন এখনই: ${args.storeUrl}`,
  ].join("\n");
}

/** Share-kit helper: generates a concise WhatsApp share message. */
export function buildWhatsAppShareText(args: {
  title: string;
  price: number;
  storeUrl: string;
}): string {
  return `${args.title} — মাত্র ৳${Number(args.price || 0).toLocaleString("en-US")} (ক্যাশ অন ডেলিভারি)। অর্ডার লিংক: ${args.storeUrl}`;
}
