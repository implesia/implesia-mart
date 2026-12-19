/**
 * Typed Dropshipper Partner Portal API client (/api/dropshipper/* BFF).
 * Strictly isolated from Admin APIs; authenticates via customer session cookies.
 */

import type { NidCheckSubmission } from "@/lib/dropshipper/nid-check";
import { clampCatalogPageSize } from "@/lib/dropshipper/store-product-helpers";
import { mediaUrl } from "@/lib/mart-api/media-url";
import { parseApiErrorBody } from "@/lib/mart-api/parse-api-error";

export type DropshipperStatus = "pending" | "approved" | "rejected" | "suspended";
export type DropshipperTier = "new" | "trusted" | "pro";
export type PayoutMethod = "bkash" | "nagad" | "rocket" | "bank";
export type WalletEntryType =
  | "credit_pending"
  | "unlock_available"
  | "debit_rto"
  | "debit_withdrawal_lock"
  | "withdrawal_paid"
  | "withdrawal_refund"
  | "credit_topup"
  | "subscription_payment"
  | "admin_adjustment";

export type DropshippingSettingsSummary = {
  enabled: boolean;
  registrationFee: number;
  newSellerMaxActiveOrders: number;
  trustedDeliveryThreshold: number;
  payoutUnlockDays: number;
  minWithdrawalAmount: number;
  rtoChargeMode: "order_shipping" | "fixed";
  rtoFixedFee: number;
  platformFeePercent: number;
  packagingFeeFlat: number;
  showHomeDualStrip?: boolean;
  approvalReviewTimeBn?: string;
  approvalReviewTimeEn?: string;
};

export type DropshipperProfile = {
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
};

export type DropshipperNidSignedUrls = {
  nidFrontUrl: string | null;
  nidBackUrl: string | null;
  expiresAt: string;
  expiresInSeconds: number;
  hasLegacyUnmigratedNid: boolean;
};

export type DropshipperUploadResult = {
  field: string;
  url: string | null;
  uploadToken: string | null;
  previewUrl: string;
  expiresAt: string | null;
};

export type DropshipperMeResponse = {
  profile: DropshipperProfile | null;
  settings: DropshippingSettingsSummary;
};

export type DropshipperApplyInput = {
  shopName: string;
  shopPhone: string;
  email?: string;
  contactEmail?: string;
  shopSlug?: string;
  shopLogoUrl?: string | null;
  shopAddress?: string;
  businessUrl?: string;
  nidNumber?: string;
  nidFrontToken?: string | null;
  nidBackToken?: string | null;
  /** Present only after a browser OCR attempt. Omitted when OCR never ran. */
  nidCheck?: NidCheckSubmission | null;
  payoutMethod: PayoutMethod;
  payoutAccountNumber: string;
  payoutAccountName?: string;
  bankName?: string | null;
  bankBranch?: string | null;
  turnstileToken?: string;
};

export type DropshipperProfileUpdateInput = Partial<
  Omit<
    DropshipperApplyInput,
    "shopSlug" | "nidNumber" | "nidFrontToken" | "nidBackToken" | "nidCheck"
  >
> & {
  autoForwardOrders?: boolean;
};

export type DropshipperCatalogVariant = {
  id: string;
  options: Record<string, string>;
  label: string;
  sku: string;
  dropshipPrice: number;
  suggestedRetailPrice: number;
  stockQuantity: number | null;
  weightGrams: number | null;
  isActive: boolean;
};

export type DropshipperCatalogMediaItem = {
  kind: "image" | "video" | "youtube";
  url: string;
  youtubeId: string;
  thumbnail: string;
  alt: string;
};

export type DropshipperCatalogProduct = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  categoryId: string | null;
  categorySlug: string;
  categoryName: string;
  dropshipPrice: number;
  suggestedRetailPrice: number;
  defaultSellingPrice?: number;
  minProfitablePrice?: number;
  estimatedFees?: number;
  estimatedProfit?: number;
  suggestedRetailBelowWholesale?: boolean;
  minSellPrice: number | null;
  maxSellPrice: number | null;
  stockQuantity: number | null;
  weightGrams: number | null;
  status: string;
  hasVariants: boolean;
  imageSrc: string;
  isVerified?: boolean;
  warrantyMonths?: number;
  warrantyType?: string;
  media: DropshipperCatalogMediaItem[];
  variants: DropshipperCatalogVariant[];
};

export type DropshipperCatalogSpec = {
  label: string;
  value: string;
  group: string;
};

export type DropshipperCatalogProductDetail = DropshipperCatalogProduct & {
  tagline: string;
  description: string;
  highlights: string[];
  specs: DropshipperCatalogSpec[];
  warrantyCoveredBn: string;
  warrantyCoveredEn: string;
  warrantyExcludedBn: string;
  warrantyExcludedEn: string;
  warrantyClaimWindowDays: number;
  warrantyHandler: string;
  platformFeePercent: number;
  packagingFeeFlat: number;
};

