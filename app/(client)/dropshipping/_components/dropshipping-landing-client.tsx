"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Calculator,
  Check,
  ChevronDown,
  Globe,
  MessageCircle,
  PackageCheck,
  Phone,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
  UserCheck,
  Users,
  Wallet,
  Zap,
} from "lucide-react";

import { useOptionalCustomerAuth } from "@/app/(client)/_providers/customer-auth-provider";
import { sanitizePartnerPlanDescription } from "@/lib/dropshipper/plan-labels";
import { resolveStartFreeHref } from "@/lib/dropshipper/ux-helpers";
import {
  buildCatalogPreviewFallback,
  estimateDropshipEarnings,
  formatPlanDisplayPrice,
  getDropshippingFaqs,
  type LandingLang,
} from "@/lib/dropshipper-storefront/p5a-landing-content";
import { useI18n } from "@/lib/i18n/provider";
import type {
  DropshipperPlan,
  PublicCatalogPreviewItem,
  PublicDropshippingSettings,
} from "@/lib/mart-api/dropshipper-hybrid";
import type { SiteContact } from "@/lib/site-contact";

type Props = {
  plans: DropshipperPlan[];
  settings: PublicDropshippingSettings;
  catalogPreview: PublicCatalogPreviewItem[];
  contact: SiteContact;
  initialLang?: LandingLang;
};

function formatTaka(n: number): string {
  return `৳${Math.max(0, Math.round(n)).toLocaleString("en-US")}`;
}

