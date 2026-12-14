/**
 * Typed Admin Dropshipping Management API client (/api/v1/admin/dropshipping/*).
 * Calls go through the same-origin `/api/proxy` via `authorizedFetch`.
 */

import {
  parseNidCheckDetails,
  parseNidCheckStatus,
  type NidCheckDetailsView,
  type NidCheckStatus,
} from "@/lib/dropshipper/nid-check";
import { authorizedFetch, MartApiError, mediaUrl } from "@/lib/mart-api/products";

export type DropshipperStatus = "pending" | "approved" | "rejected" | "suspended";
export type DropshipperTier = "new" | "trusted" | "pro";
export type PayoutMethod = "bkash" | "nagad" | "rocket" | "bank";
export type RtoChargeMode = "order_shipping" | "fixed";
export type PayoutRequestStatus = "pending" | "paid" | "rejected";
export type TopupRequestStatus = "pending" | "approved" | "rejected";

export type SubscriptionExpiryPolicy = "downgrade_to_free" | "hold_new_orders";

export type DropshippingSettings = {
  enabled: boolean;
  registrationFee: number;
  newSellerMaxActiveOrders: number;
  trustedDeliveryThreshold: number;
  negativeWalletLimit: number;
  payoutUnlockDays: number;
  requireCodReconciled: boolean;
  minWithdrawalAmount: number;
  rtoChargeMode: RtoChargeMode;
  rtoFixedFee: number;
  platformFeePercent: number;
  packagingFeeFlat: number;
  subscriptionGraceDays: number;
  subscriptionExpiryPolicy: SubscriptionExpiryPolicy;
  expiryReminderDays: string;
  pendingPartnerRemindHours: number;
  pendingPartnerAutocancelHours: number;
  launchFreeMode: boolean;
  launchNoticeDays: number;
  launchFreeEndsAt: string | null;
  autoForwardEligibleMinDelivered: number;
  autoForwardEligibleMaxRtoPercent: number;
  autoSuspendEnabled: boolean;
  autoSuspendMinOrders: number;
  autoSuspendMaxRtoPercent: number;
  newPartnerCallConfirmOrders: number;
  riskMinFinishedParcels: number;
  riskHighSuccessBelowPct: number;
  riskMediumSuccessBelowPct: number;
  riskOwnDbRtoHighCount: number;
  riskOwnDbRtoMediumCount: number;
  riskVelocity24hLimit: number;
  riskRequireAdvanceOnHigh: boolean;
  riskCacheRetentionHours: number;
  payoutWeekdays: string;
  payoutCutoffHourDhaka: number;
  payoutHolidays: string;
  payoutAccountChangeCooldownHours: number;
  updatedAt: string;
};

export type DropshippingSettingsPatch = Partial<
  Omit<DropshippingSettings, "updatedAt" | "launchFreeEndsAt">
>;

export type AdminDropshippingOverview = {
  enabled: boolean;
  totalPartners: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  suspendedCount: number;
  catalogProductsCount: number;
  totalPendingBalance: number;
  totalAvailableBalance: number;
  totalLockedBalance: number;
};

export type AdminDropshipperPartner = {
  id: string;
  userId: string;
  status: DropshipperStatus;
  tier: DropshipperTier;
  shopSlug: string;
  shopName: string;
  shopPhone: string;
  shopLogoUrl: string | null;
  shopAddress: string;
  businessUrl: string;
  nidNumber: string;
  hasNidFront: boolean;
  hasNidBack: boolean;
  hasLegacyUnmigratedNid: boolean;
  /** Null on rows saved before the soft check existed. */
  nidCheckStatus: NidCheckStatus | null;
  nidCheckDetails: NidCheckDetailsView | null;
  payoutMethod: PayoutMethod;
  payoutAccountNumber: string;
  payoutAccountName: string;
  bankName: string | null;
  bankBranch: string | null;
  pendingBalance: number;
  availableBalance: number;
  lockedWithdrawalBalance: number;
  totalEarned: number;
  totalWithdrawn: number;
  deliveredCount: number;
  returnedCount: number;
  rtoRate: number;
  rejectionReason: string | null;
  approvedAt: string | null;
  autoForwardOrders: boolean;
  autoForwardLocked: boolean;
  autoForwardLockReason: string | null;
  autoForwardLockedAt: string | null;
  createdAt: string;
  updatedAt: string;
  userFullName: string;
  userEmail: string | null;
  userPhone: string | null;
  userRole: string;
  storeSlug: string | null;
  storePublished: boolean;
  storePublishedAt: string | null;
  cancelledCount: number;
  cancelRate: number;
  autoForwardEligible: boolean;
};