export type DropshipperCatalogResponse = {
  items: DropshipperCatalogProduct[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};

export type DropshipOrderItemInput = {
  productId: string;
  variantId?: string | null;
  quantity: number;
  sellingPrice: number;
};

export type DropshipOrderQuoteInput = {
  items: DropshipOrderItemInput[];
  district: string;
  area?: string;
  deliveryZone?: "inside" | "suburban" | "outside";
};

export type DropshipOrderQuote = {
  lines: {
    productId: string;
    variantId: string | null;
    title: string;
    slug: string;
    imageSrc: string;
    sku: string;
    quantity: number;
    wholesalePrice: number;
    sellingPrice: number;
    wholesaleTotal: number;
    sellingTotal: number;
    weightGrams: number;
  }[];
  deliveryZone: string;
  totalWeightGrams: number;
  shipping: number;
  weightSurcharge: number;
  wholesaleTotal: number;
  platformFee: number;
  customerSubtotal: number;
  customerTotal: number;
  profitAmount: number;
  canPlaceOrder: boolean;
  blockedReason: string | null;
  feeBreakdown?: {
    platformFee: number;
    packagingFee: number;
    minSellingPrice: number;
  } | null;
  lowProfitWarning?: boolean;
  lowProfitThreshold?: number | null;
};

export type DropshipOrderCreateInput = DropshipOrderQuoteInput & {
  customerName: string;
  phone: string;
  address: string;
  note?: string;
};

export type DropshipOrderSummary = {
  id: string;
  number: string;
  status: string;
  customerName: string;
  phone: string;
  district: string;
  area: string;
  customerSubtotal: number;
  shipping: number;
  customerTotal: number;
  wholesaleTotal: number;
  platformFee: number;
  profitAmount: number;
  courierName: string | null;
  trackingNumber: string | null;
  itemsCount: number;
  firstItemTitle: string | null;
  firstItemImage: string | null;
  createdAt: string;
  deliveredAt: string | null;
  returnedAt: string | null;
  fulfillmentOwner: "implesia" | "partner";
  partnerFulfillmentStatus: string | null;
  sentToImplesiaAt: string | null;
  needsAdminReview?: boolean;
};

export type DropshipOrderDetail = DropshipOrderSummary & {
  address: string;
  note: string;
  deliveryZone: string;
  whiteLabelShopName: string | null;
  whiteLabelShopPhone: string | null;
  whiteLabelLogoUrl: string | null;
  items: {
    id: string;
    productId: string | null;
    variantId: string | null;
    title: string;
    slug: string;
    imageSrc: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
};

export type DropshipOrderTracking = {
  orderNumber: string;
  orderStatus: string;
  courierName: string | null;
  trackingNumber: string | null;
  consignmentId: string | null;
  deliveryStatus: string | null;
  returnStatus: string | null;
  isFinal: boolean;
  isReturnReceived: boolean;
  lastSyncedAt: string | null;
  events: {
    status: string;
    message: string;
    timestamp: string | null;
    source: string;
  }[];
};

export type DropshipperFraudCheckResult = {
  riskLevel: "low" | "medium" | "high" | "unknown";
  totalParcels: number;
  delivered: number;
  cancelled: number;
  successRate: number | null;
  stale: boolean;
};

export type DropshipperWalletSummary = {
  pendingBalance: number;
  availableBalance: number;
  lockedWithdrawalBalance: number;
  totalEarned: number;
  totalWithdrawn: number;
  deliveredCount: number;
  returnedCount: number;
  rtoRate: number;
  tier: DropshipperTier;
  status: DropshipperStatus;
  activeOrdersCount: number;
  newSellerMaxActiveOrders: number;
  trustedDeliveryThreshold: number;
  negativeWalletLimit: number;
  minWithdrawalAmount: number;
  effectiveMinWithdrawalAmount: number;
  payoutUnlockDays: number;
  isBlockedNegativeWallet: boolean;
  unlockedJustNow: number;
  nextPayoutDate: string | null;
  nextPayoutCutoffAt: string | null;
  payoutWeekdays: string[];
  payoutCutoffHourDhaka: number;
};

export type DropshipperWalletTransaction = {
  id: string;
  orderId: string | null;
  orderNumber: string | null;
  payoutId: string | null;
  topupId: string | null;
  entryType: WalletEntryType;
  amount: number;
  balanceBucket: "pending" | "available" | "locked";
  runningBalance: number | null;
  unlockAt: string | null;
  unlockedAt: string | null;
  note: string;
  createdAt: string;
};

export type WalletOrderBreakdown = {
  transactionId: string;
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  sellingSubtotal: number;
  wholesaleSubtotal: number;
  shipping: number;
  platformFee: number;
  packagingFee: number;
  netProfit: number;
  deliveredAt: string | null;
  returnedAt: string | null;
  createdAt: string;
};

export type DropshipperPayout = {
  id: string;
  amount: number;
  status: "pending" | "paid" | "rejected";
  payoutMethod: PayoutMethod;
  payoutAccountNumber: string;
  payoutAccountName: string;
  bankName: string | null;
  bankBranch: string | null;
  transactionId: string | null;
  adminNote: string;
  processedAt: string | null;
  scheduledPayoutDate: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  cancelledByPartner: boolean;
  canCancel: boolean;
  createdAt: string;
};

export type DropshipperTopup = {
  id: string;
  amount: number;
  paymentMethod: string;
  senderNumber: string;
  transactionId: string;
  status: "pending" | "approved" | "rejected";
  adminNote: string;
  processedAt: string | null;
  createdAt: string;
};

export class DropshipperApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: unknown;
  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "DropshipperApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function bffJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/dropshipper/${path.replace(/^\/+/, "")}`, {
    ...init,
    credentials: "same-origin",
  });
  if (!response.ok) {
    let message = "Request failed";
    let code: string | undefined;
    let details: unknown;
    try {
      const parsed = parseApiErrorBody(await response.json(), message);
      message = parsed.message;
      code = parsed.code ?? undefined;
      details = parsed.details;
    } catch {
      /* non-JSON body */
    }
    throw new DropshipperApiError(message, response.status, code, details);
  }
  return (await response.json()) as T;
}

export function mapDropshipperProfile(raw: Record<string, unknown>): DropshipperProfile {
  return {
    id: String(raw.id ?? ""),
    userId: String(raw.user_id ?? ""),
    status: (raw.status as DropshipperStatus) ?? "pending",
    tier: (raw.tier as DropshipperTier) ?? "new",
    shopSlug: String(raw.shop_slug ?? ""),
    shopName: String(raw.shop_name ?? ""),
    shopPhone: String(raw.shop_phone ?? ""),
    shopLogoUrl:
      typeof raw.shop_logo_url === "string" && raw.shop_logo_url
        ? mediaUrl(raw.shop_logo_url)
        : null,
    shopAddress: String(raw.shop_address ?? ""),
    businessUrl: String(raw.business_url ?? ""),
    nidNumber: String(raw.nid_number ?? ""),
    hasNidFront: Boolean(raw.has_nid_front),
    hasNidBack: Boolean(raw.has_nid_back),
    hasLegacyUnmigratedNid: Boolean(raw.has_legacy_unmigrated_nid),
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
  };
}

