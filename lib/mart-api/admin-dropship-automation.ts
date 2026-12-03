/**
 * Typed Admin Dropshipping Automation API client (Phase 6A).
 * All requests go through the same-origin admin BFF proxy (/api/proxy/api/v1/admin/dropshipping/*).
 */

import { authorizedFetch, MartApiError } from "@/lib/mart-api/products";

const BASE = "/api/v1/admin/dropshipping";

async function adminJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await authorizedFetch(`${BASE}${path}`, init);
  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    parsed = {};
  }
  if (!res.ok) {
    const errObj = parsed.error as { message?: string } | undefined;
    const detail = typeof parsed.detail === "string" ? parsed.detail : undefined;
    throw new MartApiError(errObj?.message || detail || `Request failed (${res.status}).`);
  }
  return parsed as T;
}

export type BulkPricingRuleInput = {
  product_ids?: string[];
  category_id?: string | null;
  wholesale_mode: "cost_plus_percent" | "retail_minus_percent";
  wholesale_percent: number;
  min_sell_percent_of_retail?: number | null;
  round_to: 1 | 5 | 10 | 50 | 100;
  enable_dropshipping?: boolean | null;
};

export type BulkPricingPreviewRow = {
  product_id: string;
  title: string;
  retail_price: number;
  cost_price: number | null;
  old_allow_dropshipping: boolean;
  new_allow_dropshipping: boolean;
  old_dropship_price: number | null;
  new_dropship_price: number | null;
  old_min_sell_price: number | null;
  new_min_sell_price: number | null;
  missing_cost_warning: boolean;
  skipped_reason: string | null;
};

export type BulkPricingPreviewResponse = {
  total_matched: number;
  affected_count: number;
  missing_cost_count: number;
  rows: BulkPricingPreviewRow[];
};

export type CatalogBatchApplyResponse = {
  batch_id: string | null;
  updated_count: number;
  skipped_count: number;
  missing_cost_count: number;
};

export type CatalogBatchRead = {
  id: string;
  action_type: string;
  summary: string;
  affected_count: number;
  undone_at: string | null;
  created_at: string;
};

export type PayoutBulkMarkPaidItem = {
  payout_id: string;
  payment_reference: string;
  admin_note?: string;
};

export type PayoutBulkMarkPaidResponse = {
  paid_count: number;
  failed: { payout_id: string; reason: string }[];
};

export type PayoutBatchImportPreviewRow = {
  row_number: number;
  payout_id: string;
  shop_name: string;
  amount: number | null;
  payment_reference: string;
  admin_note: string;
  valid: boolean;
  error: string | null;
};

export type PayoutBatchImportPreviewResponse = {
  total_rows: number;
  valid_count: number;
  invalid_count: number;
  rows: PayoutBatchImportPreviewRow[];
};

export type AutoSuspendEvaluateResponse = {
  enabled: boolean;
  dry_run: boolean;
  evaluated_count: number;
  suspended_partner_ids: string[];
};