export type AdminDropshipperListResponse = {
  items: AdminDropshipperPartner[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};

export type AdminDropshipperPayout = {
  id: string;
  dropshipperId: string;
  amount: number;
  status: PayoutRequestStatus;
  payoutMethod: PayoutMethod;
  payoutAccountNumber: string;
  payoutAccountName: string;
  bankName: string | null;
  bankBranch: string | null;
  transactionId: string | null;
  adminNote: string;
  processedAt: string | null;
  scheduledPayoutDate: string | null;
  cancelledByPartner: boolean;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
  shopName: string;
  shopPhone: string;
  userFullName: string;
};

export type AdminPayoutRunDaySummary = {
  scheduledDate: string;
  pendingCount: number;
  pendingTotal: number;
};

export type AdminPayoutRunOverview = {
  totalPendingLiability: number;
  totalAvailableLiability: number;
  totalLockedLiability: number;
  totalLiability: number;
  nextPayoutDate: string;
  nextPayoutCutoffAt: string;
  nextRunCount: number;
  nextRunTotal: number;
  overdueCount: number;
  overdueTotal: number;
  upcomingRuns: AdminPayoutRunDaySummary[];
};

export type WalletReconciliationReport = {
  checkedPartners: number;
  mismatchesCount: number;
};

export type AdminDropshipperPayoutListResponse = {
  items: AdminDropshipperPayout[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};

export type AdminDropshipperTopup = {
  id: string;
  dropshipperId: string;
  amount: number;
  paymentMethod: string;
  senderNumber: string;
  transactionId: string;
  status: TopupRequestStatus;
  adminNote: string;
  processedAt: string | null;
  createdAt: string;
  updatedAt: string;
  shopName: string;
  shopPhone: string;
  userFullName: string;
  hasDuplicateTrxId: boolean;
};

export type AdminDropshipperTopupListResponse = {
  items: AdminDropshipperTopup[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as {
      detail?: string;
      message?: string;
      error?: { message?: string };
    };
    return body.error?.message || body.detail || body.message || fallback;
  } catch {
    return fallback;
  }
}

async function requestJson<T>(path: string, init?: RequestInit, fallback = "Request failed"): Promise<T> {
  const response = await authorizedFetch(path, init);
  if (response.status === 401) {
    throw new MartApiError("Please sign in again to manage dropshipping.");
  }
  if (!response.ok) {
    throw new MartApiError(await readErrorMessage(response, fallback), {
      kind: response.status >= 500 ? "server" : "request",
    });
  }
  return (await response.json()) as T;
}

function mapSettings(raw: Record<string, unknown>): DropshippingSettings {
  return {
    enabled: Boolean(raw.enabled),
    registrationFee: Number(raw.registration_fee ?? 0),
    newSellerMaxActiveOrders: Number(raw.new_seller_max_active_orders ?? 3),
    trustedDeliveryThreshold: Number(raw.trusted_delivery_threshold ?? 5),
    negativeWalletLimit: Number(raw.negative_wallet_limit ?? -200),
    payoutUnlockDays: Number(raw.payout_unlock_days ?? 3),
    requireCodReconciled: Boolean(raw.require_cod_reconciled),
    minWithdrawalAmount: Number(raw.min_withdrawal_amount ?? 500),
    rtoChargeMode: raw.rto_charge_mode === "fixed" ? "fixed" : "order_shipping",
    rtoFixedFee: Number(raw.rto_fixed_fee ?? 130),
    platformFeePercent: Number(raw.platform_fee_percent ?? 0),
    packagingFeeFlat: Number(raw.packaging_fee_flat ?? 0),
    subscriptionGraceDays: Number(raw.subscription_grace_days ?? 3),
    subscriptionExpiryPolicy:
      raw.subscription_expiry_policy === "hold_new_orders"
        ? "hold_new_orders"
        : "downgrade_to_free",
    expiryReminderDays: String(raw.expiry_reminder_days ?? "7,3,1"),
    pendingPartnerRemindHours: Number(raw.pending_partner_remind_hours ?? 24),
    pendingPartnerAutocancelHours: Number(raw.pending_partner_autocancel_hours ?? 48),
    launchFreeMode: Boolean(raw.launch_free_mode ?? false),
    launchNoticeDays: Number(raw.launch_notice_days ?? 14),
    launchFreeEndsAt:
      typeof raw.launch_free_ends_at === "string" ? raw.launch_free_ends_at : null,
    autoForwardEligibleMinDelivered: Number(raw.auto_forward_eligible_min_delivered ?? 5),
    autoForwardEligibleMaxRtoPercent: Number(raw.auto_forward_eligible_max_rto_percent ?? 20),
    autoSuspendEnabled: Boolean(raw.auto_suspend_enabled),
    autoSuspendMinOrders: Number(raw.auto_suspend_min_orders ?? 10),
    autoSuspendMaxRtoPercent: Number(raw.auto_suspend_max_rto_percent ?? 45),
    newPartnerCallConfirmOrders: Number(raw.new_partner_call_confirm_orders ?? 3),
    riskMinFinishedParcels: Number(raw.risk_min_finished_parcels ?? 3),
    riskHighSuccessBelowPct: Number(raw.risk_high_success_below_pct ?? 50),
    riskMediumSuccessBelowPct: Number(raw.risk_medium_success_below_pct ?? 80),
    riskOwnDbRtoHighCount: Number(raw.risk_own_db_rto_high_count ?? 2),
    riskOwnDbRtoMediumCount: Number(raw.risk_own_db_rto_medium_count ?? 1),
    riskVelocity24hLimit: Number(raw.risk_velocity_24h_limit ?? 3),
    riskRequireAdvanceOnHigh: Boolean(raw.risk_require_advance_on_high ?? false),
    riskCacheRetentionHours: Number(raw.risk_cache_retention_hours ?? 72),
    payoutWeekdays: String(raw.payout_weekdays ?? "mon,thu"),
    payoutCutoffHourDhaka: Number(raw.payout_cutoff_hour_dhaka ?? 14),
    payoutHolidays: String(raw.payout_holidays ?? ""),
    payoutAccountChangeCooldownHours: Number(raw.payout_account_change_cooldown_hours ?? 48),
    updatedAt: String(raw.updated_at ?? ""),
  };
}

export function mapAdminDropshipperPartner(raw: Record<string, unknown>): AdminDropshipperPartner {
  const logo = typeof raw.shop_logo_url === "string" && raw.shop_logo_url ? mediaUrl(raw.shop_logo_url) : null;
  return {
    id: String(raw.id ?? ""),
    userId: String(raw.user_id ?? ""),
    status: (raw.status as DropshipperStatus) ?? "pending",
    tier: (raw.tier as DropshipperTier) ?? "new",
    shopSlug: String(raw.shop_slug ?? ""),
    shopName: String(raw.shop_name ?? ""),
    shopPhone: String(raw.shop_phone ?? ""),
    shopLogoUrl: logo,
    shopAddress: String(raw.shop_address ?? ""),
    businessUrl: String(raw.business_url ?? ""),
    nidNumber: String(raw.nid_number ?? ""),
    hasNidFront: Boolean(raw.has_nid_front),
    hasNidBack: Boolean(raw.has_nid_back),
    hasLegacyUnmigratedNid: Boolean(raw.has_legacy_unmigrated_nid),
    nidCheckStatus: parseNidCheckStatus(raw.nid_check_status),
    nidCheckDetails: parseNidCheckDetails(raw.nid_check_details),
    payoutMethod: (raw.payout_method as PayoutMethod) ?? "bkash",
    payoutAccountNumber: String(raw.payout_account_number ?? ""),
    payoutAccountName: String(raw.payout_account_name ?? ""),
    bankName: typeof raw.bank_name === "string" ? raw.bank_name : null,
    bankBranch: typeof raw.bank_branch === "string" ? raw.bank_branch : null,
    pendingBalance: Number(raw.pending_balance ?? 0),
    availableBalance: Number(raw.available_balance ?? 0),
    lockedWithdrawalBalance: Number(raw.locked_withdrawal_balance ?? 0),
    totalEarned: Number(raw.total_earned ?? 0),
    totalWithdrawn: Number(raw.total_withdrawn ?? 0),
    deliveredCount: Number(raw.delivered_count ?? 0),
    returnedCount: Number(raw.returned_count ?? 0),
    rtoRate: Number(raw.rto_rate ?? 0),
    rejectionReason: typeof raw.rejection_reason === "string" ? raw.rejection_reason : null,
    approvedAt: typeof raw.approved_at === "string" ? raw.approved_at : null,
    autoForwardOrders: Boolean(raw.auto_forward_orders ?? false),
    autoForwardLocked: Boolean(raw.auto_forward_locked ?? false),
    autoForwardLockReason:
      typeof raw.auto_forward_lock_reason === "string" ? raw.auto_forward_lock_reason : null,
    autoForwardLockedAt:
      typeof raw.auto_forward_locked_at === "string" ? raw.auto_forward_locked_at : null,
    createdAt: String(raw.created_at ?? ""),
    updatedAt: String(raw.updated_at ?? ""),
    userFullName: String(raw.user_full_name ?? ""),
    userEmail: typeof raw.user_email === "string" ? raw.user_email : null,
    userPhone: typeof raw.user_phone === "string" ? raw.user_phone : null,
    userRole: String(raw.user_role ?? ""),
    storeSlug: typeof raw.store_slug === "string" && raw.store_slug ? raw.store_slug : null,
    storePublished: Boolean(raw.store_published),
    storePublishedAt:
      typeof raw.store_published_at === "string" && raw.store_published_at
        ? raw.store_published_at
        : null,
    cancelledCount: Number(raw.cancelled_count ?? 0),
    cancelRate: Number(raw.cancel_rate ?? 0),
    autoForwardEligible: Boolean(raw.auto_forward_eligible),
  };
}

function mapPayout(raw: Record<string, unknown>): AdminDropshipperPayout {
  return {
    id: String(raw.id ?? ""),
    dropshipperId: String(raw.dropshipper_id ?? ""),
    amount: Number(raw.amount ?? 0),
    status: (raw.status as PayoutRequestStatus) ?? "pending",
    payoutMethod: (raw.payout_method as PayoutMethod) ?? "bkash",
    payoutAccountNumber: String(raw.payout_account_number ?? ""),
    payoutAccountName: String(raw.payout_account_name ?? ""),
    bankName: typeof raw.bank_name === "string" ? raw.bank_name : null,
    bankBranch: typeof raw.bank_branch === "string" ? raw.bank_branch : null,
    transactionId: typeof raw.transaction_id === "string" ? raw.transaction_id : null,
    adminNote: String(raw.admin_note ?? ""),
    processedAt: typeof raw.processed_at === "string" ? raw.processed_at : null,
    scheduledPayoutDate:
      typeof raw.scheduled_payout_date === "string" ? raw.scheduled_payout_date : null,
    cancelledByPartner: Boolean(raw.cancelled_by_partner),
    cancelReason: typeof raw.cancel_reason === "string" ? raw.cancel_reason : null,
    createdAt: String(raw.created_at ?? ""),
    updatedAt: String(raw.updated_at ?? ""),
    shopName: String(raw.shop_name ?? ""),
    shopPhone: String(raw.shop_phone ?? ""),
    userFullName: String(raw.user_full_name ?? ""),
  };
}

function mapTopup(raw: Record<string, unknown>): AdminDropshipperTopup {
  return {
    id: String(raw.id ?? ""),
    dropshipperId: String(raw.dropshipper_id ?? ""),
    amount: Number(raw.amount ?? 0),
    paymentMethod: String(raw.payment_method ?? ""),
    senderNumber: String(raw.sender_number ?? ""),
    transactionId: String(raw.transaction_id ?? ""),
    status: (raw.status as TopupRequestStatus) ?? "pending",
    adminNote: String(raw.admin_note ?? ""),
    processedAt: typeof raw.processed_at === "string" ? raw.processed_at : null,
    createdAt: String(raw.created_at ?? ""),
    updatedAt: String(raw.updated_at ?? ""),
    shopName: String(raw.shop_name ?? ""),
    shopPhone: String(raw.shop_phone ?? ""),
    userFullName: String(raw.user_full_name ?? ""),
    hasDuplicateTrxId: Boolean(raw.has_duplicate_trx_id ?? false),
  };
}

export async function getAdminDropshippingOverview(): Promise<AdminDropshippingOverview> {
  const raw = await requestJson<Record<string, unknown>>(
    "/api/v1/admin/dropshipping/overview",
    undefined,
    "Failed to load dropshipping overview.",
  );
  return {
    enabled: Boolean(raw.enabled),
    totalPartners: Number(raw.total_partners ?? 0),
    pendingCount: Number(raw.pending_count ?? 0),
    approvedCount: Number(raw.approved_count ?? 0),
    rejectedCount: Number(raw.rejected_count ?? 0),
    suspendedCount: Number(raw.suspended_count ?? 0),
    catalogProductsCount: Number(raw.catalog_products_count ?? 0),
    totalPendingBalance: Number(raw.total_pending_balance ?? 0),
    totalAvailableBalance: Number(raw.total_available_balance ?? 0),
    totalLockedBalance: Number(raw.total_locked_balance ?? 0),
  };
}

export async function getAdminDropshippingSettings(): Promise<DropshippingSettings> {
  const raw = await requestJson<Record<string, unknown>>(
    "/api/v1/admin/dropshipping/settings",
    undefined,
    "Failed to load dropshipping settings.",
  );
  return mapSettings(raw);
}

export async function updateAdminDropshippingSettings(
  patch: DropshippingSettingsPatch,
): Promise<DropshippingSettings> {
  const payload: Record<string, unknown> = {};
  if (patch.enabled !== undefined) payload.enabled = patch.enabled;
  if (patch.registrationFee !== undefined) payload.registration_fee = patch.registrationFee;
  if (patch.newSellerMaxActiveOrders !== undefined)
    payload.new_seller_max_active_orders = patch.newSellerMaxActiveOrders;
  if (patch.trustedDeliveryThreshold !== undefined)
    payload.trusted_delivery_threshold = patch.trustedDeliveryThreshold;
  if (patch.negativeWalletLimit !== undefined) payload.negative_wallet_limit = patch.negativeWalletLimit;
  if (patch.payoutUnlockDays !== undefined) payload.payout_unlock_days = patch.payoutUnlockDays;
  if (patch.requireCodReconciled !== undefined) payload.require_cod_reconciled = patch.requireCodReconciled;
  if (patch.minWithdrawalAmount !== undefined) payload.min_withdrawal_amount = patch.minWithdrawalAmount;
  if (patch.rtoChargeMode !== undefined) payload.rto_charge_mode = patch.rtoChargeMode;
  if (patch.rtoFixedFee !== undefined) payload.rto_fixed_fee = patch.rtoFixedFee;
  if (patch.platformFeePercent !== undefined) payload.platform_fee_percent = patch.platformFeePercent;
  if (patch.packagingFeeFlat !== undefined) payload.packaging_fee_flat = patch.packagingFeeFlat;
  if (patch.subscriptionGraceDays !== undefined)
    payload.subscription_grace_days = patch.subscriptionGraceDays;
  if (patch.subscriptionExpiryPolicy !== undefined)
    payload.subscription_expiry_policy = patch.subscriptionExpiryPolicy;
  if (patch.expiryReminderDays !== undefined)
    payload.expiry_reminder_days = patch.expiryReminderDays;
  if (patch.pendingPartnerRemindHours !== undefined)
    payload.pending_partner_remind_hours = patch.pendingPartnerRemindHours;
  if (patch.pendingPartnerAutocancelHours !== undefined)
    payload.pending_partner_autocancel_hours = patch.pendingPartnerAutocancelHours;
  if (patch.launchFreeMode !== undefined) payload.launch_free_mode = patch.launchFreeMode;
  if (patch.launchNoticeDays !== undefined) payload.launch_notice_days = patch.launchNoticeDays;
  if (patch.autoForwardEligibleMinDelivered !== undefined) {
    payload.auto_forward_eligible_min_delivered = patch.autoForwardEligibleMinDelivered;
  }
  if (patch.autoForwardEligibleMaxRtoPercent !== undefined) {
    payload.auto_forward_eligible_max_rto_percent = patch.autoForwardEligibleMaxRtoPercent;
  }
  if (patch.autoSuspendEnabled !== undefined) {
    payload.auto_suspend_enabled = patch.autoSuspendEnabled;
  }
  if (patch.autoSuspendMinOrders !== undefined) {
    payload.auto_suspend_min_orders = patch.autoSuspendMinOrders;
  }
  if (patch.autoSuspendMaxRtoPercent !== undefined) {
    payload.auto_suspend_max_rto_percent = patch.autoSuspendMaxRtoPercent;
  }
  if (patch.newPartnerCallConfirmOrders !== undefined) {
    payload.new_partner_call_confirm_orders = patch.newPartnerCallConfirmOrders;
  }
  if (patch.riskMinFinishedParcels !== undefined) {
    payload.risk_min_finished_parcels = patch.riskMinFinishedParcels;
  }
  if (patch.riskHighSuccessBelowPct !== undefined) {
    payload.risk_high_success_below_pct = patch.riskHighSuccessBelowPct;
  }
  if (patch.riskMediumSuccessBelowPct !== undefined) {
    payload.risk_medium_success_below_pct = patch.riskMediumSuccessBelowPct;
  }
  if (patch.riskOwnDbRtoHighCount !== undefined) {
    payload.risk_own_db_rto_high_count = patch.riskOwnDbRtoHighCount;
  }
  if (patch.riskOwnDbRtoMediumCount !== undefined) {
    payload.risk_own_db_rto_medium_count = patch.riskOwnDbRtoMediumCount;
  }
  if (patch.riskVelocity24hLimit !== undefined) {
    payload.risk_velocity_24h_limit = patch.riskVelocity24hLimit;
  }
  if (patch.riskRequireAdvanceOnHigh !== undefined) {
    payload.risk_require_advance_on_high = patch.riskRequireAdvanceOnHigh;
  }
  if (patch.riskCacheRetentionHours !== undefined) {
    payload.risk_cache_retention_hours = patch.riskCacheRetentionHours;
  }
  if (patch.payoutWeekdays !== undefined) {
    payload.payout_weekdays = patch.payoutWeekdays;
  }
  if (patch.payoutCutoffHourDhaka !== undefined) {
    payload.payout_cutoff_hour_dhaka = patch.payoutCutoffHourDhaka;
  }
  if (patch.payoutHolidays !== undefined) {
    payload.payout_holidays = patch.payoutHolidays;
  }
  if (patch.payoutAccountChangeCooldownHours !== undefined) {
    payload.payout_account_change_cooldown_hours = patch.payoutAccountChangeCooldownHours;
  }

  const raw = await requestJson<Record<string, unknown>>(
    "/api/v1/admin/dropshipping/settings",
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "Failed to update dropshipping settings.",
  );
  return mapSettings(raw);
}

export async function listAdminDropshippingPartners(params: {
  status?: DropshipperStatus | null;
  tier?: DropshipperTier | null;
  q?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<AdminDropshipperListResponse> {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.tier) qs.set("tier", params.tier);
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.page) qs.set("page", String(params.page));
  if (params.pageSize) qs.set("page_size", String(params.pageSize));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";

  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/partners${suffix}`,
    undefined,
    "Failed to load dropshipping partners.",
  );
  const items = Array.isArray(raw.items)
    ? raw.items.map((item) => mapAdminDropshipperPartner(item as Record<string, unknown>))
    : [];
  return {
    items,
    total: Number(raw.total ?? items.length),
    page: Number(raw.page ?? 1),
    pageSize: Number(raw.page_size ?? 20),
    pages: Number(raw.pages ?? 1),
  };
}

export async function getAdminDropshippingPartner(profileId: string): Promise<AdminDropshipperPartner> {
  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/partners/${encodeURIComponent(profileId)}`,
    undefined,
    "Failed to load partner details.",
  );
  return mapAdminDropshipperPartner(raw);
}

export type AdminNidSignedUrls = {
  nidFrontUrl: string | null;
  nidBackUrl: string | null;
  expiresAt: string;
  expiresInSeconds: number;
  hasLegacyUnmigratedNid: boolean;
};

export async function getAdminPartnerNidUrls(profileId: string): Promise<AdminNidSignedUrls> {
  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/partners/${encodeURIComponent(profileId)}/nid-urls`,
    undefined,
    "Failed to load signed KYC document links.",
  );
  return {
    nidFrontUrl:
      typeof raw.nid_front_url === "string" && raw.nid_front_url ? raw.nid_front_url : null,
    nidBackUrl:
      typeof raw.nid_back_url === "string" && raw.nid_back_url ? raw.nid_back_url : null,
    expiresAt: String(raw.expires_at ?? ""),
    expiresInSeconds: Number(raw.expires_in_seconds ?? 0),
    hasLegacyUnmigratedNid: Boolean(raw.has_legacy_unmigrated_nid),
  };
}

export async function approveAdminDropshippingPartner(profileId: string): Promise<AdminDropshipperPartner> {
  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/partners/${encodeURIComponent(profileId)}/approve`,
    { method: "POST" },
    "Failed to approve partner.",
  );
  return mapAdminDropshipperPartner(raw);
}

