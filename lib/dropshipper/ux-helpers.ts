/**
 * Shared pure helpers for QA Phase 6 (Dropshipper UX & Onboarding).
 * Kept dependency-free so node:test can import and test every rule directly.
 */

export interface StartFreeAuthState {
  isAuthenticated: boolean;
  dropshipperStatus: string | null;
}

/** UX-04: Route Start Free CTA by auth & dropshipper status. */
export function resolveStartFreeHref(
  auth: StartFreeAuthState,
  planSlug?: string | null,
): string {
  const applyTarget = planSlug
    ? `/dropshipper/apply?plan=${encodeURIComponent(planSlug)}`
    : "/dropshipper/apply";
  if (!auth.isAuthenticated) {
    return `/register?intent=dropshipper&next=${encodeURIComponent(applyTarget)}`;
  }
  if (auth.dropshipperStatus === "approved") {
    return "/dropshipper";
  }
  return applyTarget;
}

export interface HeaderDropshipperLink {
  href: string;
  label: string;
  kind: "dashboard" | "pending" | "apply";
}

/** UX-05: Header dropshipper link state by live dropshipperStatus. */
export function resolveHeaderDropshipperLink(
  dropshipperStatus: string | null | undefined,
): HeaderDropshipperLink {
  if (dropshipperStatus === "approved") {
    return {
      href: "/dropshipper",
      label: "Dropshipper Dashboard",
      kind: "dashboard",
    };
  }
  if (dropshipperStatus === "pending") {
    return {
      href: "/dropshipper/apply",
      label: "Application pending",
      kind: "pending",
    };
  }
  return {
    href: "/dropshipper/apply",
    label: "Become a Dropshipper",
    kind: "apply",
  };
}

/** UX-03: Apply step machine — never submit before reaching step 3. */
export function resolveApplyFormSubmit(step: 1 | 2 | 3): {
  allowSubmit: boolean;
  nextStep: 1 | 2 | 3;
} {
  if (step === 1) return { allowSubmit: false, nextStep: 2 };
  if (step === 2) return { allowSubmit: false, nextStep: 3 };
  return { allowSubmit: true, nextStep: 3 };
}

const VALID_PAYOUT_METHODS = new Set(["bkash", "nagad", "rocket", "bank"]);
const BD_MFS_PHONE_RE = /^(?:\+?880|880)?01[3-9]\d{8}$/;

export function validateDropshipperPayoutStep(input: {
  payoutMethod: string;
  payoutAccountNumber: string;
  payoutAccountName: string;
  bankName?: string;
  locale?: "bn" | "en";
}): string | null {
  const isBn = (input.locale ?? "bn") === "bn";
  const method = input.payoutMethod.trim().toLowerCase();
  if (!VALID_PAYOUT_METHODS.has(method)) {
    return isBn
      ? "অনুগ্রহ করে একটি পেআউট পদ্ধতি (bKash, Nagad, Rocket বা Bank) বেছে নিন।"
      : "Please choose a payout method (bKash, Nagad, Rocket, or Bank).";
  }

  const acct = input.payoutAccountNumber.trim();
  if (!acct) {
    return isBn
      ? "পেআউট অ্যাকাউন্ট নম্বর লিখুন।"
      : "Please enter your payout account number.";
  }

  if (method === "bank") {
    if (acct.length < 6) {
      return isBn
        ? "ব্যাংক অ্যাকাউন্ট নম্বর কমপক্ষে ৬ অক্ষরের হতে হবে।"
        : "Bank account number must be at least 6 characters.";
    }
    if ((input.bankName ?? "").trim().length < 2) {
      return isBn
        ? "ব্যাংকের নাম লিখুন।"
        : "Please enter your bank name.";
    }
  } else {
    const cleanedPhone = acct.replace(/[\s\-().]/g, "");
    if (!BD_MFS_PHONE_RE.test(cleanedPhone)) {
      return isBn
        ? "সঠিক ১১ সংখ্যার মোবাইল ফিন্যান্সিয়াল নম্বর দিন (যেমন 017XXXXXXXX)।"
        : "Please enter a valid 11-digit mobile wallet number (e.g. 017XXXXXXXX).";
    }
  }

  if (input.payoutAccountName.trim().length < 2) {
    return isBn
      ? "অ্যাকাউন্ট হোল্ডারের পূর্ণ নাম লিখুন।"
      : "Please enter the account holder's full name.";
  }

  return null;
}

export const DROPSHIPPER_STATUS_REALTIME_EVENTS = [
  "dropshipper.status_changed",
  "notification.created",
] as const;