export function DropshippingLandingClient({
  plans,
  settings,
  catalogPreview,
  contact,
  initialLang,
}: Props) {
  const { locale: providerLocale, setLocale: setProviderLocale } = useI18n();
  const [localOverride, setLocalOverride] = useState<LandingLang | null>(initialLang ?? null);
  const lang: LandingLang = localOverride ?? (providerLocale === "en" ? "en" : "bn");
  const isBn = lang === "bn";

  function switchLang(next: LandingLang) {
    setLocalOverride(next);
    setProviderLocale(next);
  }

  // Earnings calculator state
  const previewProducts = useMemo(
    () =>
      catalogPreview.length > 0
        ? catalogPreview
        : [buildCatalogPreviewFallback(settings, lang)],
    [catalogPreview, settings, lang],
  );
  const [selectedIdx, setSelectedIdx] = useState(0);
  const activeProduct = previewProducts[selectedIdx] ?? previewProducts[0];
  const [sellingPrice, setSellingPrice] = useState<number>(activeProduct.retail_price);
  const [ordersPerMonth, setOrdersPerMonth] = useState<number>(30);

  function selectProduct(idx: number) {
    const next = previewProducts[idx];
    if (!next) return;
    setSelectedIdx(idx);
    setSellingPrice(next.retail_price);
  }

  const estimate = estimateDropshipEarnings({
    referenceRetailPrice: activeProduct.retail_price,
    referenceProfitMin: activeProduct.estimated_profit_min,
    referenceProfitMax: activeProduct.estimated_profit_max,
    sellingPrice,
    ordersPerMonth,
  });

  // Plans state
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const sortedPlans = useMemo(
    () => [...plans].sort((a, b) => a.sort_order - b.sort_order),
    [plans],
  );

  const auth = useOptionalCustomerAuth();
  const authState = {
    isAuthenticated: Boolean(auth?.isAuthenticated),
    dropshipperStatus: auth?.dropshipperStatus ?? null,
  };
  const startFreeHref = resolveStartFreeHref(authState);

  const faqs = useMemo(() => getDropshippingFaqs(settings, lang), [settings, lang]);
  const reviewTimeText = isBn
    ? settings.approval_review_time_bn || "২৪–৪৮ ঘণ্টার মধ্যে অ্যাডমিন যাচাই"
    : settings.approval_review_time_en || "Admin review within 24–48 hours";
  const unlockDays = settings.payout_unlock_days;
  const minWithdraw = formatTaka(settings.min_withdrawal_amount);
  const payoutMethodsLabel = settings.payout_methods
    .map((m) => (m === "bkash" ? "bKash" : m === "nagad" ? "Nagad" : m === "rocket" ? "Rocket" : "Bank"))
    .join(" / ");

  const whatsappHref = contact.whatsapp
    ? `https://wa.me/${contact.whatsapp.replace(/\D/g, "")}`
    : "/contact-us";

  const whoItems = isBn
    ? [
        { title: "ফেসবুক পেজ ও ইনবক্স সেলার", desc: "স্টক ছাড়াই গ্যাজেট ও ইলেকট্রনিক্স বিক্রি করে নিজের ব্র্যান্ড বড় করুন।" },
        { title: "ছাত্র-ছাত্রী ও পার্ট-টাইম উদ্যোক্তা", desc: "মোবাইল থেকেই প্রতিদিন ১–২ ঘণ্টা সময় দিয়ে ব্যবসা শুরু করুন।" },
        { title: "গৃহিণী ও বাসা থেকে কাজ করতে আগ্রহীরা", desc: "প্যাকিং বা কুরিয়ারে দৌড়াদৌড়ি ছাড়াই ঘরে বসে অর্ডার পরিচালনা করুন।" },
        { title: "অনলাইন শপ ও অ্যাড মার্কেটার", desc: "ব্র্যান্ডেড স্টোরফ্রন্ট, ১-পেজ ল্যান্ডিং ফানেল ও Meta CAPI দিয়ে স্কেল করুন।" },
      ]
    : [
        { title: "Facebook Page Sellers", desc: "Sell electronics & gadgets without buying stock upfront." },
        { title: "Students & Side-Hustlers", desc: "Run your store right from your phone with zero warehouse cost." },
        { title: "Home-Based Entrepreneurs", desc: "No packing or courier runs — focus on customers while we dispatch." },
        { title: "Ad Marketers & Online Shops", desc: "Scale with a branded storefront, 1-page funnels, and Meta CAPI." },
      ];

  const steps = isBn
    ? [
        { n: "01", title: "অ্যাকাউন্ট খুলুন", desc: "আপনার নাম, ফোন নম্বর ও ইমেইল দিয়ে ফ্রি অ্যাকাউন্ট তৈরি করুন।" },
        { n: "02", title: "NID, ইমেইল ও পেআউট দিয়ে আবেদন", desc: "আপনার শপের নাম, NID ছবি, ভেরিফায়েড ইমেইল এবং bKash/Nagad/Bank নম্বর জমা দিন।" },
        { n: "03", title: "অ্যাডমিন অনুমোদন", desc: `${reviewTimeText}। যাচাই সম্পন্ন হলে পোর্টাল আনলক হবে।` },
        { n: "04", title: "প্রোডাক্ট যোগ করে স্টোর লাইভ করুন", desc: "ক্যাটালগ থেকে প্রোডাক্ট সিলেক্ট করুন, নিজের বিক্রয়মূল্য দিন এবং স্টোর পাবলিশ করুন।" },
        { n: "05", title: "বিক্রি ও কনফার্ম করুন", desc: "ফেসবুক, হোয়াটসঅ্যাপ বা স্টোরফ্রন্ট থেকে অর্ডার নিন; আমরা প্যাক ও ডেলিভারি করব।" },
        { n: "06", title: "প্রফিট উত্তোলন করুন", desc: `ডেলিভারির T+${unlockDays} দিন পর প্রফিট আনলক হলে ${payoutMethodsLabel}-এ উইথড্র করুন।` },
      ]
    : [
        { n: "01", title: "Create Account", desc: "Register for free with your name, phone number, and email." },
        { n: "02", title: "Apply with NID, Email & Payout", desc: "Submit your shop name, NID photos, verified email, and bKash/Nagad/Bank account." },
        { n: "03", title: "Admin Approval", desc: `${reviewTimeText}. Once approved, your partner portal unlocks.` },
        { n: "04", title: "Add Products & Go Live", desc: "Pick catalog products, set your selling prices, and publish your storefront." },
        { n: "05", title: "Sell & Confirm Orders", desc: "Take orders via Facebook, WhatsApp, or your store; we pack and deliver." },
        { n: "06", title: "Withdraw Profit", desc: `Profit unlocks T+${unlockDays} days after delivery — withdraw to ${payoutMethodsLabel}.` },
      ];

  const featureGrid = isBn
    ? [
        { name: "ফ্রি ব্র্যান্ডেড স্টোরফ্রন্ট", badge: "Free", desc: "নিজের শপের নাম ও লোগোসহ মোবাইল-ফ্রেন্ডলি ওয়েবসাইট।" },
        { name: "হোলসেল গ্যাজেট ক্যাটালগ", badge: "Free", desc: "ইমপ্লেসিয়ার স্টক থেকে আনলিমিটেড প্রোডাক্ট যোগ করুন।" },
        { name: "হোয়াইট-লেবেল COD ও Steadfast", badge: "Free", desc: "সারাদেশে আপনার শপের নামে ইনভয়েস ও কুরিয়ার ডেলিভারি।" },
        { name: "ডাবল-এন্ট্রি প্রফিট ওয়ালেট", badge: "Free", desc: `স্বচ্ছ লেজার, T+${unlockDays} আনলক এবং ${payoutMethodsLabel} উইথড্র।` },
        { name: "১-পেজ অ্যাড ল্যান্ডিং ফানেল", badge: "Paid", desc: "ফেসবুক অ্যাডের জন্য হাই-কনভার্টিং সিঙ্গেল-প্রোডাক্ট অর্ডার পেজ।" },
        { name: "ইনকম্পলিট অর্ডার রিকভারি", badge: "Paid", desc: "চেকআউট অসম্পূর্ণ রেখে যাওয়া কাস্টমারদের ফলো-আপ করুন।" },
        { name: "Meta CAPI ও GTM ট্র্যাকিং", badge: "Paid", desc: "সার্ভার-সাইড পিক্সেল ও অ্যাড-ROAS অ্যানালিটিক্স।" },
        { name: "কাস্টম ডোমেইন ও হোয়াইট-লেবেল", badge: "Paid", desc: "নিজের .com ডোমেইন যুক্ত করুন এবং ব্র্যান্ডিং কাস্টমাইজ করুন।" },
      ]
    : [
        { name: "Free Branded Storefront", badge: "Free", desc: "Mobile-first website with your own shop name and logo." },
        { name: "Wholesale Gadget Catalog", badge: "Free", desc: "Add unlimited Implesia-stocked electronics to your store." },
        { name: "White-Label COD & Steadfast", badge: "Free", desc: "Nationwide delivery with your shop name on the invoice." },
        { name: "Transparent Profit Wallet", badge: "Free", desc: `Double-entry ledger, T+${unlockDays} unlock, and ${payoutMethodsLabel} payouts.` },
        { name: "1-Page Ad Landing Funnels", badge: "Paid", desc: "High-converting single-product order pages built for ads." },
        { name: "Incomplete Order Recovery", badge: "Paid", desc: "Recover buyers who started checkout without finishing." },
        { name: "Meta CAPI & GTM Tracking", badge: "Paid", desc: "Server-side conversion tracking and ad-ROAS analytics." },
        { name: "Custom Domain & White-Label", badge: "Paid", desc: "Connect your own .com domain and remove footer branding." },
      ];

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* 1. Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-[#d6f7f5]/55 via-white to-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
          {/* Top bar with বাংলা / EN toggle */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2bc0b5]/50 bg-[#d6f7f5] px-3 py-1 text-xs font-bold text-[#0b5e56]">
              <BadgeCheck className="h-3.5 w-3.5" />
              {isBn
                ? "বাংলাদেশের ইলেকট্রনিক্স ও গ্যাজেট ড্রপশিপিং প্ল্যাটফর্ম"
                : "Bangladesh Electronics & Gadgets Dropshipping"}
            </span>

            <div
              role="group"
              aria-label="Language switch"
              className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-2xs"
            >
              <button
                type="button"
                onClick={() => switchLang("bn")}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  isBn ? "bg-[#0b5e56] text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => switchLang("en")}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  !isBn ? "bg-[#0b5e56] text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                EN
              </button>
            </div>
          </div>

          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.15]">
              {isBn ? (
                <>
                  <span className="text-[#0b5e56]">৳0 স্টক ঝুঁকিতে</span> ইলেকট্রনিক্স ও গ্যাজেট
                  ড্রপশিপিং ব্যবসা শুরু করুন
                </>
              ) : (
                <>
                  Start Your Electronics Dropshipping Store With{" "}
                  <span className="text-[#0b5e56]">৳0 Inventory Risk</span>
                </>
              )}
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              {isBn
                ? "ফেসবুক সেলার, ছাত্র-ছাত্রী ও নতুন উদ্যোক্তাদের জন্য তৈরি। আপনার নিজের নামে অনলাইন স্টোর ও হোয়াইট-লেবেল ক্যাশ অন ডেলিভারি — প্যাকিং, কুরিয়ার ও স্টক সামলাবে ইমপ্লেসিয়া মার্ট।"
                : "Built for Bangladeshi resellers, Facebook sellers, and entrepreneurs. Get a branded storefront and white-label Cash on Delivery while Implesia Mart handles stock, packing, and courier dispatch."}
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href={startFreeHref}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0b5e56] px-6 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#094c45]"
              >
                {isBn ? "ফ্রি শুরু করুন" : "Start Free"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-800 transition hover:border-[#0b5e56] hover:text-[#0b5e56]"
              >
                {isBn ? "কীভাবে কাজ করে" : "How It Works"}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Who It Is For */}
      <section className="border-b border-slate-200 bg-white py-12 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {isBn ? "কাদের জন্য এই প্ল্যাটফর্ম?" : "Who Is This Built For?"}
            </h2>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {whoItems.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5"
              >
                <Users className="h-5 w-5 text-[#0b5e56]" />
                <h3 className="mt-3 text-sm font-extrabold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Honest 6 Steps */}
      <section id="how-it-works" className="scroll-mt-16 border-b border-slate-200 bg-slate-50/70 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {isBn ? "৬টি সহজ ও স্বচ্ছ ধাপে শুরু করুন" : "6 Honest Steps to Start Selling"}
            </h2>
            <p className="mt-2 text-xs text-slate-600 sm:text-sm">
              {isBn
                ? "কোনো লুকানো শর্ত নেই — নিরাপদ KYC যাচাইয়ের মাধ্যমে প্রকৃত ব্যবসায়ীদের জন্য প্ল্যাটফর্ম।"
                : "No hidden catches — verified KYC onboarding built for real resellers."}
            </p>
          </div>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {steps.map((s) => (
              <div
                key={s.n}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
              >
                <span className="inline-flex rounded-lg bg-[#d6f7f5] px-2.5 py-1 font-mono text-xs font-extrabold text-[#0b5e56]">
                  {isBn ? `ধাপ ${s.n}` : `STEP ${s.n}`}
                </span>
                <h3 className="mt-3 text-sm font-extrabold text-slate-900">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. What Implesia Does vs What You Do */}
      <section className="border-b border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {isBn ? "ইমপ্লেসিয়া কী করবে বনাম আপনি কী করবেন" : "What Implesia Does vs What You Do"}
          </h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-[#2bc0b5]/50 bg-[#d6f7f5]/25 p-6">
              <div className="flex items-center gap-2 text-[#0b5e56]">
                <PackageCheck className="h-5 w-5" />
                <h3 className="text-base font-extrabold">
                  {isBn ? "ইমপ্লেসিয়া মার্ট যা করবে" : "What Implesia Mart Handles"}
                </h3>
              </div>
              <ul className="mt-4 space-y-2.5 text-xs text-slate-700 sm:text-sm">
                {(isBn
                  ? [
                      "গ্যাজেট ও ইলেকট্রনিক্স স্টক ও কোয়ালিটি চেক",
                      "আপনার শপের নামে হোয়াইট-লেবেল প্যাকিং ও ইনভয়েস",
                      "Steadfast কুরিয়ারে সারাদেশে ক্যাশ অন ডেলিভারি",
                      "অটোমেটিক ওয়ালেট প্রফিট হিসাব ও পেআউট ট্রান্সফার",
                    ]
                  : [
                      "Stocking & quality-checking electronics and gadgets",
                      "White-label packing and invoices under your shop name",
                      "Nationwide Cash on Delivery via Steadfast courier",
                      "Automated wallet profit ledger and payouts",
                    ]
                ).map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0b5e56]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6">
              <div className="flex items-center gap-2 text-slate-900">
                <Store className="h-5 w-5 text-[#0b5e56]" />
                <h3 className="text-base font-extrabold">
                  {isBn ? "আপনি যা করবেন" : "What You Focus On"}
                </h3>
              </div>
              <ul className="mt-4 space-y-2.5 text-xs text-slate-700 sm:text-sm">
                {(isBn
                  ? [
                      "ক্যাটালগ থেকে প্রোডাক্ট বাছাই ও নিজের বিক্রয়মূল্য নির্ধারণ",
                      "ফেসবুক, হোয়াটসঅ্যাপ বা আপনার স্টোর লিংকে মার্কেটিং",
                      "কাস্টমারের সাথে কথা বলে অর্ডার যাচাই ও কনফার্ম করা",
                      "RTO কমাতে Steadfast ফ্রড-চেক ব্যবহার করে সঠিক অর্ডার পাঠানো",
                    ]
                  : [
                      "Picking products from the catalog and setting selling prices",
                      "Promoting on Facebook, WhatsApp, or your storefront",
                      "Confirming orders with buyers and answering questions",
                      "Using Steadfast Fraud Check to keep RTO low",
                    ]
                ).map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0b5e56]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Auto Order Transfer Explained Simply */}
      <section className="border-b border-slate-200 bg-slate-50/60 py-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex items-center gap-2 text-[#0b5e56]">
              <Zap className="h-5 w-5" />
              <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                {isBn
                  ? "অটো অর্ডার ট্রান্সফার (Auto Order Transfer) কীভাবে কাজ করে?"
                  : "Auto Order Transfer — Explained Simply"}
              </h2>
            </div>
            <p className="mt-2 text-xs text-slate-600 sm:text-sm">
              {isBn
                ? "আপনার স্টোরফ্রন্টে নতুন অর্ডার এলে তা কীভাবে ওয়্যারহাউসে যাবে তা আপনি নিজেই শপ সেটিংস থেকে কন্ট্রোল করতে পারবেন:"
                : "You control from Shop Settings how storefront orders reach Implesia Warehouse:"}
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  {isBn ? "চালু (ON)" : "ON — Automatic"}
                </span>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  {isBn
                    ? "কাস্টমার অর্ডার দেওয়ার সাথে সাথেই সরাসরি ইমপ্লেসিয়া ওয়্যারহাউসে প্যাকিংয়ের জন্য চলে যায় — দ্রুত ডেলিভারির জন্য দারুণ।"
                    : "New storefront orders route immediately to Implesia Warehouse for fast packing and dispatch."}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                  {isBn ? "বন্ধ (OFF) — ম্যানুয়াল যাচাই" : "OFF — Review First"}
                </span>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  {isBn
                    ? "অর্ডার আগে আপনার ড্যাশবোর্ডে অপেক্ষা করে। আপনি কাস্টমারকে কল ও ফ্রড-চেক করে ১ ক্লিকে 'Confirm & Send' দিলে তবেই প্যাকিং হয়।"
                    : "Orders wait in your dashboard. Call the buyer, run Fraud Check, and click Confirm & Send in 1 click when ready."}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Earnings Calculator + Safe Public Catalog Preview */}
      <section className="border-b border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#d6f7f5] px-3 py-1 text-xs font-bold text-[#0b5e56]">
              <Calculator className="h-3.5 w-3.5" />
              {isBn ? "আনুমানিক আয়ের হিসাব" : "Earnings Estimator"}
            </span>
            <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {isBn ? "মাসে কত টাকা প্রফিট হতে পারে?" : "Estimate Your Monthly Profit"}
            </h2>
            <p className="mt-2 text-xs text-slate-600 sm:text-sm">
              {isBn
                ? "একটি প্রোডাক্ট বাছাই করে আপনার বিক্রয়মূল্য ও মাসিক ডেলিভার্ড অর্ডার সংখ্যা দিয়ে হিসাব দেখুন।"
                : "Pick a sample product, set your selling price and monthly delivered orders to preview your profit."}
            </p>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            {/* Safe Product Preview Picker */}
            <div className="space-y-3 lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                {isBn ? "পাবলিক ক্যাটালগ প্রিভিউ" : "Public Catalog Preview"}
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                {previewProducts.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectProduct(idx)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                      idx === selectedIdx
                        ? "border-[#0b5e56] bg-[#d6f7f5]/30 ring-1 ring-[#0b5e56]/25"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image}
                        alt={item.title}
                        className="h-12 w-12 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#0b5e56]">
                        <PackageCheck className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-slate-900">{item.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        {isBn ? "রিটেইল মূল্য:" : "Retail:"}{" "}
                        <strong className="tabular-nums">{formatTaka(item.retail_price)}</strong> ·{" "}
                        <span className="font-semibold text-emerald-700 tabular-nums">
                          {isBn ? "আনুমানিক প্রফিট" : "Est. profit"}{" "}
                          {formatTaka(item.estimated_profit_min)}–
                          {formatTaka(item.estimated_profit_max)}
                        </span>
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Calculator Controls & Output */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6 lg:col-span-7">
              <p className="text-xs font-bold text-[#0b5e56]">{activeProduct.title}</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="calc-selling-price"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    {isBn ? "আপনার বিক্রয়মূল্য (৳)" : "Your Selling Price (৳)"}
                  </label>
                  <input
                    id="calc-selling-price"
                    type="number"
                    min={100}
                    max={500000}
                    step={10}
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold tabular-nums text-slate-900 focus:border-[#0b5e56] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="calc-orders-month"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    {isBn ? "মাসে ডেলিভার্ড অর্ডার সংখ্যা" : "Delivered Orders / Month"}
                  </label>
                  <input
                    id="calc-orders-month"
                    type="number"
                    min={1}
                    max={5000}
                    value={ordersPerMonth}
                    onChange={(e) => setOrdersPerMonth(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-bold tabular-nums text-slate-900 focus:border-[#0b5e56] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-5 grid gap-3 rounded-xl border border-[#2bc0b5]/50 bg-white p-4 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    {isBn ? "প্রতি অর্ডারে আনুমানিক প্রফিট" : "Est. Profit per Order"}
                  </p>
                  <p className="mt-1 text-xl font-black text-[#0b5e56] tabular-nums">
                    {formatTaka(estimate.perOrderMin)} – {formatTaka(estimate.perOrderMax)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    {isBn ? "মাসিক আনুমানিক প্রফিট" : "Est. Monthly Profit"}
                  </p>
                  <p className="mt-1 text-2xl font-black text-emerald-700 tabular-nums">
                    {formatTaka(estimate.monthlyMin)} – {formatTaka(estimate.monthlyMax)}
                  </p>
                </div>
              </div>

              <p className="mt-3 text-[11px] leading-relaxed text-slate-600">
                {isBn
                  ? `* নোট: সফল অর্ডারে ডেলিভারি চার্জ কাস্টমার পরিশোধ করেন। তবে পার্সেল রিটার্ন (RTO) হলে কুরিয়ার রিটার্ন চার্জ (${
                      settings.rto_charge_mode === "fixed"
                        ? formatTaka(settings.rto_fixed_fee ?? 130)
                        : "অর্ডারের ডেলিভারি চার্জ"
                    }) ওয়ালেট থেকে সমন্বয় হয়। প্রকৃত হোলসেল মূল্য অনুমোদনের পর পোর্টালে দেখতে পারবেন।`
                  : `* Note: The customer pays delivery on successful orders. Returned parcels (RTO) incur a courier charge (${
                      settings.rto_charge_mode === "fixed"
                        ? formatTaka(settings.rto_fixed_fee ?? 130)
                        : "actual order shipping fee"
                    }) deducted from your wallet. Exact wholesale prices are visible inside the partner portal after approval.`}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Feature Grid with Free / Paid Badges */}
      <section className="border-b border-slate-200 bg-slate-50/70 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {isBn ? "ফ্রি ও পেইড ফিচারসমূহ" : "Features — Free & Paid"}
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featureGrid.map((feat) => {
              const isFreeBadge = feat.badge === "Free";
              return (
                <div
                  key={feat.name}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        isFreeBadge
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-indigo-100 text-indigo-800"
                      }`}
                    >
                      {isBn ? (isFreeBadge ? "ফ্রি" : "পেইড") : feat.badge}
                    </span>
                    <Globe className="h-4 w-4 text-slate-400" />
                  </div>
                  <h3 className="mt-3 text-sm font-extrabold text-slate-900">{feat.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. Live Plans (respects Launch Mode & TBD prices) */}
      <section id="plans" className="scroll-mt-16 border-b border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#d6f7f5] px-3 py-1 text-xs font-bold text-[#0b5e56]">
              <Sparkles className="h-3.5 w-3.5" />
              {isBn ? "স্বচ্ছ প্ল্যান ও মূল্য" : "Transparent Plans"}
            </span>
            <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {isBn ? "ফ্রি শুরু করুন, ব্যবসা বাড়লে আপগ্রেড করুন" : "Start Free, Upgrade As You Grow"}
            </h2>
            {settings.launch_mode_enabled ? (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
                {isBn
                  ? settings.launch_mode_note_bn ||
                    "লঞ্চ মোড চালু আছে: স্টার্টার প্ল্যান এখনই ফ্রি ব্যবহার করুন; পেইড প্ল্যানের চূড়ান্ত মূল্য শীঘ্রই ঘোষণা করা হবে।"
                  : settings.launch_mode_note_en ||
                    "Launch Mode active: Start on the Free Starter plan today; paid tier pricing will be finalized after launch."}
              </div>
            ) : null}

            <div className="mt-5 inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/80 p-1">
              <button
                type="button"
                onClick={() => setCycle("monthly")}
                className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                  cycle === "monthly" ? "bg-white text-[#0b5e56] shadow-xs" : "text-slate-600"
                }`}
              >
                {isBn ? "মাসিক" : "Monthly"}
              </button>
              <button
                type="button"
                onClick={() => setCycle("yearly")}
                className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                  cycle === "yearly" ? "bg-white text-[#0b5e56] shadow-xs" : "text-slate-600"
                }`}
              >
                {isBn ? "বাৎসরিক" : "Yearly"}
              </button>
            </div>
          </div>

          {sortedPlans.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
              {isBn
                ? "স্টার্টার প্ল্যান চিরকাল ফ্রি। এখনই আবেদন করে শুরু করতে পারেন।"
                : "Starter plan is free forever. Apply now to get started."}
            </div>
          ) : (
            <div className="mt-9 grid gap-5 lg:grid-cols-3">
              {sortedPlans.map((plan) => {
                const display = formatPlanDisplayPrice(plan, cycle, settings, lang);
                const isPopular = plan.slug === "growth";
                return (
                  <div
                    key={plan.id}
                    className={`relative flex flex-col rounded-2xl border p-6 ${
                      isPopular
                        ? "border-[#0b5e56] bg-white shadow-md ring-1 ring-[#0b5e56]/20"
                        : "border-slate-200 bg-white shadow-2xs"
                    }`}
                  >
                    <h3 className="text-lg font-extrabold text-slate-900">{plan.name}</h3>
                    <p className="mt-1 min-h-[32px] text-xs text-slate-600">
                      {sanitizePartnerPlanDescription(plan, lang)}
                    </p>
                    <div className="mt-4 flex items-baseline gap-1.5 border-b border-slate-100 pb-4">
                      <span className="text-2xl font-black text-slate-900 tabular-nums sm:text-3xl">
                        {display.label}
                      </span>
                      <span className="text-xs font-medium text-slate-500">{display.subLabel}</span>
                    </div>
                    <ul className="mt-4 flex-1 space-y-2 text-xs text-slate-700">
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                        <span>
                          {isBn
                            ? "আনলিমিটেড ইমপ্লেসিয়া হোলসেল প্রোডাক্ট"
                            : "Unlimited Implesia Wholesale Products"}
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                        <span>
                          {plan.max_external_products === null
                            ? isBn
                              ? "আনলিমিটেড এক্সটার্নাল প্রোডাক্ট"
                              : "Unlimited External Products"
                            : isBn
                              ? `${plan.max_external_products}টি এক্সটার্নাল প্রোডাক্ট`
                              : `${plan.max_external_products} External Products`}
                        </span>
                      </li>
                      {plan.allow_landing_funnel ? (
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          <span>{isBn ? "১-পেজ অ্যাড ল্যান্ডিং ফানেল" : "1-Page Ad Landing Funnels"}</span>
                        </li>
                      ) : null}
                      {plan.allow_incomplete_recovery ? (
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          <span>{isBn ? "ইনকম্পলিট কার্ট রিকভারি" : "Incomplete Cart Recovery"}</span>
                        </li>
                      ) : null}
                      {plan.allow_capi_and_gtm ? (
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          <span>{isBn ? "Meta CAPI ও GTM ট্র্যাকিং" : "Meta CAPI & GTM Tracking"}</span>
                        </li>
                      ) : null}
                      {plan.allow_custom_domain ? (
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          <span>{isBn ? "কাস্টম ডোমেইন সাপোর্ট" : "Custom Domain Support"}</span>
                        </li>
                      ) : null}
                    </ul>
                    <Link
                      href={resolveStartFreeHref(authState, plan.slug)}
                      className={`mt-5 inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-xs font-extrabold transition ${
                        display.isFree || isPopular
                          ? "bg-[#0b5e56] text-white hover:bg-[#094c45]"
                          : "border border-slate-300 bg-white text-slate-800 hover:border-[#0b5e56]"
                      }`}
                    >
                      {display.isTbd
                        ? isBn
                          ? "ফ্রি স্টার্টার দিয়ে শুরু করুন"
                          : "Start on Free Starter"
                        : isBn
                          ? "ফ্রি শুরু করুন"
                          : "Start Free"}
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 9. Payout Timeline (from live settings) */}
      <section className="border-b border-slate-200 bg-slate-50/70 py-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <div className="flex items-center gap-2 text-[#0b5e56]">
              <Wallet className="h-5 w-5" />
              <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                {isBn ? "প্রফিট পেআউট টাইমলাইন" : "Payout Timeline"}
              </h2>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-4">
              {[
                {
                  step: isBn ? "১. ডেলিভার্ড" : "1. Delivered",
                  sub: isBn ? "কাস্টমার পার্সেল গ্রহণ করেন" : "Buyer receives COD parcel",
                },
                {
                  step: isBn ? `২. পেন্ডিং (T+${unlockDays} দিন)` : `2. Pending (T+${unlockDays}d)`,
                  sub: isBn ? `${unlockDays} দিন রিটার্ন উইন্ডো` : `${unlockDays}-day clearance window`,
                },
                {
                  step: isBn ? "৩. উত্তোলনযোগ্য" : "3. Available",
                  sub: isBn ? "স্বয়ংক্রিয়ভাবে ওয়ালেটে আনলক" : "Unlocks automatically in wallet",
                },
                {
                  step: isBn ? "৪. উইথড্র" : "4. Withdraw",
                  sub: isBn
                    ? `ন্যূনতম ${minWithdraw} (${payoutMethodsLabel})`
                    : `Min ${minWithdraw} (${payoutMethodsLabel})`,
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5"
                >
                  <p className="text-xs font-extrabold text-[#0b5e56]">{item.step}</p>
                  <p className="mt-1 text-[11px] text-slate-600">{item.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 10. Trust (Real Info & Live Counts Only — Zero Fake Testimonials) */}
      <section className="border-b border-slate-200 bg-white py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-extrabold tracking-tight text-slate-900">
            {isBn ? "নিরাপদ ও স্বচ্ছ ব্যবসায়িক পার্টনার" : "Built on Real Operations & Trust"}
          </h2>
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 p-4">
              <Truck className="h-5 w-5 text-[#0b5e56]" />
              <p className="mt-2.5 text-sm font-extrabold text-slate-900">
                {isBn ? "সারাদেশে COD ও Steadfast" : "Nationwide COD & Steadfast"}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {isBn
                  ? "৬৪ জেলায় ক্যাশ অন ডেলিভারি ও লাইভ কুরিয়ার ট্র্যাকিং।"
                  : "64-district Cash on Delivery with live Steadfast tracking."}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 p-4">
              <ShieldCheck className="h-5 w-5 text-[#0b5e56]" />
              <p className="mt-2.5 text-sm font-extrabold text-slate-900">
                {isBn ? "যাচাইকৃত পার্টনার নেটওয়ার্ক" : "Verified Partner KYC"}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {settings.active_catalog_count && settings.active_catalog_count > 0
                  ? isBn
                    ? `বর্তমানে ${settings.active_catalog_count.toLocaleString("en-US")}+ ড্রপশিপ-রেডি প্রোডাক্ট ক্যাটালগে আছে।`
                    : `${settings.active_catalog_count.toLocaleString("en-US")}+ live dropship-ready products in catalog.`
                  : isBn
                    ? "অরিজিনাল গ্যাজেট ও ইলেকট্রনিক্স সরাসরি ইমপ্লেসিয়া ওয়্যারহাউস থেকে।"
                    : "Original electronics dispatched directly from Implesia Warehouse."}
                {settings.active_partners_count && settings.active_partners_count >= 10
                  ? isBn
                    ? ` ${settings.active_partners_count.toLocaleString("en-US")}+ অনুমোদিত পার্টনার।`
                    : ` ${settings.active_partners_count.toLocaleString("en-US")}+ approved partners.`
                  : ""}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 p-4">
              <UserCheck className="h-5 w-5 text-[#0b5e56]" />
              <p className="mt-2.5 text-sm font-extrabold text-slate-900">
                {isBn ? "ইমপ্লেসিয়া মার্ট বাংলাদেশ" : "Implesia Mart Bangladesh"}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {isBn
                  ? "প্রাইভেট KYC সংরক্ষণ, ডাবল-এন্ট্রি লেজার ও ডেডিকেটেড পার্টনার সাপোর্ট।"
                  : "Private KYC storage, double-entry wallet ledger, and dedicated support."}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 p-4">
              <Phone className="h-5 w-5 text-[#0b5e56]" />
              <p className="mt-2.5 text-sm font-extrabold text-slate-900">
                {isBn ? "সরাসরি সাপোর্ট" : "Direct Support"}
              </p>
              <div className="mt-1.5 flex flex-col gap-1 text-xs">
                {contact.phone ? (
                  <a href={`tel:${contact.phone}`} className="font-semibold text-[#0b5e56] hover:underline">
                    {contact.phone}
                  </a>
                ) : null}
                <a
                  href={whatsappHref}
                  target={contact.whatsapp ? "_blank" : undefined}
                  rel={contact.whatsapp ? "noreferrer" : undefined}
                  className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  {isBn ? "হোয়াটসঅ্যাপে কথা বলুন" : "Chat on WhatsApp"}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 11. FAQ */}
      <section className="border-b border-slate-200 bg-slate-50/70 py-14">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-extrabold tracking-tight text-slate-900">
            {isBn ? "সাধারণ প্রশ্নোত্তর (FAQ)" : "Frequently Asked Questions"}
          </h2>
          <div className="mt-7 space-y-2.5">
            {faqs.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenFaq(open ? null : idx)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs font-bold text-slate-900 sm:text-sm"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                  {open ? (
                    <div className="border-t border-slate-100 px-4 py-3 text-xs leading-relaxed text-slate-600 sm:text-sm">
                      {item.a}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 12. Final CTA */}
      <section className="bg-[#0b5e56] py-12 text-white">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-5 px-4 text-center sm:flex-row sm:px-6 sm:text-left">
          <div>
            <h2 className="text-xl font-extrabold sm:text-2xl">
              {isBn
                ? "আজই আপনার ইলেকট্রনিক্স ড্রপশিপিং স্টোর শুরু করুন"
                : "Ready to Launch Your Electronics Dropshipping Store?"}
            </h2>
            <p className="mt-1 text-xs text-[#d6f7f5] sm:text-sm">
              {isBn
                ? `৳0 স্টক ঝুঁকি · ফ্রি স্টার্টার প্ল্যান · ${reviewTimeText}`
                : `৳0 inventory risk · Free Starter plan · ${reviewTimeText}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href={startFreeHref}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-xs font-extrabold text-[#0b5e56] shadow-sm transition hover:bg-[#d6f7f5]"
            >
              {isBn ? "ফ্রি শুরু করুন" : "Start Free"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href={whatsappHref}
              target={contact.whatsapp ? "_blank" : undefined}
              rel={contact.whatsapp ? "noreferrer" : undefined}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 px-4 py-3 text-xs font-bold text-white transition hover:bg-white/10"
            >
              <MessageCircle className="h-4 w-4" />
              {isBn ? "সাপোর্ট" : "Support"}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