export async function rejectAdminDropshippingPartner(
  profileId: string,
  reason: string,
): Promise<AdminDropshipperPartner> {
  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/partners/${encodeURIComponent(profileId)}/reject`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    },
    "Failed to reject partner.",
  );
  return mapAdminDropshipperPartner(raw);
}

export async function suspendAdminDropshippingPartner(
  profileId: string,
  reason = "",
): Promise<AdminDropshipperPartner> {
  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/partners/${encodeURIComponent(profileId)}/suspend`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    },
    "Failed to suspend partner.",
  );
  return mapAdminDropshipperPartner(raw);
}

export async function reactivateAdminDropshippingPartner(
  profileId: string,
): Promise<AdminDropshipperPartner> {
  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/partners/${encodeURIComponent(profileId)}/reactivate`,
    { method: "POST" },
    "Failed to reactivate partner.",
  );
  return mapAdminDropshipperPartner(raw);
}

export async function setAdminPartnerAutoForwardLock(
  profileId: string,
  payload: { locked: boolean; reason?: string },
): Promise<AdminDropshipperPartner> {
  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/partners/${encodeURIComponent(profileId)}/auto-forward-lock`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        locked: payload.locked,
        reason: payload.reason ?? "",
      }),
    },
    "Failed to update auto-forward lock.",
  );
  return mapAdminDropshipperPartner(raw);
}

