import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Globe,
  Layers,
  PackageCheck,
  ShieldCheck,
  Store,
  Truck,
  Wallet,
  Zap,
} from "lucide-react";

import { DropshippingPricingSection } from "@/app/(client)/dropshipping/_components/pricing-section";
import { getPublicDropshippingPlans } from "@/lib/mart-api/dropshipper-hybrid";

export const metadata: Metadata = {
  title: "Dropshipping in Bangladesh — Free Website & ৳0 Capital | Implesia Mart",
  description:
    "Launch your own branded e-commerce store in Bangladesh with ৳0 capital. Access verified wholesale stock, 100% white-label COD delivery, Meta Pixel/CAPI tracking, and instant wallet payouts.",
  openGraph: {
    title: "Dropshipping in Bangladesh — Free Website & ৳0 Capital | Implesia Mart",
    description:
      "Start your white-label dropshipping brand with zero inventory risk, free branded website, and nationwide COD fulfillment.",
  },
};

const STEPS = [
  {
    step: "01",
    title: "Create Your Free Partner Account",
    desc: "Sign up in 2 minutes, pick your shop name, and activate your free branded storefront URL.",
    icon: Store,
  },
  {
    step: "02",
    title: "Import Products & Set Your Profit",
    desc: "Pick winning gadgets & fashion from Implesia's verified warehouse—or upload your own external products.",
    icon: PackageCheck,
  },
  {
    step: "03",
    title: "Market & Confirm Customer Orders",
    desc: "Run Meta/TikTok ads with built-in Pixel & CAPI. Verify buyers with Steadfast Fraud Check before dispatch.",
    icon: Truck,
  },
  {
    step: "04",
    title: "We Ship White-Label, You Withdraw",
    desc: "We pack & ship with your brand name and logo. Your profit unlocks in your wallet for bKash/Nagad/Bank payout.",
    icon: Wallet,
  },
];

const TEMPLATES = [
  {
    name: "Modern Tech",
    tag: "Gadgets & Electronics",
    accent: "from-[#0b5e56] to-[#2bc0b5]",
    desc: "Crisp dark-accent storefront engineered for smartwatches, audio, and high-margin tech accessories.",
  },
  {
    name: "Minimal Boutique",
    tag: "Fashion & Lifestyle",
    accent: "from-slate-800 to-slate-600",
    desc: "Editorial gallery layout that elevates apparel, beauty, and lifestyle brands with clean typography.",
  },
  {
    name: "Flash Deal",
    tag: "High-Conversion COD",
    accent: "from-amber-600 to-orange-500",
    desc: "Urgency-focused layout with bold savings badges and sticky COD checkout built for Facebook ad traffic.",
  },
  {
    name: "1-Page Landing Funnel",
    tag: "Direct Ad-to-Order",
    accent: "from-emerald-700 to-teal-500",
    desc: "Dedicated single-product funnel URL (/s/your-shop/lp/product) with inline COD order form for maximum ROAS.",
  },
];

export default async function PublicDropshippingPage() {
  const plans = await getPublicDropshippingPlans();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-[#d6f7f5]/50 via-white to-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2bc0b5]/40 bg-[#d6f7f5] px-3 py-1 text-xs font-bold text-[#0b5e56]">
              <BadgeCheck className="h-3.5 w-3.5" />
              Bangladesh&apos;s Hybrid Dropshipping &amp; Storefront Platform
            </span>
            <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.1]">
              Start Dropshipping With{" "}
              <span className="text-[#0b5e56]">৳0 Capital</span> &amp; Get a Free Branded Website
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              Launch your own white-label e-commerce brand in minutes. Sell Implesia Mart&apos;s
              in-stock wholesale catalog alongside your own products—with nationwide COD shipping,
              Steadfast fraud check, Meta CAPI tracking, and automatic wallet payouts.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/dropshipper/apply"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0b5e56] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#094c45]"
              >
                Start Free Now
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#plans"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-800 transition hover:border-[#0b5e56] hover:text-[#0b5e56]"
              >
                View Plans
              </a>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-3 text-left sm:grid-cols-4">
              {[
                { icon: ShieldCheck, label: "100% White-Label", sub: "Your brand on every parcel" },
                { icon: Globe, label: "Free Storefront", sub: "3 themes + landing funnels" },
                { icon: Zap, label: "Meta Pixel + CAPI", sub: "High-match ad tracking" },
                { icon: BarChart3, label: "True Net Profit", sub: "Ad-ROAS & RTO tracker" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200/80 bg-white/90 p-3 shadow-2xs"
                >
                  <item.icon className="h-4 w-4 text-[#0b5e56]" />
                  <p className="mt-1.5 text-xs font-bold text-slate-900">{item.label}</p>
                  <p className="text-[11px] text-slate-500">{item.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4-Step How It Works */}
      <section className="border-b border-slate-200 bg-slate-50/60 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              How It Works in 4 Simple Steps
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              No warehouse rent, no dead stock, no technical setup headaches.
            </p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div
                key={s.step}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d6f7f5] text-[#0b5e56]">
                    <s.icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs font-extrabold text-slate-400">
                    STEP {s.step}
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-extrabold text-slate-900">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live Dynamic Plans + Comparison + FAQ */}
      <DropshippingPricingSection plans={plans} />

      {/* 3 Templates + 1-Page Funnel Preview */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0b5e56]">
                <Layers className="h-3.5 w-3.5" />
                Built-In Website Studio
              </span>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
                3 Storefront Themes + 1-Page Ad Funnels
              </h2>
            </div>
            <Link
              href="/dropshipper/apply"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b5e56] hover:underline"
            >
              Launch your store free
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {TEMPLATES.map((tpl) => (
              <div
                key={tpl.name}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
              >
                <div className={`h-24 bg-gradient-to-br ${tpl.accent} p-4 text-white`}>
                  <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold backdrop-blur-xs">
                    {tpl.tag}
                  </span>
                  <p className="mt-3 text-base font-extrabold">{tpl.name}</p>
                </div>
                <div className="p-4">
                  <p className="text-xs leading-relaxed text-slate-600">{tpl.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="border-t border-slate-200 bg-[#0b5e56] py-12 text-white">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-6 px-4 text-center sm:flex-row sm:px-6 sm:text-left">
          <div>
            <h2 className="text-xl font-extrabold sm:text-2xl">
              Ready to launch your own e-commerce brand today?
            </h2>
            <p className="mt-1 text-xs text-[#d6f7f5] sm:text-sm">
              Zero inventory cost. Free storefront included. Withdraw profits directly to bKash or
              Nagad.
            </p>
          </div>
          <Link
            href="/dropshipper/apply"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-6 py-3 text-xs font-extrabold text-[#0b5e56] shadow-sm transition hover:bg-[#d6f7f5]"
          >
            Start Free Now
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