function mapOrderSummary(raw: Record<string, unknown>): DropshipOrderSummary {
  return {
    id: String(raw.id ?? ""),
    number: String(raw.number ?? ""),
    status: String(raw.status ?? "new"),
    customerName: String(raw.customer_name ?? ""),
    phone: String(raw.phone ?? ""),
    district: String(raw.district ?? ""),
    area: String(raw.area ?? ""),
    customerSubtotal: Number(raw.customer_subtotal ?? 0),
    shipping: Number(raw.shipping ?? 0),
    customerTotal: Number(raw.customer_total ?? 0),
    wholesaleTotal: Number(raw.wholesale_total ?? 0),
    platformFee: Number(raw.platform_fee ?? 0),
    profitAmount: Number(raw.profit_amount ?? 0),
    courierName: typeof raw.courier_name === "string" ? raw.courier_name : null,
    trackingNumber: typeof raw.tracking_number === "string" ? raw.tracking_number : null,
    itemsCount: Number(raw.items_count ?? 0),
    firstItemTitle: typeof raw.first_item_title === "string" ? raw.first_item_title : null,
    firstItemImage:
      typeof raw.first_item_image === "string" && raw.first_item_image
        ? mediaUrl(raw.first_item_image)
        : null,
    createdAt: String(raw.created_at ?? ""),
    deliveredAt: typeof raw.delivered_at === "string" ? raw.delivered_at : null,
    returnedAt: typeof raw.returned_at === "string" ? raw.returned_at : null,
    fulfillmentOwner: raw.fulfillment_owner === "partner" ? "partner" : "implesia",
    partnerFulfillmentStatus:
      typeof raw.partner_fulfillment_status === "string" ? raw.partner_fulfillment_status : null,
    sentToImplesiaAt:
      typeof raw.sent_to_implesia_at === "string" ? raw.sent_to_implesia_at : null,
    needsAdminReview: Boolean(raw.needs_admin_review ?? false),
  };
}

function mapOrderDetail(raw: Record<string, unknown>): DropshipOrderDetail {
  const items = Array.isArray(raw.items) ? raw.items : [];
  return {
    ...mapOrderSummary(raw),
    address: String(raw.address ?? ""),
    note: String(raw.note ?? ""),
    deliveryZone: String(raw.delivery_zone ?? ""),
    whiteLabelShopName:
      typeof raw.white_label_shop_name === "string" ? raw.white_label_shop_name : null,
    whiteLabelShopPhone:
      typeof raw.white_label_shop_phone === "string" ? raw.white_label_shop_phone : null,
    whiteLabelLogoUrl:
      typeof raw.white_label_logo_url === "string" && raw.white_label_logo_url
        ? mediaUrl(raw.white_label_logo_url)
        : null,
    items: items.map((it) => {
      const r = it as Record<string, unknown>;
      return {
        id: String(r.id ?? ""),
        productId: typeof r.product_id === "string" ? r.product_id : null,
        variantId: typeof r.variant_id === "string" ? r.variant_id : null,
        title: String(r.title ?? ""),
        slug: String(r.slug ?? ""),
        imageSrc: typeof r.image_src === "string" ? mediaUrl(r.image_src) : "",
        sku: String(r.sku ?? ""),
        quantity: Number(r.quantity ?? 0),
        unitPrice: Number(r.unit_price ?? 0),
        lineTotal: Number(r.line_total ?? 0),
      };
    }),
  };
}

export async function getDropshipperMe(): Promise<DropshipperMeResponse> {
  const raw = await bffJson<Record<string, unknown>>("me");
  const s = (raw.settings ?? {}) as Record<string, unknown>;
  return {
    profile: raw.profile ? mapDropshipperProfile(raw.profile as Record<string, unknown>) : null,
    settings: {
      enabled: Boolean(s.enabled ?? true),
      registrationFee: Number(s.registration_fee ?? 0),
      newSellerMaxActiveOrders: Number(s.new_seller_max_active_orders ?? 3),
      trustedDeliveryThreshold: Number(s.trusted_delivery_threshold ?? 5),
      payoutUnlockDays: Number(s.payout_unlock_days ?? 3),
      minWithdrawalAmount: Number(s.min_withdrawal_amount ?? 500),
      rtoChargeMode: s.rto_charge_mode === "fixed" ? "fixed" : "order_shipping",
      rtoFixedFee: Number(s.rto_fixed_fee ?? 130),
      platformFeePercent: Number(s.platform_fee_percent ?? 0),
      packagingFeeFlat: Number(s.packaging_fee_flat ?? 0),
      showHomeDualStrip: s.show_home_dual_strip !== false,
      approvalReviewTimeBn:
        typeof s.approval_review_time_bn === "string"
          ? s.approval_review_time_bn
          : "২৪–৪৮ ঘণ্টার মধ্যে অ্যাডমিন যাচাই",
      approvalReviewTimeEn:
        typeof s.approval_review_time_en === "string"
          ? s.approval_review_time_en
          : "Admin review within 24–48 hours",
    },
  };
}