export async function getAdminDropshippingPayoutsOverview(): Promise<AdminPayoutRunOverview> {
  const raw = await requestJson<Record<string, unknown>>(
    "/api/v1/admin/dropshipping/payouts/overview",
    undefined,
    "Failed to load payout run overview.",
  );
  const runs = Array.isArray(raw.upcoming_runs) ? raw.upcoming_runs : [];
  return {
    totalPendingLiability: Number(raw.total_pending_liability ?? 0),
    totalAvailableLiability: Number(raw.total_available_liability ?? 0),
    totalLockedLiability: Number(raw.total_locked_liability ?? 0),
    totalLiability: Number(raw.total_liability ?? 0),
    nextPayoutDate: String(raw.next_payout_date ?? ""),
    nextPayoutCutoffAt: String(raw.next_payout_cutoff_at ?? ""),
    nextRunCount: Number(raw.next_run_count ?? 0),
    nextRunTotal: Number(raw.next_run_total ?? 0),
    overdueCount: Number(raw.overdue_count ?? 0),
    overdueTotal: Number(raw.overdue_total ?? 0),
    upcomingRuns: runs.map((r) => {
      const row = r as Record<string, unknown>;
      return {
        scheduledDate: String(row.scheduled_date ?? ""),
        pendingCount: Number(row.pending_count ?? 0),
        pendingTotal: Number(row.pending_total ?? 0),
      };
    }),
  };
}

