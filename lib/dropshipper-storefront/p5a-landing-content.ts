import type {
  DropshipperPlan,
  PublicCatalogPreviewItem,
  PublicDropshippingSettings,
} from "@/lib/mart-api/dropshipper-hybrid";

export type LandingLang = "bn" | "en";

export type PlanDisplayPrice = {
  isFree: boolean;
  isTbd: boolean;
  label: string;
  subLabel: string;
};

/**
 * Computes honest display price for a plan, respecting launch mode and TBD flags.
 * Starter / ৳0 plans always show Free; paid plans marked `is_price_tbd` or when
 * `launch_mode_enabled` is active and price is 0 show "TBD" cleanly.
 */
export function formatPlanDisplayPrice(
  plan: DropshipperPlan,
  cycle: "monthly" | "yearly",
  settings: PublicDropshippingSettings,
  lang: LandingLang,
): PlanDisplayPrice {
  const rawPrice = cycle === "yearly" ? plan.yearly_price : plan.monthly_price;
  const cycleTbd = cycle === "yearly" ? plan.yearly_price_tbd : plan.monthly_price_tbd;
  const isStarterFree =
    plan.slug === "starter" && rawPrice === 0 && !plan.is_price_tbd && !cycleTbd;

  if (isStarterFree) {
    return {
      isFree: true,
      isTbd: false,
      label: "৳0",
      subLabel: lang === "bn" ? "/ চিরকাল ফ্রি" : "/ forever free",
    };
  }

  if (
    rawPrice === null ||
    rawPrice === undefined ||
    plan.is_price_tbd ||
    cycleTbd ||
    (settings.launch_mode_enabled && rawPrice === 0)
  ) {
    return {
      isFree: false,
      isTbd: true,
      label: lang === "bn" ? "শীঘ্রই ঘোষণা" : "Price TBD",
      subLabel: lang === "bn" ? "লঞ্চ পিরিয়ডে ঘোষণা হবে" : "Announced after launch",
    };
  }

  if (rawPrice === 0) {
    return {
      isFree: true,
      isTbd: false,
      label: "৳0",
      subLabel: lang === "bn" ? "/ ফ্রি" : "/ free",
    };
  }

  return {
    isFree: false,
    isTbd: false,
    label: `৳${rawPrice.toLocaleString("en-US")}`,
    subLabel:
      cycle === "yearly"
        ? lang === "bn"
          ? "/ বছর"
          : "/ year"
        : lang === "bn"
          ? "/ মাস"
          : "/ month",
  };
}

export type EarningsEstimate = {
  perOrderMin: number;
  perOrderMax: number;
  monthlyMin: number;
  monthlyMax: number;
};

/**
 * Estimates partner profit from a public product preview (or admin example),
 * user-chosen selling price, and monthly delivered orders.
 * Never uses or exposes wholesale cost — adjusts linearly from the safe preview band.
 */
export function estimateDropshipEarnings(args: {
  referenceRetailPrice: number;
  referenceProfitMin: number;
  referenceProfitMax: number;
  sellingPrice: number;
  ordersPerMonth: number;
}): EarningsEstimate {
  const safeOrders = Math.max(0, Math.min(10000, Math.round(args.ordersPerMonth || 0)));
  const delta = Math.round((args.sellingPrice || 0) - (args.referenceRetailPrice || 0));
  const perOrderMin = Math.max(0, Math.round(args.referenceProfitMin + delta));
  const perOrderMax = Math.max(perOrderMin, Math.round(args.referenceProfitMax + delta));
  return {
    perOrderMin,
    perOrderMax,
    monthlyMin: perOrderMin * safeOrders,
    monthlyMax: perOrderMax * safeOrders,
  };
}

export function buildCatalogPreviewFallback(
  settings: PublicDropshippingSettings,
  lang: LandingLang,
): PublicCatalogPreviewItem {
  return {
    id: "example",
    title:
      lang === "bn"
        ? settings.calc_example_title_bn || "ওয়্যারলেস ইয়ারবাডস / স্মার্টওয়াচ"
        : settings.calc_example_title_en || "Wireless Earbuds / Smartwatch",
    image: null,
    retail_price: settings.calc_example_retail_price ?? 1290,
    estimated_profit_min: settings.calc_example_profit_min ?? 220,
    estimated_profit_max: settings.calc_example_profit_max ?? 350,
  };
}

export type LandingFaqItem = {
  q: string;
  a: string;
};