export function isDropshipperStatusRealtimeEvent(envelope: {
  type: string;
  data?: Record<string, unknown>;
}): boolean {
  if (envelope.type === "dropshipper.status_changed") return true;
  if (envelope.type !== "notification.created") return false;
  const data = envelope.data;
  if (!data || typeof data !== "object") return false;
  const notifType = typeof data.type === "string" ? data.type.toLowerCase() : "";
  if (notifType.includes("dropshipper")) return true;
  const title = typeof data.title === "string" ? data.title.toLowerCase() : "";
  return (
    title.includes("dropshipper application") ||
    title.includes("ড্রপশিপার আবেদন")
  );
}

export interface IncompleteOrderPrefillItem {
  sourceType: "implesia" | "external";
  productId: string;
  variantId?: string | null;
  title: string;
  quantity: number;
  unitPrice: number;
}

export interface IncompleteOrderPrefill {
  incompleteOrderId: string;
  customerName: string;
  phone: string;
  district: string;
  area: string;
  address: string;
  items: IncompleteOrderPrefillItem[];
}

/** UX-06: Map an incomplete checkout record into New Order prefill state. */
export function mapIncompleteOrderToNewOrderPrefill(record: {
  id: string;
  customer_name?: string | null;
  phone?: string | null;
  district?: string | null;
  area?: string | null;
  address?: string | null;
  items_json?: Array<Record<string, unknown>> | null;
}): IncompleteOrderPrefill {
  const rawItems = Array.isArray(record.items_json) ? record.items_json : [];
  const items: IncompleteOrderPrefillItem[] = [];
  for (const raw of rawItems) {
    const productId = typeof raw.product_id === "string" ? raw.product_id.trim() : "";
    if (!productId) continue;
    const src = raw.source_type === "external" ? "external" : "implesia";
    const qty = Math.max(1, Math.floor(Number(raw.quantity) || 1));
    const unitPrice = Math.max(0, Math.round(Number(raw.unit_price ?? raw.selling_price ?? 0) || 0));
    const title = typeof raw.title === "string" ? raw.title : "";
    const variantId =
      typeof raw.variant_id === "string" && raw.variant_id.trim()
        ? raw.variant_id.trim()
        : null;
    items.push({
      sourceType: src,
      productId,
      variantId,
      title,
      quantity: qty,
      unitPrice,
    });
  }
  return {
    incompleteOrderId: record.id,
    customerName: record.customer_name || "",
    phone: record.phone || "",
    district: record.district || "Dhaka",
    area: record.area || "",
    address: record.address || "",
    items,
  };
}

export interface IncompleteSidebarBadgeState {
  locked: boolean;
  label: string | null;
  count: number;
}

/** UX-07: Sidebar badge for Incomplete Orders — lock + Growth on locked plans. */
export function getIncompleteSidebarBadge(
  allowIncompleteRecovery: boolean,
  openCount: number,
): IncompleteSidebarBadgeState {
  if (!allowIncompleteRecovery) {
    return { locked: true, label: "Growth", count: 0 };
  }
  const safeCount = Math.max(0, Math.floor(openCount || 0));
  return {
    locked: false,
    label: safeCount > 0 ? String(safeCount) : null,
    count: safeCount,
  };
}

export interface DomainStatusPresentation {
  kind: "active" | "suspended" | "failed" | "pending_dns" | "verifying" | "securing_ssl";
  labelEn: string;
  labelBn: string;
  cls: string;
  dnsVerified: boolean;
}

/**
 * UX-10: Domain status mapping — NEVER show "Securing (SSL)" before DNS is verified.
 * Checks pending_dns / verifying BEFORE ssl_status so Cloudflare's initial
 * ssl_status="pending_validation" does not mask missing DNS records.
 */
export function getDomainStatusPresentation(item: {
  status: string;
  ssl_status: string;
}): DomainStatusPresentation {
  if (item.status === "active" && item.ssl_status === "active") {
    return {
      kind: "active",
      labelBn: "লাইভ (HTTPS)",
      labelEn: "Live (HTTPS)",
      cls: "bg-emerald-100 text-emerald-800 border-emerald-200",
      dnsVerified: true,
    };
  }
  if (item.status === "suspended") {
    return {
      kind: "suspended",
      labelBn: "স্থগিত (প্ল্যান ডাউনগ্রেড)",
      labelEn: "Suspended",
      cls: "bg-rose-100 text-rose-800 border-rose-200",
      dnsVerified: false,
    };
  }
  if (item.status === "failed" || item.ssl_status === "failed") {
    return {
      kind: "failed",
      labelBn: "ব্যর্থ — আবার চেষ্টা করুন",
      labelEn: "Failed — retry",
      cls: "bg-rose-100 text-rose-800 border-rose-200",
      dnsVerified: false,
    };
  }
  if (item.status === "pending_dns") {
    return {
      kind: "pending_dns",
      labelBn: "DNS পাওয়া যায়নি — এই রেকর্ডগুলো যোগ করুন",
      labelEn: "DNS not found — add these records",
      cls: "bg-amber-100 text-amber-800 border-amber-200",
      dnsVerified: false,
    };
  }
  if (item.status === "verifying") {
    return {
      kind: "verifying",
      labelBn: "DNS যাচাই হচ্ছে",
      labelEn: "Verifying DNS",
      cls: "bg-amber-100 text-amber-800 border-amber-200",
      dnsVerified: false,
    };
  }
  // Only after status === "active" (DNS verified) while SSL is still provisioning
  return {
    kind: "securing_ssl",
    labelBn: "SSL প্রস্তুত হচ্ছে",
    labelEn: "Securing (SSL)",
    cls: "bg-sky-100 text-sky-800 border-sky-200",
    dnsVerified: true,
  };
}