export async function reconcileAdminDropshippingWallets(): Promise<WalletReconciliationReport> {
  const raw = await requestJson<Record<string, unknown>>(
    "/api/v1/admin/dropshipping/wallets/reconcile",
    { method: "POST" },
    "Failed to run wallet ledger reconciliation.",
  );
  return {
    checkedPartners: Number(raw.checked_partners ?? 0),
    mismatchesCount: Number(raw.mismatches_count ?? 0),
  };
}

export async function listAdminDropshippingPayouts(params: {
  status?: PayoutRequestStatus | null;
  scheduledDate?: string | null;
  page?: number;
  pageSize?: number;
} = {}): Promise<AdminDropshipperPayoutListResponse> {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.scheduledDate) qs.set("scheduled_date", params.scheduledDate);
  if (params.page) qs.set("page", String(params.page));
  if (params.pageSize) qs.set("page_size", String(params.pageSize));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";

  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/payouts${suffix}`,
    undefined,
    "Failed to load payout requests.",
  );
  const items = Array.isArray(raw.items)
    ? raw.items.map((item) => mapPayout(item as Record<string, unknown>))
    : [];
  return {
    items,
    total: Number(raw.total ?? items.length),
    page: Number(raw.page ?? 1),
    pageSize: Number(raw.page_size ?? 20),
    pages: Number(raw.pages ?? 1),
  };
}

export async function markAdminDropshippingPayoutPaid(
  payoutId: string,
  payload: { transactionId: string; adminNote?: string },
): Promise<AdminDropshipperPayout> {
  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/payouts/${encodeURIComponent(payoutId)}/mark-paid`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transaction_id: payload.transactionId,
        admin_note: payload.adminNote ?? "",
      }),
    },
    "Failed to mark payout as paid.",
  );
  return mapPayout(raw);
}