export function getDropshippingFaqs(
  settings: PublicDropshippingSettings,
  lang: LandingLang,
): LandingFaqItem[] {
  const unlockDays = settings.payout_unlock_days;
  const minWithdraw = settings.min_withdrawal_amount.toLocaleString("en-US");
  const reviewTime =
    lang === "bn"
      ? settings.approval_review_time_bn || "২৪–৪৮ ঘণ্টার মধ্যে অ্যাডমিন যাচাই"
      : settings.approval_review_time_en || "Admin review within 24–48 hours";
  const rtoTextBn =
    settings.rto_charge_mode === "fixed"
      ? `প্রতিটি রিটার্নড (RTO) অর্ডারে ফিক্সড ৳${(settings.rto_fixed_fee ?? 130).toLocaleString("en-US")} কুরিয়ার চার্জ ওয়ালেট থেকে কাটা হয়।`
      : "কাস্টমার পার্সেল রিটার্ন করলে (RTO) ওই অর্ডারের প্রকৃত কুরিয়ার ডেলিভারি চার্জ ওয়ালেট থেকে কাটা হয়।";
  const rtoTextEn =
    settings.rto_charge_mode === "fixed"
      ? `Returned (RTO) parcels incur a fixed ৳${(settings.rto_fixed_fee ?? 130).toLocaleString("en-US")} courier charge from your wallet.`
      : "If a customer refuses or returns a parcel (RTO), the actual courier shipping fee for that order is deducted from your wallet.";

  if (lang === "bn") {
    return [
      {
        q: "শুরু করতে কি কোনো টাকা বা অগ্রিম স্টক কিনতে হবে?",
        a:
          settings.registration_fee > 0
            ? `স্টক কিনতে কোনো টাকা লাগবে না। রেজিস্ট্রেশন ফি ৳${settings.registration_fee.toLocaleString("en-US")} এবং স্টার্টার প্ল্যান ফ্রি।`
            : "না। রেজিস্ট্রেশন ফি ৳0 এবং স্টার্টার প্ল্যান চিরকাল ফ্রি। কোনো প্রোডাক্ট আগে থেকে কিনে রাখতে হবে না।",
      },
      {
        q: "আবেদন করার পর অ্যাপ্রুভ হতে কত সময় লাগে?",
        a: `অ্যাকাউন্ট তৈরি করে NID, ইমেইল ও পেআউট অ্যাকাউন্ট (bKash/Nagad/Bank) দিয়ে আবেদন করলে ${reviewTime} সম্পন্ন হয়।`,
      },
      {
        q: "আমার প্রফিট কত দিনে উত্তোলন (Withdraw) করতে পারব?",
        a: `কাস্টমারের কাছে অর্ডার ডেলিভারি হওয়ার পর প্রফিট পেন্ডিং ব্যালেন্সে যোগ হয় এবং ${unlockDays} দিন পর (T+${unlockDays}) উত্তোলনযোগ্য হয়। ন্যূনতম উত্তোলন ৳${minWithdraw}।`,
      },
      {
        q: "ডেলিভারি চার্জ কে দেয় এবং পার্সেল রিটার্ন (RTO) হলে কী হয়?",
        a: `সফল অর্ডারে ডেলিভারি চার্জ কাস্টমার পরিশোধ করেন। তবে ${rtoTextBn} তাই অর্ডার কনফার্ম করার আগে Steadfast Fraud Check ব্যবহার করার পরামর্শ দেওয়া হয়।`,
      },
      {
        q: "অটো অর্ডার ট্রান্সফার (Auto Order Transfer) কীভাবে কাজ করে?",
        a: "চালু (ON) রাখলে আপনার স্টোরে অর্ডার আসার সাথে সাথেই ইমপ্লেসিয়া ওয়্যারহাউসে প্যাকিংয়ের জন্য চলে যায়। বন্ধ (OFF) রাখলে আপনি আগে কাস্টমারকে কল ও ফ্রড-চেক করে ১ ক্লিকে 'Confirm & Send' করতে পারবেন।",
      },
      {
        q: "কাস্টমারের পার্সেলে কি ইমপ্লেসিয়া মার্টের নাম থাকবে?",
        a: "না। ইনভয়েস ও প্যাকেজে আপনার নিজের শপের নাম, লোগো ও সাপোর্ট নম্বর থাকবে (হোয়াইট-লেবেল ডেলিভারি)।",
      },
    ];
  }

  return [
    {
      q: "Do I need upfront capital or inventory to start?",
      a:
        settings.registration_fee > 0
          ? `No upfront stock purchase is required. Registration fee is ৳${settings.registration_fee.toLocaleString("en-US")} and the Starter plan is free.`
          : "No. Registration is ৳0 and the Starter plan is free forever. You never buy inventory upfront.",
    },
    {
      q: "How long does partner approval take?",
      a: `After signing up and applying with your NID, email, and payout account (bKash/Nagad/Bank), ${reviewTime}.`,
    },
    {
      q: "When can I withdraw my profit?",
      a: `Once an order is delivered, your profit moves to Pending and unlocks after ${unlockDays} day(s) (T+${unlockDays}). Minimum withdrawal is ৳${minWithdraw}.`,
    },
    {
      q: "Who pays delivery, and what happens on RTO (returned parcels)?",
      a: `The customer pays the delivery charge on delivered orders. ${rtoTextEn} We recommend using the built-in Steadfast Fraud Check before confirming orders.`,
    },
    {
      q: "How does Auto Order Transfer work?",
      a: "When ON, storefront orders route straight to Implesia Warehouse. When OFF, orders wait for you to call the buyer, run fraud check, and click Confirm & Send in 1 click.",
    },
    {
      q: "Will customers see Implesia Mart on the parcel?",
      a: "No. Invoices and parcels are dispatched under your own shop name, logo, and phone number (white-label fulfillment).",
    },
  ];
}

export function buildDropshippingFaqJsonLd(
  settings: PublicDropshippingSettings,
  lang: LandingLang = "bn",
) {
  const faqs = getDropshippingFaqs(settings, lang);
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };
}