export function buildDropshipperApplyPayload(
  input: DropshipperApplyInput,
): Record<string, unknown> {
  return {
    shop_name: input.shopName,
    shop_phone: input.shopPhone,
    ...(input.email?.trim() ? { email: input.email.trim().toLowerCase() } : {}),
    ...(input.contactEmail?.trim()
      ? { contact_email: input.contactEmail.trim().toLowerCase() }
      : {}),
    ...(input.shopSlug ? { shop_slug: input.shopSlug } : {}),
    shop_logo_url: input.shopLogoUrl ?? null,
    shop_address: input.shopAddress ?? "",
    business_url: input.businessUrl ?? "",
    nid_number: input.nidNumber ?? "",
    nid_front_token: input.nidFrontToken ?? null,
    nid_back_token: input.nidBackToken ?? null,
    ...(input.nidCheck
      ? {
          nid_check_status: input.nidCheck.status,
          nid_check_details: input.nidCheck.details,
        }
      : {}),
    payout_method: input.payoutMethod,
    payout_account_number: input.payoutAccountNumber,
    payout_account_name: input.payoutAccountName ?? "",
    bank_name: input.bankName ?? null,
    bank_branch: input.bankBranch ?? null,
    ...(input.turnstileToken?.trim() ? { turnstile_token: input.turnstileToken.trim() } : {}),
  };
}

export async function applyDropshipper(input: DropshipperApplyInput): Promise<DropshipperProfile> {
  const raw = await bffJson<Record<string, unknown>>("apply", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(buildDropshipperApplyPayload(input)),
  });
  return mapDropshipperProfile(raw);
}

export async function updateDropshipperProfile(
  input: DropshipperProfileUpdateInput,
): Promise<DropshipperProfile> {
  const body: Record<string, unknown> = {};
  if (input.shopName !== undefined) body.shop_name = input.shopName;
  if (input.shopPhone !== undefined) body.shop_phone = input.shopPhone;
  if (input.shopLogoUrl !== undefined) body.shop_logo_url = input.shopLogoUrl;
  if (input.shopAddress !== undefined) body.shop_address = input.shopAddress;
  if (input.businessUrl !== undefined) body.business_url = input.businessUrl;
  if (input.payoutMethod !== undefined) body.payout_method = input.payoutMethod;
  if (input.payoutAccountNumber !== undefined) body.payout_account_number = input.payoutAccountNumber;
  if (input.payoutAccountName !== undefined) body.payout_account_name = input.payoutAccountName;
  if (input.bankName !== undefined) body.bank_name = input.bankName;
  if (input.bankBranch !== undefined) body.bank_branch = input.bankBranch;
  if (input.autoForwardOrders !== undefined) body.auto_forward_orders = input.autoForwardOrders;

  const raw = await bffJson<Record<string, unknown>>("profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return mapDropshipperProfile(raw);
}

export function mapDropshipperUploadResponse(raw: Record<string, unknown>): DropshipperUploadResult {
  const field = String(raw.field ?? "");
  const url = typeof raw.url === "string" && raw.url ? raw.url : null;
  const uploadToken =
    typeof raw.upload_token === "string" && raw.upload_token ? raw.upload_token : null;
  const rawPreview =
    typeof raw.preview_url === "string" && raw.preview_url ? raw.preview_url : "";
  const isPrivateNid = field === "nid_front" || field === "nid_back";
  const previewUrl = isPrivateNid
    ? rawPreview
    : rawPreview
      ? mediaUrl(rawPreview)
      : url
        ? mediaUrl(url)
        : "";
  return {
    field,
    url,
    uploadToken,
    previewUrl,
    expiresAt: typeof raw.expires_at === "string" ? raw.expires_at : null,
  };
}

export async function uploadDropshipperMedia(
  file: File,
  field: "shop_logo" | "nid_front" | "nid_back",
): Promise<DropshipperUploadResult> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("field", field);
  const raw = await bffJson<Record<string, unknown>>("profile/upload", {
    method: "POST",
    body: formData,
  });
  return mapDropshipperUploadResponse(raw);
}