export async function rejectAdminDropshippingPayout(
  payoutId: string,
  reason: string,
): Promise<AdminDropshipperPayout> {
  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/payouts/${encodeURIComponent(payoutId)}/reject`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    },
    "Failed to reject payout.",
  );
  return mapPayout(raw);
}

export async function listAdminDropshippingTopups(params: {
  status?: TopupRequestStatus | null;
  page?: number;
  pageSize?: number;
} = {}): Promise<AdminDropshipperTopupListResponse> {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.page) qs.set("page", String(params.page));
  if (params.pageSize) qs.set("page_size", String(params.pageSize));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";

  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/topups${suffix}`,
    undefined,
    "Failed to load top-up requests.",
  );
  const items = Array.isArray(raw.items)
    ? raw.items.map((item) => mapTopup(item as Record<string, unknown>))
    : [];
  return {
    items,
    total: Number(raw.total ?? items.length),
    page: Number(raw.page ?? 1),
    pageSize: Number(raw.page_size ?? 20),
    pages: Number(raw.pages ?? 1),
  };
}

export async function approveAdminDropshippingTopup(
  topupId: string,
  adminNote = "",
): Promise<AdminDropshipperTopup> {
  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/topups/${encodeURIComponent(topupId)}/approve`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ admin_note: adminNote }),
    },
    "Failed to approve top-up.",
  );
  return mapTopup(raw);
}

export async function rejectAdminDropshippingTopup(
  topupId: string,
  reason: string,
): Promise<AdminDropshipperTopup> {
  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/topups/${encodeURIComponent(topupId)}/reject`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    },
    "Failed to reject top-up.",
  );
  return mapTopup(raw);
}

