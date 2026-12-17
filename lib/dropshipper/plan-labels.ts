/**
 * Customer-facing plan names. Lock badges and launch banners use the live
 * plan names (Growth and Business). The Business card badge is "Best value".
 * Pricing cards do not advertise Priority Support or an Own Courier API, and
 * white-label copy is limited to the shop name and logo on the invoice and parcel.
 */

export const BUSINESS_HIGHLIGHT_BADGE = "Best value";
export const GROWTH_HIGHLIGHT_BADGE = "Most Popular";

/** Plans whose `allow_ad_profit_analytics` flag is on. */
export const AD_PROFIT_ANALYTICS_PLAN_LABEL = "Growth & Business";

export const TEMPLATE_LOCK_LABEL = AD_PROFIT_ANALYTICS_PLAN_LABEL;

export const LAUNCH_FEATURES_HEADING =
  "Growth & Business features unlocked free during launch!";
export const LAUNCH_OFFER_ACTIVE =
  "Launch Offer Active — Growth & Business features are free!";
export const LAUNCH_OFFER_ENDING =
  "Launch Offer Ending Soon — Growth & Business features are still active";

export const ANALYTICS_LOCK_TITLE =
  "Ad-Spend & True Net Profit Tracking is on Growth & Business";

/** Live today: branded invoice and parcel, not a full white-label platform. */
export const BUSINESS_WHITE_LABEL_COPY = "Shop name & logo on invoice and parcel";

const LEGACY_PRO_LABELS = new Set(["pro", "pro plan", "pro feature"]);

export function isLegacyProLabel(label: string): boolean {
  const normalized = label.trim().toLowerCase().replace(/\s+/g, " ");
  if (!normalized) return false;
  if (LEGACY_PRO_LABELS.has(normalized)) return true;
  return normalized.includes("pro feature") || normalized.includes("all pro features");
}

export function planHighlightBadge(plan: {
  slug: string;
  highlight_badge?: string | null;
}): string | null {
  if (plan.slug === "business") return BUSINESS_HIGHLIGHT_BADGE;
  const raw = plan.highlight_badge?.trim() ?? "";
  if (raw && !isLegacyProLabel(raw)) return raw;
  if (plan.slug === "growth") return GROWTH_HIGHLIGHT_BADGE;
  return null;
}

/** Analytics logging is locked unless the plan sets `allow_ad_profit_analytics`. */
export function isAdProfitAnalyticsLocked(
  plan: { allow_ad_profit_analytics?: boolean } | null | undefined,
): boolean {
  return !plan?.allow_ad_profit_analytics;
}

const DISALLOWED_COURIER_API_EN = /own\s+courier\s+api/i;
const DISALLOWED_COURIER_API_BN = /নিজস্ব\s+কুরিয়ার\s*api/i;

/**
 * Partner-facing plan description sanitizer (BN & EN).
 * Ensures legacy DB-seeded Business descriptions never advertise "Own Courier API"
 * / "নিজস্ব কুরিয়ার API" on /dropshipper/billing or /dropshipping cards.
 */
export function sanitizePartnerPlanDescription(
  plan: { slug?: string; description?: string | null; description_bn?: string | null },
  lang: "bn" | "en",
): string {
  const raw =
    lang === "bn" && plan.description_bn?.trim()
      ? plan.description_bn.trim()
      : (plan.description ?? "").trim();
  if (!raw) return "";
  if (DISALLOWED_COURIER_API_EN.test(raw) || DISALLOWED_COURIER_API_BN.test(raw)) {
    if (lang === "bn") {
      return "আনলিমিটেড এক্সটার্নাল প্রোডাক্ট, কাস্টম ডোমেইন এবং ইনভয়েস ও পার্সেলে শপের নাম ও লোগো।";
    }
    return "Unlimited external products, custom domain, and shop name & logo on invoice and parcel.";
  }
  return raw;
}