export interface ExternalProductValidationInput {
  title: string;
  price: string | number;
  compareAtPrice?: string | number;
  costPrice?: string | number;
  stock: string | number;
  weightGrams?: string | number;
  sku?: string;
  description?: string;
}

/** UX-14: Client-side validation mirroring backend ExternalProductCreate schema. */
export function validateExternalProductForm(
  input: ExternalProductValidationInput,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const title = (input.title || "").trim();
  if (title.length < 2) {
    errors.title = "Product title must be at least 2 characters.";
  } else if (title.length > 200) {
    errors.title = "Product title must be 200 characters or fewer.";
  }

  const priceNum = Number(input.price);
  if (!Number.isFinite(priceNum) || priceNum < 1) {
    errors.price = "Selling price must be at least ৳1.";
  } else if (priceNum > 10_000_000) {
    errors.price = "Selling price cannot exceed ৳10,000,000.";
  }

  if (input.compareAtPrice !== undefined && String(input.compareAtPrice).trim() !== "") {
    const cmp = Number(input.compareAtPrice);
    if (!Number.isFinite(cmp) || cmp < 0 || cmp > 10_000_000) {
      errors.compare_at_price = "Compare-at price must be between 0 and 10,000,000.";
    }
  }

  if (input.costPrice !== undefined && String(input.costPrice).trim() !== "") {
    const cost = Number(input.costPrice);
    if (!Number.isFinite(cost) || cost < 0 || cost > 10_000_000) {
      errors.cost_price = "Cost price must be between 0 and 10,000,000.";
    }
  }

  const stockNum = Number(input.stock);
  if (!Number.isFinite(stockNum) || stockNum < 0 || !Number.isInteger(stockNum)) {
    errors.stock = "Stock must be a whole number of 0 or more.";
  } else if (stockNum > 1_000_000) {
    errors.stock = "Stock cannot exceed 1,000,000.";
  }

  if (input.weightGrams !== undefined && String(input.weightGrams).trim() !== "") {
    const w = Number(input.weightGrams);
    if (!Number.isFinite(w) || w < 0 || w > 100_000) {
      errors.weight_grams = "Weight must be between 0 and 100,000 grams.";
    }
  }

  if (input.sku && input.sku.trim().length > 64) {
    errors.sku = "SKU must be 64 characters or fewer.";
  }

  if (input.description && input.description.length > 8000) {
    errors.description = "Description must be 8,000 characters or fewer.";
  }

  return errors;
}

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function validateProductImageFile(file: { type: string; size: number }): string | null {
  if (file.type && !ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    return "Image must be a JPEG, PNG, or WEBP file.";
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return "Image must be 5 MB or smaller.";
  }
  return null;
}

/** UX-01: Catalog display pricing helper using backend breakdown with safe fallback. */
export function getCatalogDisplayPricing(product: {
  dropshipPrice: number;
  suggestedRetailPrice: number;
  defaultSellingPrice?: number;
  estimatedProfit?: number;
  estimatedFees?: number;
  suggestedRetailBelowWholesale?: boolean;
}): {
  sellingPrice: number;
  estimatedProfit: number;
  estimatedFees: number;
  belowWholesale: boolean;
} {
  const belowWholesale =
    product.suggestedRetailBelowWholesale ??
    product.suggestedRetailPrice < product.dropshipPrice;
  if (product.defaultSellingPrice && product.defaultSellingPrice > 0) {
    return {
      sellingPrice: product.defaultSellingPrice,
      estimatedProfit: Math.max(0, product.estimatedProfit ?? 0),
      estimatedFees: Math.max(0, product.estimatedFees ?? 0),
      belowWholesale,
    };
  }
  const fallbackSell =
    product.suggestedRetailPrice > product.dropshipPrice
      ? product.suggestedRetailPrice
      : Math.round(product.dropshipPrice * 1.2);
  return {
    sellingPrice: fallbackSell,
    estimatedProfit: Math.max(0, fallbackSell - product.dropshipPrice),
    estimatedFees: 0,
    belowWholesale,
  };
}