export async function adjustAdminDropshipperWallet(
  profileId: string,
  payload: { amount: number; reason: string },
): Promise<AdminDropshipperPartner> {
  const raw = await requestJson<Record<string, unknown>>(
    `/api/v1/admin/dropshipping/wallets/${encodeURIComponent(profileId)}/adjust`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "Failed to adjust dropshipper wallet.",
  );
  return mapAdminDropshipperPartner(raw);
}


// ---------------------------------------------------------------------------
// Phase 41: Admin Plans, Manual Plan Payments & 360° Partner Overview
// ---------------------------------------------------------------------------

export type AdminDropshipperPlan = {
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
  sort_order: number;
};

export type AdminPlanPaymentRequest = {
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
  shop_name?: string;
  shop_phone?: string;
  has_duplicate_trx_id?: boolean;
};

export type AdminPartner360Overview = {
  profile_id: string;
  user_id: string;
  shop_name: string;
  shop_slug: string;
  status: DropshipperStatus;
  tier: DropshipperTier;
  auto_forward_orders: boolean;
  store_slug: string | null;
  store_url: string | null;
  store_published: boolean;
  store_published_at: string | null;
  implesia_orders_count: number;
  external_orders_count: number;
  wholesale_revenue_generated_bdt: number;
  partner_profit_total_bdt: number;
  delivered_count: number;
  returned_count: number;
  rto_rate_percent: number;
  pending_balance: number;
  available_balance: number;
  locked_withdrawal_balance: number;
  total_earned: number;
  total_withdrawn: number;
  top_products: Array<{ title: string; quantity: number; revenue_bdt: number }>;
};

export type AdminStoreDiagnostic = {
  query_slug: string | null;
  matched_by: "store_slug" | "slug_redirect" | "profile_shop_slug" | "profile_id" | "none";
  store_exists: boolean;
  store_slug: string | null;
  redirect_from_slug: string | null;
  is_published: boolean;
  published_at: string | null;
  profile_exists: boolean;
  profile_id: string | null;
  profile_status: string | null;
  profile_shop_name: string | null;
  profile_shop_slug: string | null;
  slug_mismatch: boolean;
  active_products_count: number;
  public_visible: boolean;
  failing_conditions: string[];
  public_url: string | null;
};

export async function getAdminStoreDiagnostic(params: {
  slug?: string;
  profileId?: string;
}): Promise<AdminStoreDiagnostic> {
  const sp = new URLSearchParams();
  if (params.slug?.trim()) sp.set("slug", params.slug.trim().toLowerCase());
  if (params.profileId?.trim()) sp.set("profile_id", params.profileId.trim());
  return requestJson<AdminStoreDiagnostic>(
    `/api/v1/admin/dropshipping/store-diagnostic?${sp.toString()}`,
    undefined,
    "Failed to run storefront diagnostic.",
  );
}

export async function listAdminDropshipperPlans(): Promise<AdminDropshipperPlan[]> {
  const raw = await requestJson<{ items: AdminDropshipperPlan[] }>(
    "/api/v1/admin/dropshipping/plans",
    undefined,
    "Failed to load subscription plans.",
  );
  return raw.items ?? [];
}