export async function getMyNidSignedUrls(): Promise<DropshipperNidSignedUrls> {
  const raw = await bffJson<Record<string, unknown>>("me/nid-urls");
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

function mapCatalogProduct(p: Record<string, unknown>): DropshipperCatalogProduct {
  const mediaRows = Array.isArray(p.media) ? p.media : [];
  const variantRows = Array.isArray(p.variants) ? p.variants : [];
  return {
    id: String(p.id ?? ""),
    slug: String(p.slug ?? ""),
    title: String(p.title ?? ""),
    subtitle: String(p.subtitle ?? ""),
    categoryId: typeof p.category_id === "string" ? p.category_id : null,
    categorySlug: String(p.category_slug ?? ""),
    categoryName: String(p.category_name ?? ""),
    dropshipPrice: Number(p.dropship_price ?? 0),
    suggestedRetailPrice: Number(p.suggested_retail_price ?? 0),
    defaultSellingPrice:
      typeof p.default_selling_price === "number" ? p.default_selling_price : undefined,
    minProfitablePrice:
      typeof p.min_profitable_price === "number" ? p.min_profitable_price : undefined,
    estimatedFees: typeof p.estimated_fees === "number" ? p.estimated_fees : undefined,
    estimatedProfit: typeof p.estimated_profit === "number" ? p.estimated_profit : undefined,
    suggestedRetailBelowWholesale: Boolean(p.suggested_retail_below_wholesale),
    minSellPrice: typeof p.min_sell_price === "number" ? p.min_sell_price : null,
    maxSellPrice: typeof p.max_sell_price === "number" ? p.max_sell_price : null,
    stockQuantity: typeof p.stock_quantity === "number" ? p.stock_quantity : null,
    weightGrams: typeof p.weight_grams === "number" ? p.weight_grams : null,
    status: String(p.status ?? "available"),
    hasVariants: Boolean(p.has_variants),
    imageSrc: typeof p.image_src === "string" ? mediaUrl(p.image_src) : "",
    isVerified: Boolean(p.is_verified),
    warrantyMonths: typeof p.warranty_months === "number" ? p.warranty_months : 0,
    warrantyType: typeof p.warranty_type === "string" ? p.warranty_type : "none",
    media: mediaRows.map((m) => {
      const mr = m as Record<string, unknown>;
      return {
        kind: (mr.kind as "image" | "video" | "youtube") ?? "image",
        url: typeof mr.url === "string" ? mediaUrl(mr.url) : "",
        youtubeId: String(mr.youtube_id ?? ""),
        thumbnail: typeof mr.thumbnail === "string" ? mediaUrl(mr.thumbnail) : "",
        alt: String(mr.alt ?? ""),
      };
    }),
    variants: variantRows.map((v) => {
      const vr = v as Record<string, unknown>;
      return {
        id: String(vr.id ?? ""),
        options: (vr.options as Record<string, string>) ?? {},
        label: String(vr.label ?? ""),
        sku: String(vr.sku ?? ""),
        dropshipPrice: Number(vr.dropship_price ?? 0),
        suggestedRetailPrice: Number(vr.suggested_retail_price ?? 0),
        stockQuantity: typeof vr.stock_quantity === "number" ? vr.stock_quantity : null,
        weightGrams: typeof vr.weight_grams === "number" ? vr.weight_grams : null,
        isActive: Boolean(vr.is_active ?? true),
      };
    }),
  };
}

export async function getDropshipperCatalog(params: {
  q?: string;
  category?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<DropshipperCatalogResponse> {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.category?.trim()) qs.set("category", params.category.trim());
  if (params.page) qs.set("page", String(Math.max(1, Math.trunc(params.page))));
  const safePageSize = clampCatalogPageSize(params.pageSize);
  if (safePageSize !== undefined) qs.set("page_size", String(safePageSize));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";

  const raw = await bffJson<Record<string, unknown>>(`catalog${suffix}`);
  const rows = Array.isArray(raw.items) ? raw.items : [];
  return {
    items: rows.map((row) => mapCatalogProduct(row as Record<string, unknown>)),
    total: Number(raw.total ?? rows.length),
    page: Number(raw.page ?? 1),
    pageSize: Number(raw.page_size ?? 24),
    pages: Number(raw.pages ?? 1),
  };
}

export async function getDropshipperCatalogProduct(
  productId: string,
): Promise<DropshipperCatalogProductDetail> {
  const raw = await bffJson<Record<string, unknown>>(
    `catalog/${encodeURIComponent(productId.trim())}`,
  );
  const base = mapCatalogProduct(raw);
  const specRows = Array.isArray(raw.specs) ? raw.specs : [];
  const highlightRows = Array.isArray(raw.highlights) ? raw.highlights : [];
  return {
    ...base,
    tagline: String(raw.tagline ?? ""),
    description: String(raw.description ?? ""),
    highlights: highlightRows.map((h) => String(h ?? "")).filter(Boolean),
    specs: specRows.map((s) => {
      const sr = s as Record<string, unknown>;
      return {
        label: String(sr.label ?? ""),
        value: String(sr.value ?? ""),
        group: String(sr.group ?? ""),
      };
    }),
    warrantyCoveredBn: String(raw.warranty_covered_bn ?? ""),
    warrantyCoveredEn: String(raw.warranty_covered_en ?? ""),
    warrantyExcludedBn: String(raw.warranty_excluded_bn ?? ""),
    warrantyExcludedEn: String(raw.warranty_excluded_en ?? ""),
    warrantyClaimWindowDays: Number(raw.warranty_claim_window_days ?? 7),
    warrantyHandler: String(raw.warranty_handler ?? "implesia"),
    platformFeePercent: Number(raw.platform_fee_percent ?? 0),
    packagingFeeFlat: Number(raw.packaging_fee_flat ?? 0),
  };
}

export async function quoteDropshipOrder(
  input: DropshipOrderQuoteInput,
): Promise<DropshipOrderQuote> {
  const raw = await bffJson<Record<string, unknown>>("orders/quote", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: input.items.map((it) => ({
        product_id: it.productId,
        variant_id: it.variantId ?? null,
        quantity: it.quantity,
        selling_price: it.sellingPrice,
      })),
      district: input.district,
      area: input.area ?? "",
      ...(input.deliveryZone ? { delivery_zone: input.deliveryZone } : {}),
    }),
  });
  const lines = Array.isArray(raw.lines) ? raw.lines : [];
  return {
    lines: lines.map((l) => {
      const r = l as Record<string, unknown>;
      return {
        productId: String(r.product_id ?? ""),
        variantId: typeof r.variant_id === "string" ? r.variant_id : null,
        title: String(r.title ?? ""),
        slug: String(r.slug ?? ""),
        imageSrc: typeof r.image_src === "string" ? mediaUrl(r.image_src) : "",
        sku: String(r.sku ?? ""),
        quantity: Number(r.quantity ?? 0),
        wholesalePrice: Number(r.wholesale_price ?? 0),
        sellingPrice: Number(r.selling_price ?? 0),
        wholesaleTotal: Number(r.wholesale_total ?? 0),
        sellingTotal: Number(r.selling_total ?? 0),
        weightGrams: Number(r.weight_grams ?? 0),
      };
    }),
    deliveryZone: String(raw.delivery_zone ?? "inside"),
    totalWeightGrams: Number(raw.total_weight_grams ?? 0),
    shipping: Number(raw.shipping ?? 0),
    weightSurcharge: Number(raw.weight_surcharge ?? 0),
    wholesaleTotal: Number(raw.wholesale_total ?? 0),
    platformFee: Number(raw.platform_fee ?? 0),
    customerSubtotal: Number(raw.customer_subtotal ?? 0),
    customerTotal: Number(raw.customer_total ?? 0),
    profitAmount: Number(raw.profit_amount ?? 0),
    canPlaceOrder: Boolean(raw.can_place_order ?? true),
    blockedReason: typeof raw.blocked_reason === "string" ? raw.blocked_reason : null,
    feeBreakdown:
      raw.fee_breakdown && typeof raw.fee_breakdown === "object"
        ? {
            platformFee: Number(
              (raw.fee_breakdown as Record<string, unknown>).platform_fee ?? 0,
            ),
            packagingFee: Number(
              (raw.fee_breakdown as Record<string, unknown>).packaging_fee ?? 0,
            ),
            minSellingPrice: Number(
              (raw.fee_breakdown as Record<string, unknown>).min_selling_price ?? 0,
            ),
          }
        : null,
    lowProfitWarning: Boolean(raw.low_profit_warning ?? false),
    lowProfitThreshold:
      typeof raw.low_profit_threshold === "number" ? raw.low_profit_threshold : null,
  };
}

