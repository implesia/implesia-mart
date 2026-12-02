"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ChevronDown, Minus, Sparkles } from "lucide-react";

import { buildDropshippingCopy } from "@/lib/dropshipper-storefront/dropshipping-copy";
import {
  DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS,
  type DropshipperPlan,
  type PublicDropshippingSettings,
} from "@/lib/mart-api/dropshipper-hybrid";

type Props = {
  plans: DropshipperPlan[];
  settings?: PublicDropshippingSettings;
};

function formatLimit(val: number | null, suffix: string): string {
  if (val === null) return `Unlimited ${suffix}`;
  return `${val} ${suffix}`;
}

export function DropshippingPricingSection({
  plans,
  settings = DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS,
}: Props) {
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const copy = buildDropshippingCopy(settings);

  const sortedPlans = [...plans].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <>
      {/* Pricing Plans */}
      <section id="plans" className="scroll-mt-20 py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#d6f7f5] px-3 py-1 text-xs font-bold text-[#0b5e56]">
              <Sparkles className="h-3.5 w-3.5" />
              Transparent SaaS Pricing
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Start Free Forever. Upgrade Only As You Scale.
            </h2>
            <p className="mt-2 text-sm text-slate-600">{copy.pricingSubtitle}</p>

            {/* Monthly / Yearly Toggle */}
            <div className="mt-6 inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/80 p-1">
              <button
                type="button"
                onClick={() => setCycle("monthly")}
                className={`rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                  cycle === "monthly"
                    ? "bg-white text-[#0b5e56] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setCycle("yearly")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold transition ${
                  cycle === "yearly"
                    ? "bg-white text-[#0b5e56] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Yearly
                <span className="rounded-full bg-[#0b5e56] px-2 py-0.5 text-[10px] font-bold text-white">
                  Save 2 Months
                </span>
              </button>
            </div>
          </div>

          {sortedPlans.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-medium text-slate-600">
                Plans are loading dynamically from our live server. You can apply right away to start on the Free Starter plan.
              </p>
              <Link
                href="/dropshipper/apply"
                className="mt-4 inline-flex items-center rounded-xl bg-[#0b5e56] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#094c45]"
              >
                Start Free Now
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-10 grid gap-6 lg:grid-cols-3">
                {sortedPlans.map((plan) => {
                  const isPopular = plan.slug === "growth";
                  const price = cycle === "yearly" ? plan.yearly_price : plan.monthly_price;
                  const isFree = price === 0;
                  return (
                    <div
                      key={plan.id}
                      className={`relative flex flex-col rounded-2xl border p-6 transition ${
                        isPopular
                          ? "border-[#0b5e56] bg-white shadow-lg ring-1 ring-[#0b5e56]/20"
                          : "border-slate-200 bg-white shadow-xs"
                      }`}
                    >
                      {isPopular ? (
                        <span className="absolute -top-3 right-5 rounded-full bg-[#0b5e56] px-3 py-0.5 text-[11px] font-bold text-white shadow-xs">
                          Most Popular
                        </span>
                      ) : null}

                      <div>
                        <h3 className="text-lg font-extrabold text-slate-900">{plan.name}</h3>
                        <p className="mt-1 min-h-[36px] text-xs text-slate-600">
                          {plan.description || "Everything you need to run your dropshipping store."}
                        </p>
                      </div>

                      <div className="mt-5 flex items-baseline gap-1.5 border-b border-slate-100 pb-5">
                        <span className="text-3xl font-black tracking-tight text-slate-900">
                          ৳{price.toLocaleString("en-US")}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          {isFree ? "/ forever" : cycle === "yearly" ? "/ year" : "/ month"}
                        </span>
                      </div>

                      <ul className="mt-5 flex-1 space-y-2.5 text-xs text-slate-700">
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          <span>Unlimited Implesia Wholesale Products</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          <span>Free Branded Storefront (3 Templates)</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          <span>{formatLimit(plan.max_external_products, "External Products")}</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          <span>
                            {formatLimit(plan.max_monthly_offline_orders, "Offline Orders / mo")}
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          {plan.allow_landing_funnel ? (
                            <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          ) : (
                            <Minus className="h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          <span className={plan.allow_landing_funnel ? "" : "text-slate-400"}>
                            1-Page High-Conversion Landing Funnels
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          {plan.allow_incomplete_recovery ? (
                            <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          ) : (
                            <Minus className="h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          <span className={plan.allow_incomplete_recovery ? "" : "text-slate-400"}>
                            Incomplete Checkout Recovery CRM
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          {plan.allow_capi_and_gtm ? (
                            <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          ) : (
                            <Minus className="h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          <span className={plan.allow_capi_and_gtm ? "" : "text-slate-400"}>
                            Meta Conversions API (CAPI) & GTM
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          {plan.hide_powered_by ? (
                            <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          ) : (
                            <Minus className="h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          <span className={plan.hide_powered_by ? "" : "text-slate-400"}>
                            Remove &ldquo;Powered by&rdquo; Branding
                          </span>
                        </li>
                      </ul>

                      <Link
                        href={`/dropshipper/apply?plan=${encodeURIComponent(plan.slug)}`}
                        className={`mt-6 inline-flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                          isPopular
                            ? "bg-[#0b5e56] text-white hover:bg-[#094c45]"
                            : "border border-slate-300 bg-white text-slate-900 hover:border-[#0b5e56] hover:text-[#0b5e56]"
                        }`}
                      >
                        {isFree ? "Start Free Now" : `Get Started with ${plan.name}`}
                      </Link>
                    </div>
                  );
                })}
              </div>

              {/* Feature Comparison Table */}
              <div className="mt-10 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80">
                      <th className="px-4 py-3 font-bold text-slate-700">Feature Comparison</th>
                      {sortedPlans.map((p) => (
                        <th
                          key={p.id}
                          className="px-4 py-3 text-center font-extrabold text-slate-900"
                        >
                          {p.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="px-4 py-2.5 font-medium text-slate-700">External Products</td>
                      {sortedPlans.map((p) => (
                        <td key={p.id} className="px-4 py-2.5 text-center font-semibold text-slate-900">
                          {p.max_external_products === null ? "Unlimited" : p.max_external_products}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-medium text-slate-700">
                        Monthly Offline Orders
                      </td>
                      {sortedPlans.map((p) => (
                        <td key={p.id} className="px-4 py-2.5 text-center font-semibold text-slate-900">
                          {p.max_monthly_offline_orders === null
                            ? "Unlimited"
                            : p.max_monthly_offline_orders}
                        </td>
                      ))}
                    </tr>
                    {(
                      [
                        ["1-Page Landing Funnels", "allow_landing_funnel"],
                        ["Incomplete Checkout Recovery", "allow_incomplete_recovery"],
                        ["Meta CAPI & Google Tag Manager", "allow_capi_and_gtm"],
                        ["Custom Domain Support", "allow_custom_domain"],
                        ["Own Courier API Integration", "allow_own_courier_api"],
                        ["Hide Powered-By Badge", "hide_powered_by"],
                      ] as const
                    ).map(([label, key]) => (
                      <tr key={key}>
                        <td className="px-4 py-2.5 font-medium text-slate-700">{label}</td>
                        {sortedPlans.map((p) => (
                          <td key={p.id} className="px-4 py-2.5 text-center">
                            {p[key] ? (
                              <Check className="mx-auto h-4 w-4 text-[#0b5e56]" />
                            ) : (
                              <Minus className="mx-auto h-4 w-4 text-slate-300" />
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="border-t border-slate-200 bg-slate-50/70 py-14">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Frequently Asked Questions
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Everything you need to know about launching your dropshipping business in Bangladesh.
            </p>
          </div>

          <div className="mt-8 space-y-2.5">
            {copy.faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left text-sm font-bold text-slate-900 hover:bg-slate-50/70"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                        isOpen ? "rotate-180 text-[#0b5e56]" : ""
                      }`}
                    />
                  </button>
                  {isOpen ? (
                    <div className="border-t border-slate-100 px-4 py-3 text-xs leading-relaxed text-slate-600">
                      {item.a}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
