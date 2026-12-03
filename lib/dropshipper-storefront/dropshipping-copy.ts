import {
  DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS,
  type PublicDropshippingSettings,
} from "@/lib/mart-api/dropshipper-hybrid";

const METHOD_LABELS: Record<string, string> = {
  bkash: "bKash",
  nagad: "Nagad",
  rocket: "Rocket",
  bank: "Bank",
};

export function formatPayoutMethods(methods: readonly string[]): string {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const raw of methods) {
    const key = raw.trim().toLowerCase();
    const label = METHOD_LABELS[key];
    if (label && !seen.has(label)) {
      seen.add(label);
      labels.push(label);
    }
  }
  return labels.length > 0 ? labels.join(", ") : "bKash, Nagad, Bank";
}

export function formatUnlockWindow(unlockDays: number): string {
  if (unlockDays <= 0) return "after delivery reconciliation";
  return unlockDays === 1 ? "1 day after delivery" : `${unlockDays} days after delivery`;
}

export type HonestDropshippingCopy = {
  metaTitle: string;
  metaDescription: string;
  heroDescription: string;
  payoutMethodsLabel: string;
  unlockWindowLabel: string;
  minWithdrawalLabel: string;
  registrationLabel: string;
  whiteLabelSummary: string;
  steps: Array<{
    step: string;
    title: string;
    desc: string;
  }>;
  highlights: Array<{
    key: "whitelabel" | "storefront" | "tracking" | "payouts";
    label: string;
    sub: string;
  }>;
  pricingSubtitle: string;
  faqs: Array<{ q: string; a: string }>;
  bottomCtaSubtitle: string;
};

/**
 * Builds truthful public dropshipping copy strictly from live server settings
 * (`payout_unlock_days`, `min_withdrawal_amount`, `registration_fee`,
 * `require_cod_reconciled`, `payout_methods`).
 */
export function buildDropshippingCopy(
  input: PublicDropshippingSettings = DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS,
): HonestDropshippingCopy {
  const unlockDays = Math.max(0, Math.floor(input.payout_unlock_days));
  const minWithdrawal = Math.max(0, Math.floor(input.min_withdrawal_amount));
  const registrationFee = Math.max(0, Math.floor(input.registration_fee));
  const payoutMethodsLabel = formatPayoutMethods(input.payout_methods);
  const unlockWindowLabel = formatUnlockWindow(unlockDays);
  const minWithdrawalLabel = `৳${minWithdrawal.toLocaleString("en-US")}`;
  const registrationLabel =
    registrationFee === 0
      ? "৳0 registration fee"
      : `৳${registrationFee.toLocaleString("en-US")} registration fee`;
  const codClause = input.require_cod_reconciled
    ? " and courier COD reconciliation"
    : "";
  const whiteLabelSummary =
    "Your shop name and helpline phone printed on the customer invoice and courier shipping label.";

  return {
    metaTitle: "Dropshipping in Bangladesh — Free Website & ৳0 Inventory Risk",
    metaDescription: `Start an electronics & gadgets dropshipping store in Bangladesh with ${registrationLabel}. Verified wholesale stock, shop name on invoice & shipping label, Meta Pixel/CAPI tracking, and manual ${payoutMethodsLabel} payouts (min ${minWithdrawalLabel}, unlocks ${unlockWindowLabel}).`,
    heroDescription: `Apply with your shop details and NID KYC for admin approval, then sell Implesia Mart's verified electronics & gadgets wholesale catalog alongside your own products. Ship COD nationwide with your shop name on the invoice and shipping label, and request manual payouts to ${payoutMethodsLabel} once profit unlocks (${unlockWindowLabel}, min ${minWithdrawalLabel}).`,
    payoutMethodsLabel,
    unlockWindowLabel,
    minWithdrawalLabel,
    registrationLabel,
    whiteLabelSummary,
    steps: [
      {
        step: "01",
        title: "Apply With KYC & Get Admin Approval",
        desc: `Submit your shop details, payout account, and NID for KYC verification (${registrationLabel}). Once approved by our admin team, activate your storefront URL.`,
      },
      {
        step: "02",
        title: "Import Electronics & Set Your Margin",
        desc: "Pick verified electronics, gadgets, and accessories from Implesia's warehouse—or list your own external products.",
      },
      {
        step: "03",
        title: "Market & Confirm Customer Orders",
        desc: "Run Meta/TikTok ads with built-in Pixel & CAPI. Verify buyers with Steadfast Fraud Check before dispatch.",
      },
      {
        step: "04",
        title: "We Fulfill, Profit Unlocks & You Withdraw",
        desc: `We ship with your shop name on the invoice and courier label. Profit unlocks ${unlockWindowLabel}${codClause}; request manual payout to ${payoutMethodsLabel} from ${minWithdrawalLabel}.`,
      },
    ],
    highlights: [
      {
        key: "whitelabel",
        label: "White-Label Dispatch",
        sub: "Shop name on invoice & label",
      },
      {
        key: "storefront",
        label: "Free Storefront",
        sub: "3 themes + landing funnels",
      },
      {
        key: "tracking",
        label: "Meta Pixel + CAPI",
        sub: "Server-side ad tracking",
      },
      {
        key: "payouts",
        label: `Min ${minWithdrawalLabel} Payout`,
        sub: `Manual ${payoutMethodsLabel} · ${unlockDays}d unlock`,
      },
    ],
    pricingSubtitle: `Every plan includes your branded storefront, verified electronics wholesale catalog, your shop name on invoice & shipping label, and manual payouts to ${payoutMethodsLabel} (min ${minWithdrawalLabel}, unlocks ${unlockWindowLabel}).`,
    faqs: [
      {
        q: "How do I start dropshipping with Implesia Mart?",
        a: `Submit an application with your shop details, payout details, and NID KYC (${registrationLabel} on the Starter Free plan). After our admin team reviews and approves your KYC, you can import products, publish your storefront, and place orders without buying inventory upfront.`,
      },
      {
        q: "Will my customers see Implesia Mart's name on the invoice or shipping label?",
        a: "No. Orders ship with your shop name and helpline phone printed on the customer invoice and courier shipping label, and customer status links stay on your storefront URL.",
      },
      {
        q: "Can I also sell my own products alongside Implesia Mart wholesale products?",
        a: "Yes. Our Hybrid engine lets you list your own external products on your storefront and manage both Implesia-fulfilled and self-fulfilled orders from one dashboard.",
      },
      {
        q: "How and when do I receive my profit payouts?",
        a: `After Steadfast delivers your COD order, your profit is credited to your pending wallet and unlocks ${unlockWindowLabel}${codClause}. Once your available balance reaches ${minWithdrawalLabel}, you can submit a withdrawal request and our team sends a manual payout to your ${payoutMethodsLabel} account.`,
      },
      {
        q: "What happens if my paid Growth or Business plan expires?",
        a: "We never lock your account or freeze your payouts. You get expiry reminders and a 3-day grace period, followed by a soft downgrade to the Free Starter plan while your products, orders, and wallet balance stay safe.",
      },
    ],
    bottomCtaSubtitle: `No inventory upfront (${registrationLabel}). KYC + admin approval required. Manual payouts to ${payoutMethodsLabel} from ${minWithdrawalLabel}.`,
  };
}