export async function createDropshipOrder(
  input: DropshipOrderCreateInput,
  idempotencyKey: string,
): Promise<DropshipOrderDetail> {
  const raw = await bffJson<Record<string, unknown>>("orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      items: input.items.map((it) => ({
        product_id: it.productId,
        variant_id: it.variantId ?? null,
        quantity: it.quantity,
        selling_price: it.sellingPrice,
      })),
      district: input.district,
      area: input.area ?? "",
      ...(input.deliveryZone ? { delivery_zone: input.deliveryZone } : {}),
      customer_name: input.customerName,
      phone: input.phone,
      address: input.address,
      note: input.note ?? "",
    }),
  });
  return mapOrderDetail(raw);
}

export async function listDropshipOrders(params: {
  status?: string;
  q?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<{ items: DropshipOrderSummary[]; total: number; page: number; pages: number }> {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.page) qs.set("page", String(params.page));
  if (params.pageSize) qs.set("page_size", String(params.pageSize));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const raw = await bffJson<Record<string, unknown>>(`orders${suffix}`);
  const items = Array.isArray(raw.items)
    ? raw.items.map((r) => mapOrderSummary(r as Record<string, unknown>))
    : [];
  return {
    items,
    total: Number(raw.total ?? items.length),
    page: Number(raw.page ?? 1),
    pages: Number(raw.pages ?? 1),
  };
}

export async function getDropshipOrderDetail(orderNumber: string): Promise<DropshipOrderDetail> {
  const raw = await bffJson<Record<string, unknown>>(
    `orders/${encodeURIComponent(orderNumber)}`,
  );
  return mapOrderDetail(raw);
}

export async function getDropshipOrderTracking(
  orderNumber: string,
): Promise<DropshipOrderTracking> {
  const raw = await bffJson<Record<string, unknown>>(
    `orders/${encodeURIComponent(orderNumber)}/tracking`,
  );
  const events = Array.isArray(raw.events) ? raw.events : [];
  return {
    orderNumber: String(raw.order_number ?? orderNumber),
    orderStatus: String(raw.order_status ?? ""),
    courierName: typeof raw.courier_name === "string" ? raw.courier_name : null,
    trackingNumber: typeof raw.tracking_number === "string" ? raw.tracking_number : null,
    consignmentId: typeof raw.consignment_id === "string" ? raw.consignment_id : null,
    deliveryStatus: typeof raw.delivery_status === "string" ? raw.delivery_status : null,
    returnStatus: typeof raw.return_status === "string" ? raw.return_status : null,
    isFinal: Boolean(raw.is_final),
    isReturnReceived: Boolean(raw.is_return_received),
    lastSyncedAt: typeof raw.last_synced_at === "string" ? raw.last_synced_at : null,
    events: events.map((e) => {
      const er = e as Record<string, unknown>;
      return {
        status: String(er.status ?? ""),
        message: String(er.message ?? ""),
        timestamp: typeof er.timestamp === "string" ? er.timestamp : null,
        source: String(er.source ?? "courier"),
      };
    }),
  };
}

export async function checkDropshipBuyerFraud(
  phone: string,
  refresh = false,
): Promise<DropshipperFraudCheckResult> {
  const qs = new URLSearchParams({ phone, refresh: refresh ? "true" : "false" });
  const raw = await bffJson<Record<string, unknown>>(`fraud-check?${qs.toString()}`);
  const totals = (raw.totals ?? {}) as Record<string, unknown>;
  const riskRaw = String(raw.risk_level ?? "unknown");
  const riskLevel =
    riskRaw === "low" || riskRaw === "medium" || riskRaw === "high" ? riskRaw : "unknown";
  return {
    riskLevel,
    totalParcels: Number(totals.total ?? 0),
    delivered: Number(totals.delivered ?? 0),
    cancelled: Number(totals.cancelled ?? 0),
    successRate: typeof totals.success_rate === "number" ? totals.success_rate : null,
    stale: Boolean(raw.stale),
  };
}

function mapPayoutRow(raw: Record<string, unknown>): DropshipperPayout {
  return {
    id: String(raw.id ?? ""),
    amount: Number(raw.amount ?? 0),
    status: (raw.status as "pending" | "paid" | "rejected") ?? "pending",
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
    cancelledAt: typeof raw.cancelled_at === "string" ? raw.cancelled_at : null,
    cancelReason: typeof raw.cancel_reason === "string" ? raw.cancel_reason : null,
    cancelledByPartner: Boolean(raw.cancelled_by_partner),
    canCancel: Boolean(raw.can_cancel),
    createdAt: String(raw.created_at ?? ""),
  };
}

export async function getDropshipperWallet(): Promise<DropshipperWalletSummary> {
  const raw = await bffJson<Record<string, unknown>>("wallet");
  return {
    pendingBalance: Number(raw.pending_balance ?? 0),
    availableBalance: Number(raw.available_balance ?? 0),
    lockedWithdrawalBalance: Number(raw.locked_withdrawal_balance ?? 0),
    totalEarned: Number(raw.total_earned ?? 0),
    totalWithdrawn: Number(raw.total_withdrawn ?? 0),
    deliveredCount: Number(raw.delivered_count ?? 0),
    returnedCount: Number(raw.returned_count ?? 0),
    rtoRate: Number(raw.rto_rate ?? 0),
    tier: (raw.tier as DropshipperTier) ?? "new",
    status: (raw.status as DropshipperStatus) ?? "approved",
    activeOrdersCount: Number(raw.active_orders_count ?? 0),
    newSellerMaxActiveOrders: Number(raw.new_seller_max_active_orders ?? 3),
    trustedDeliveryThreshold: Number(raw.trusted_delivery_threshold ?? 5),
    negativeWalletLimit: Number(raw.negative_wallet_limit ?? -200),
    minWithdrawalAmount: Number(raw.min_withdrawal_amount ?? 500),
    effectiveMinWithdrawalAmount: Number(
      raw.effective_min_withdrawal_amount ?? raw.min_withdrawal_amount ?? 500,
    ),
    payoutUnlockDays: Number(raw.payout_unlock_days ?? 3),
    isBlockedNegativeWallet: Boolean(raw.is_blocked_negative_wallet),
    unlockedJustNow: Number(raw.unlocked_just_now ?? 0),
    nextPayoutDate: typeof raw.next_payout_date === "string" ? raw.next_payout_date : null,
    nextPayoutCutoffAt:
      typeof raw.next_payout_cutoff_at === "string" ? raw.next_payout_cutoff_at : null,
    payoutWeekdays: Array.isArray(raw.payout_weekdays)
      ? raw.payout_weekdays.map((d) => String(d))
      : ["mon", "thu"],
    payoutCutoffHourDhaka: Number(raw.payout_cutoff_hour_dhaka ?? 14),
  };
}

export async function listDropshipperWalletTransactions(params: {
  entryType?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<{ items: DropshipperWalletTransaction[]; total: number; page: number; pages: number }> {
  const qs = new URLSearchParams();
  if (params.entryType) qs.set("entry_type", params.entryType);
  if (params.page) qs.set("page", String(params.page));
  if (params.pageSize) qs.set("page_size", String(params.pageSize));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const raw = await bffJson<Record<string, unknown>>(`wallet/transactions${suffix}`);
  const rows = Array.isArray(raw.items) ? raw.items : [];
  return {
    items: rows.map((r) => {
      const tx = r as Record<string, unknown>;
      return {
        id: String(tx.id ?? ""),
        orderId: typeof tx.order_id === "string" ? tx.order_id : null,
        orderNumber: typeof tx.order_number === "string" ? tx.order_number : null,
        payoutId: typeof tx.payout_id === "string" ? tx.payout_id : null,
        topupId: typeof tx.topup_id === "string" ? tx.topup_id : null,
        entryType: (tx.entry_type as WalletEntryType) ?? "credit_pending",
        amount: Number(tx.amount ?? 0),
        balanceBucket: (tx.balance_bucket as "pending" | "available" | "locked") ?? "available",
        runningBalance: typeof tx.running_balance === "number" ? tx.running_balance : null,
        unlockAt: typeof tx.unlock_at === "string" ? tx.unlock_at : null,
        unlockedAt: typeof tx.unlocked_at === "string" ? tx.unlocked_at : null,
        note: String(tx.note ?? ""),
        createdAt: String(tx.created_at ?? ""),
      };
    }),
    total: Number(raw.total ?? rows.length),
    page: Number(raw.page ?? 1),
    pages: Number(raw.pages ?? 1),
  };
}

export async function getDropshipperWalletOrderBreakdown(
  txId: string,
): Promise<WalletOrderBreakdown> {
  const raw = await bffJson<Record<string, unknown>>(
    `wallet/transactions/${encodeURIComponent(txId)}/order-breakdown`,
  );
  return {
    transactionId: String(raw.transaction_id ?? txId),
    orderId: String(raw.order_id ?? ""),
    orderNumber: String(raw.order_number ?? ""),
    orderStatus: String(raw.order_status ?? ""),
    sellingSubtotal: Number(raw.selling_subtotal ?? 0),
    wholesaleSubtotal: Number(raw.wholesale_subtotal ?? 0),
    shipping: Number(raw.shipping ?? 0),
    platformFee: Number(raw.platform_fee ?? 0),
    packagingFee: Number(raw.packaging_fee ?? 0),
    netProfit: Number(raw.net_profit ?? 0),
    deliveredAt: typeof raw.delivered_at === "string" ? raw.delivered_at : null,
    returnedAt: typeof raw.returned_at === "string" ? raw.returned_at : null,
    createdAt: String(raw.created_at ?? ""),
  };
}

export function getDropshipperWalletStatementXlsxUrl(params?: {
  dateFrom?: string;
  dateTo?: string;
}): string {
  const qs = new URLSearchParams();
  if (params?.dateFrom) qs.set("date_from", params.dateFrom);
  if (params?.dateTo) qs.set("date_to", params.dateTo);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return `/api/dropshipper/wallet/statement.xlsx${suffix}`;
}

export async function createDropshipperPayout(input: {
  amount: number;
  payoutMethod?: PayoutMethod;
  payoutAccountNumber?: string;
  payoutAccountName?: string;
  bankName?: string | null;
  bankBranch?: string | null;
  idempotencyKey?: string;
}): Promise<DropshipperPayout> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (input.idempotencyKey) {
    headers["Idempotency-Key"] = input.idempotencyKey;
  }
  const raw = await bffJson<Record<string, unknown>>("payouts", {
    method: "POST",
    headers,
    body: JSON.stringify({
      amount: input.amount,
      ...(input.payoutMethod ? { payout_method: input.payoutMethod } : {}),
      ...(input.payoutAccountNumber ? { payout_account_number: input.payoutAccountNumber } : {}),
      ...(input.payoutAccountName ? { payout_account_name: input.payoutAccountName } : {}),
      ...(input.bankName !== undefined ? { bank_name: input.bankName } : {}),
      ...(input.bankBranch !== undefined ? { bank_branch: input.bankBranch } : {}),
      ...(input.idempotencyKey ? { idempotency_key: input.idempotencyKey } : {}),
    }),
  });
  return mapPayoutRow(raw);
}

export async function cancelDropshipperPayout(
  payoutId: string,
  reason = "Cancelled by partner before cutoff",
): Promise<DropshipperPayout> {
  const raw = await bffJson<Record<string, unknown>>(
    `payouts/${encodeURIComponent(payoutId)}/cancel`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    },
  );
  return mapPayoutRow(raw);
}

export async function listDropshipperPayouts(page = 1): Promise<{
  items: DropshipperPayout[];
  total: number;
  page: number;
  pages: number;
}> {
  const raw = await bffJson<Record<string, unknown>>(`payouts?page=${page}&page_size=20`);
  const rows = Array.isArray(raw.items) ? raw.items : [];
  return {
    items: rows.map((r) => mapPayoutRow(r as Record<string, unknown>)),
    total: Number(raw.total ?? rows.length),
    page: Number(raw.page ?? 1),
    pages: Number(raw.pages ?? 1),
  };
}

export async function createDropshipperTopup(input: {
  amount: number;
  paymentMethod: string;
  senderNumber: string;
  transactionId: string;
  idempotencyKey?: string;
}): Promise<DropshipperTopup> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const trimmedKey = input.idempotencyKey?.trim();
  if (trimmedKey) {
    headers["Idempotency-Key"] = trimmedKey;
  }
  const raw = await bffJson<Record<string, unknown>>("topups", {
    method: "POST",
    headers,
    body: JSON.stringify({
      amount: input.amount,
      payment_method: input.paymentMethod,
      sender_number: input.senderNumber,
      transaction_id: input.transactionId,
    }),
  });
  return {
    id: String(raw.id ?? ""),
    amount: Number(raw.amount ?? 0),
    paymentMethod: String(raw.payment_method ?? ""),
    senderNumber: String(raw.sender_number ?? ""),
    transactionId: String(raw.transaction_id ?? ""),
    status: (raw.status as "pending" | "approved" | "rejected") ?? "pending",
    adminNote: String(raw.admin_note ?? ""),
    processedAt: typeof raw.processed_at === "string" ? raw.processed_at : null,
    createdAt: String(raw.created_at ?? ""),
  };
}

