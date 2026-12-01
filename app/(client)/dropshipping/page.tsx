import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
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
import { buildDropshippingCopy } from "@/lib/dropshipper-storefront/dropshipping-copy";
import {
  getPublicDropshippingPlans,
  getPublicDropshippingSettings,
} from "@/lib/mart-api/dropshipper-hybrid";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

const DEFAULT_COPY = buildDropshippingCopy();

export const metadata: Metadata = pageMetadata({
  title: DEFAULT_COPY.metaTitle,
  description: DEFAULT_COPY.metaDescription,
  path: "/dropshipping",
});

const STEP_ICONS = [Store, PackageCheck, Truck, Wallet] as const;

const HIGHLIGHT_ICONS = {
  whitelabel: ShieldCheck,
  storefront: Globe,
  tracking: Zap,
  payouts: Wallet,
} as const;

const TEMPLATES = [
  {
    name: "Modern Tech",
    tag: "Gadgets & Electronics",
    accent: "from-[#0b5e56] to-[#2bc0b5]",
    desc: "Crisp dark-accent storefront engineered for smartwatches, audio, and tech accessories.",
  },
  {
    name: "Minimal Boutique",
    tag: "Clean Editorial Catalog",
    accent: "from-slate-800 to-slate-600",
    desc: "Minimal gallery layout that highlights smart home gear, desk setups, and lifestyle gadgets with clean typography.",
  },
  {
    name: "Flash Deal",
    tag: "High-Conversion COD",
    accent: "from-amber-600 to-orange-500",
    desc: "Urgency-focused layout with bold savings badges and direct COD checkout built for social ad traffic.",
  },
  {
    name: "1-Page Landing Funnel",
    tag: "Direct Ad-to-Order",
    accent: "from-emerald-700 to-teal-500",
    desc: "Dedicated single-product funnel URL (/s/your-shop/lp/product) with inline COD order form for ad campaigns.",
  },
];

export default async function PublicDropshippingPage() {
  const [plans, settings] = await Promise.all([
    getPublicDropshippingPlans(),
    getPublicDropshippingSettings(),
  ]);
  const copy = buildDropshippingCopy(settings);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-[#d6f7f5]/50 via-white to-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2bc0b5]/40 bg-[#d6f7f5] px-3 py-1 text-xs font-bold text-[#0b5e56]">
              <BadgeCheck className="h-3.5 w-3.5" />
              Bangladesh&apos;s Electronics &amp; Gadgets Dropshipping Platform
            </span>
            <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.1]">
              Start Dropshipping With{" "}
              <span className="text-[#0b5e56]">৳0 Inventory Risk</span> &amp; Get a Branded Storefront
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              {copy.heroDescription}
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/dropshipper/apply"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0b5e56] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#094c45]"
              >
                Apply as Partner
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
              {copy.highlights.map((item) => {
                const Icon = HIGHLIGHT_ICONS[item.key];
                return (
                  <div
                    key={item.key}
                    className="rounded-xl border border-slate-200/80 bg-white/90 p-3 shadow-2xs"
                  >
                    <Icon className="h-4 w-4 text-[#0b5e56]" />
                    <p className="mt-1.5 text-xs font-bold text-slate-900">{item.label}</p>
                    <p className="text-[11px] text-slate-500">{item.sub}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 4-Step How It Works */}
      <section className="border-b border-slate-200 bg-slate-50/60 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              How It Works in 4 Clear Steps
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              No warehouse rent, no upfront inventory purchase—verified KYC onboarding and transparent payouts.
            </p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {copy.steps.map((s, idx) => {
              const Icon = STEP_ICONS[idx] ?? Store;
              return (
                <div
                  key={s.step}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d6f7f5] text-[#0b5e56]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs font-extrabold text-slate-400">
                      STEP {s.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-sm font-extrabold text-slate-900">{s.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{s.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live Dynamic Plans + Comparison + Live-Settings FAQ */}
      <DropshippingPricingSection plans={plans} settings={settings} />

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
              Apply to launch your store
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
              Ready to build your electronics &amp; gadgets store?
            </h2>
            <p className="mt-1 text-xs text-[#d6f7f5] sm:text-sm">
              {copy.bottomCtaSubtitle}
            </p>
          </div>
          <Link
            href="/dropshipper/apply"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-6 py-3 text-xs font-extrabold text-[#0b5e56] shadow-sm transition hover:bg-[#d6f7f5]"
          >
            Apply as Partner
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