export async function updateAdminDropshipperPlan(
  planId: string,
  patch: Partial<Omit<AdminDropshipperPlan, "id" | "slug">>,
): Promise<AdminDropshipperPlan> {
  return requestJson<AdminDropshipperPlan>(
    `/api/v1/admin/dropshipping/plans/${encodeURIComponent(planId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    },
    "Failed to update subscription plan.",
  );
}

export async function listAdminPlanPayments(
  status?: "pending" | "approved" | "rejected",
): Promise<AdminPlanPaymentRequest[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  const raw = await requestJson<{ items: AdminPlanPaymentRequest[]; total: number }>(
    `/api/v1/admin/dropshipping/plan-payments${qs}`,
    undefined,
    "Failed to load plan payment requests.",
  );
  return raw.items ?? [];
}

export async function approveAdminPlanPayment(
  paymentId: string,
  adminNote = "",
): Promise<AdminPlanPaymentRequest> {
  return requestJson<AdminPlanPaymentRequest>(
    `/api/v1/admin/dropshipping/plan-payments/${encodeURIComponent(paymentId)}/approve`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ admin_note: adminNote }),
    },
    "Failed to approve plan payment.",
  );
}

export async function rejectAdminPlanPayment(
  paymentId: string,
  reason: string,
): Promise<AdminPlanPaymentRequest> {
  return requestJson<AdminPlanPaymentRequest>(
    `/api/v1/admin/dropshipping/plan-payments/${encodeURIComponent(paymentId)}/reject`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    },
    "Failed to reject plan payment.",
  );
}

export async function getAdminPartner360Overview(
  profileId: string,
): Promise<AdminPartner360Overview> {
  return requestJson<AdminPartner360Overview>(
    `/api/v1/admin/dropshipping/partners/${encodeURIComponent(profileId)}/overview`,
    undefined,
    "Failed to load 360° partner overview.",
  );
}

export type AdminDropshippingBadges = {
  pendingApplications: number;
  pendingPayouts: number;
  pendingTopups: number;
  pendingPlanPayments: number;
  pendingAccountChanges: number;
  awaitingPartnerOrders: number;
  total: number;
};

export function mapAdminDropshippingBadges(
  raw: Record<string, unknown>,
): AdminDropshippingBadges {
  return {
    pendingApplications: Number(raw.pending_applications ?? 0),
    pendingPayouts: Number(raw.pending_payouts ?? 0),
    pendingTopups: Number(raw.pending_topups ?? 0),
    pendingPlanPayments: Number(raw.pending_plan_payments ?? 0),
    pendingAccountChanges: Number(raw.pending_account_changes ?? 0),
    awaitingPartnerOrders: Number(raw.awaiting_partner_orders ?? 0),
    total: Number(raw.total ?? 0),
  };
}

export async function getAdminDropshippingBadges(): Promise<AdminDropshippingBadges> {
  const raw = await requestJson<Record<string, unknown>>(
    "/api/v1/admin/dropshipping/badges",
    undefined,
    "Failed to load dropshipping queue counts.",
  );
  return mapAdminDropshippingBadges(raw);
}
// ---------------------------------------------------------------------------
// Phase 3B: Background Scheduler & Job Runs (/api/v1/admin/scheduler/*)
// ---------------------------------------------------------------------------

export type ScheduledJobStatus = "running" | "succeeded" | "failed" | "skipped";

export type ScheduledJobConfig = {
  job_name: string;
  title: string;
  description: string;
  enabled: boolean;
  schedule_kind: "interval" | "daily_dhaka";
  interval_minutes: number | null;
  daily_hour_dhaka: number | null;
  daily_minute_dhaka: number | null;
  last_run_at: string | null;
  last_status: string | null;
  last_summary: string;
  updated_at: string;
};

export type ScheduledJobRun = {
  id: string;
  job_name: string;
  triggered_by: string;
  status: ScheduledJobStatus;
  started_at: string;
  finished_at: string | null;
  counts: Record<string, number | string | boolean | null>;
  error_summary: string;
};

export type AdminSchedulerOverview = {
  jobs: ScheduledJobConfig[];
  recent_runs: ScheduledJobRun[];
};

export type ScheduledJobConfigPatch = {
  enabled?: boolean;
  interval_minutes?: number | null;
  daily_hour_dhaka?: number | null;
  daily_minute_dhaka?: number | null;
};

export async function getAdminSchedulerJobs(limit = 50): Promise<AdminSchedulerOverview> {
  return requestJson<AdminSchedulerOverview>(
    `/api/v1/admin/scheduler/jobs?limit=${encodeURIComponent(String(limit))}`,
    undefined,
    "Failed to load scheduled jobs.",
  );
}

export async function updateAdminSchedulerJob(
  jobName: string,
  patch: ScheduledJobConfigPatch,
): Promise<ScheduledJobConfig> {
  return requestJson<ScheduledJobConfig>(
    `/api/v1/admin/scheduler/jobs/${encodeURIComponent(jobName)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    },
    "Failed to update scheduled job.",
  );
}

export async function triggerAdminSchedulerJob(jobName: string): Promise<ScheduledJobRun> {
  return requestJson<ScheduledJobRun>(
    `/api/v1/admin/scheduler/jobs/${encodeURIComponent(jobName)}/run`,
    { method: "POST" },
    "Failed to run scheduled job.",
  );
}

import type {
  EffectivePlan,
  PartnerHistoryResponse,
} from "@/lib/mart-api/dropshipper-hybrid";

export async function getAdminPartnerHistory(
  profileId: string,
  eventType?: string,
): Promise<PartnerHistoryResponse> {
  const qs = eventType ? `?event_type=${encodeURIComponent(eventType)}` : "";
  return requestJson<PartnerHistoryResponse>(
    `/api/v1/admin/dropshipping/partners/${encodeURIComponent(profileId)}/history${qs}`,
    undefined,
    "Failed to load partner subscription & account history.",
  );
}

export async function grantAdminPartnerSubscription(
  profileId: string,
  input: {
    plan_id: string;
    billing_cycle: "monthly" | "yearly";
    duration_days: number;
    reason: string;
  },
): Promise<EffectivePlan> {
  return requestJson<EffectivePlan>(
    `/api/v1/admin/dropshipping/partners/${encodeURIComponent(profileId)}/subscription/grant`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    "Failed to grant subscription plan.",
  );
}