export async function listDropshipperTopups(page = 1): Promise<{
  items: DropshipperTopup[];
  total: number;
  page: number;
  pages: number;
}> {
  const raw = await bffJson<Record<string, unknown>>(`topups?page=${page}&page_size=20`);
  const rows = Array.isArray(raw.items) ? raw.items : [];
  return {
    items: rows.map((r) => {
      const t = r as Record<string, unknown>;
      return {
        id: String(t.id ?? ""),
        amount: Number(t.amount ?? 0),
        paymentMethod: String(t.payment_method ?? ""),
        senderNumber: String(t.sender_number ?? ""),
        transactionId: String(t.transaction_id ?? ""),
        status: (t.status as "pending" | "approved" | "rejected") ?? "pending",
        adminNote: String(t.admin_note ?? ""),
        processedAt: typeof t.processed_at === "string" ? t.processed_at : null,
        createdAt: String(t.created_at ?? ""),
      };
    }),
    total: Number(raw.total ?? rows.length),
    page: Number(raw.page ?? 1),
    pages: Number(raw.pages ?? 1),
  };
}

export type PartnerNotificationCategory =
  | "order_updates"
  | "incomplete_checkouts"
  | "store_updates"
  | "money_payouts"
  | "account_security";

export type PartnerNotificationPrefItem = {
  category: PartnerNotificationCategory;
  inApp: boolean;
  push: boolean;
  email: boolean;
  locked: boolean;
};