export async function previewBulkDropshipPricingRule(
  payload: BulkPricingRuleInput,
): Promise<BulkPricingPreviewResponse> {
  return adminJson("/catalog/pricing-rules/preview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function applyBulkDropshipPricingRule(
  payload: BulkPricingRuleInput,
): Promise<CatalogBatchApplyResponse> {
  return adminJson("/catalog/pricing-rules/apply", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function bulkToggleDropshipping(payload: {
  product_ids?: string[];
  category_id?: string | null;
  allow_dropshipping: boolean;
}): Promise<CatalogBatchApplyResponse> {
  return adminJson("/catalog/bulk-toggle", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function listCatalogChangeBatches(): Promise<CatalogBatchRead[]> {
  const data = await adminJson<{ items: CatalogBatchRead[] }>("/catalog/batches");
  return data.items ?? [];
}

export async function undoCatalogChangeBatch(batchId: string): Promise<CatalogBatchApplyResponse> {
  return adminJson(`/catalog/batches/${encodeURIComponent(batchId)}/undo`, {
    method: "POST",
  });
}

export async function downloadPayoutBatchXlsx(status = "pending"): Promise<Blob> {
  const res = await authorizedFetch(
    `${BASE}/payouts/export.xlsx?status=${encodeURIComponent(status)}`,
  );
  if (!res.ok) {
    throw new MartApiError(`Failed to export payouts (${res.status}).`);
  }
  return res.blob();
}

export async function previewPayoutBatchXlsx(file: File): Promise<PayoutBatchImportPreviewResponse> {
  const fd = new FormData();
  fd.append("file", file);
  return adminJson("/payouts/bulk-paid/preview-xlsx", {
    method: "POST",
    body: fd,
  });
}

export async function bulkMarkPayoutsPaid(
  items: PayoutBulkMarkPaidItem[],
): Promise<PayoutBulkMarkPaidResponse> {
  return adminJson("/payouts/bulk-paid", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }),
  });
}

export async function evaluateAutoSuspendRisk(dryRun = true): Promise<AutoSuspendEvaluateResponse> {
  return adminJson(`/risk/evaluate-auto-suspend?dry_run=${dryRun ? "true" : "false"}`, {
    method: "POST",
  });
}

/** Bilingual (EN + BN) helper text for every dropshipping setting field. */
export const DROPSHIPPING_SETTING_HELPERS: Record<string, { en: string; bn: string }> = {
  enabled: {
    en: "Master switch for the dropshipping program. Disabling blocks new partner orders and withdrawals.",
    bn: "ড্রপশিপিং প্রোগ্রামের মূল সুইচ। বন্ধ করলে নতুন পার্টনার অর্ডার ও উইথড্র বন্ধ থাকবে।",
  },
  registrationFee: {
    en: "One-time registration fee in Taka (৳0 = free signup).",
    bn: "এককালীন রেজিস্ট্রেশন ফি টাকাতে (৳0 = ফ্রি সাইনআপ)।",
  },
  newSellerMaxActiveOrders: {
    en: "Maximum simultaneous in-flight orders allowed for New tier partners before reaching Trusted.",
    bn: "নতুন পার্টনারদের একসাথে সর্বোচ্চ চলমান অর্ডারের সীমা (Trusted হওয়ার আগ পর্যন্ত)।",
  },
  trustedDeliveryThreshold: {
    en: "Delivered orders required to auto-promote a partner from New to Trusted tier.",
    bn: "New থেকে Trusted টিয়ারে উন্নীত হতে প্রয়োজনীয় সফল ডেলিভার্ড অর্ডার সংখ্যা।",
  },
  negativeWalletLimit: {
    en: "Negative balance floor (e.g. -200). Partners below this limit cannot send new orders until topped up.",
    bn: "সর্বনিম্ন নেগেটিভ ওয়ালেট সীমা (যেমন -200)। এর নিচে নামলে টপ-আপ না করা পর্যন্ত নতুন অর্ডার বন্ধ থাকবে।",
  },
  payoutUnlockDays: {
    en: "Days after delivery (T+N) before pending profit unlocks into Available Balance.",
    bn: "ডেলিভারির কত দিন পর (T+N) পেন্ডিং প্রফিট উত্তোলনযোগ্য ব্যালেন্সে আনলক হবে।",
  },
  requireCodReconciled: {
    en: "When enabled, profit only unlocks after Steadfast COD settlement is reconciled.",
    bn: "চালু থাকলে Steadfast থেকে COD টাকা মিলানোর পরই প্রফিট আনলক হবে।",
  },
  minWithdrawalAmount: {
    en: "Minimum Available Balance in Taka required to submit a payout request.",
    bn: "পেআউট অনুরোধ করতে ওয়ালেটে ন্যূনতম যত টাকা থাকতে হবে।",
  },
  rtoChargeMode: {
    en: "Deduct either the order's actual shipping fee or a fixed fee when a parcel is returned (RTO).",
    bn: "পার্সেল রিটার্ন (RTO) হলে অর্ডারের আসল ডেলিভারি চার্জ নাকি ফিক্সড ফি কাটা হবে।",
  },
  rtoFixedFee: {
    en: "Fixed RTO deduction in Taka (used when RTO Charge Mode is set to Fixed).",
    bn: "ফিক্সড RTO চার্জ টাকাতে (RTO Charge Mode 'Fixed' থাকলে প্রযোজ্য)।",
  },
  platformFeePercent: {
    en: "Optional percentage platform fee deducted from partner profit (0% = no commission).",
    bn: "পার্টনার প্রফিট থেকে ঐচ্ছিক প্ল্যাটফর্ম ফি শতকরা হার (0% = কোনো কমিশন নেই)।",
  },
  packagingFeeFlat: {
    en: "Optional flat packaging fee in Taka per dropship order (৳0 = free).",
    bn: "প্রতি ড্রপশিপ অর্ডারে ঐচ্ছিক প্যাকিং ফি টাকাতে (৳0 = ফ্রি)।",
  },
  autoForwardEligibleMinDelivered: {
    en: "Minimum delivered orders before a partner is flagged as Auto-Transfer Eligible (advisory only).",
    bn: "পার্টনারকে অটো-ট্রান্সফার উপযোগী দেখাতে ন্যূনতম ডেলিভার্ড অর্ডার (শুধু নির্দেশক)।",
  },
  autoForwardEligibleMaxRtoPercent: {
    en: "Maximum RTO % allowed for the Auto-Transfer Eligible indicator.",
    bn: "অটো-ট্রান্সফার উপযোগী নির্দেশকের জন্য সর্বোচ্চ অনুমোদিত RTO %।",
  },
  autoSuspendEnabled: {
    en: "Default OFF. When ON, running the risk check suspends approved partners exceeding the RTO limit.",
    bn: "ডিফল্ট বন্ধ। চালু করলে নির্ধারিত RTO সীমা অতিক্রমকারী পার্টনার স্বয়ংক্রিয়ভাবে সাসপেন্ড হবে।",
  },
  autoSuspendMinOrders: {
    en: "Minimum completed orders (delivered + returned) before auto-suspend evaluates a partner.",
    bn: "অটো-সাসপেন্ড প্রযোজ্য হওয়ার আগে ন্যূনতম সম্পন্ন অর্ডার সংখ্যা।",
  },
  autoSuspendMaxRtoPercent: {
    en: "RTO % threshold at or above which an approved partner is auto-suspended when enabled.",
    bn: "এই RTO % বা তার বেশি হলে (চালু থাকলে) পার্টনার অটো-সাসপেন্ড হবে।",
  },
  newPartnerCallConfirmOrders: {
    en: "Shows a 'Call to Confirm' badge on the Order Desk for the first N orders of new partners.",
    bn: "নতুন পার্টনারদের প্রথম Nটি অর্ডারে অর্ডার ডেস্কে 'Call to Confirm' ব্যাজ দেখাবে।",
  },
};