export function mapPartnerNotificationPrefs(
  raw: Record<string, unknown>,
): PartnerNotificationPrefItem[] {
  const rows = Array.isArray(raw.items) ? raw.items : [];
  return rows.map((entry) => {
    const r = entry as Record<string, unknown>;
    return {
      category: String(r.category ?? "order_updates") as PartnerNotificationCategory,
      inApp: Boolean(r.in_app),
      push: Boolean(r.push),
      email: Boolean(r.email),
      locked: Boolean(r.locked),
    };
  });
}

export async function getPartnerNotificationPreferences(): Promise<
  PartnerNotificationPrefItem[]
> {
  const raw = await bffJson<Record<string, unknown>>("notification-preferences");
  return mapPartnerNotificationPrefs(raw);
}

export async function updatePartnerNotificationPreferences(
  items: Array<{
    category: PartnerNotificationCategory;
    inApp?: boolean;
    push?: boolean;
  }>,
): Promise<PartnerNotificationPrefItem[]> {
  const raw = await bffJson<Record<string, unknown>>("notification-preferences", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: items.map((item) => ({
        category: item.category,
        ...(item.inApp !== undefined ? { in_app: item.inApp } : {}),
        ...(item.push !== undefined ? { push: item.push } : {}),
      })),
    }),
  });
  return mapPartnerNotificationPrefs(raw);
}

export type PartnerOrderTrackingLink = {
  orderNumber: string;
  trackingUrl: string;
  messageBn: string;
  whatsappUrl: string;
};

export async function getDropshipOrderTrackingLink(
  orderNumber: string,
): Promise<PartnerOrderTrackingLink> {
  const raw = await bffJson<Record<string, unknown>>(
    `orders/${encodeURIComponent(orderNumber)}/tracking-link`,
  );
  return {
    orderNumber: String(raw.order_number ?? orderNumber),
    trackingUrl: String(raw.tracking_url ?? ""),
    messageBn: String(raw.message_bn ?? ""),
    whatsappUrl: String(raw.whatsapp_url ?? ""),
  };
}

export async function getDropshipperPrintData(
  ids: string[],
): Promise<{ orders: import("@/lib/admin/print-sheet").PrintOrder[]; missing: string[] }> {
  const { printOrderFromApi } = await import("@/lib/admin/print-sheet");
  const raw = await bffJson<Record<string, unknown>>("orders/print-data", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  });
  const rows = Array.isArray(raw.orders) ? raw.orders : [];
  const missing = Array.isArray(raw.missing) ? raw.missing.map((id) => String(id)) : [];
  return {
    orders: rows.map((row) => printOrderFromApi(row as Record<string, unknown>)),
    missing,
  };
}
