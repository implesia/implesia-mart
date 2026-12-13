"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ChevronDown, Minus, Sparkles } from "lucide-react";

import { useI18n } from "@/lib/i18n/provider";
import { buildDropshippingCopy } from "@/lib/dropshipper-storefront/dropshipping-copy";
import {
  BUSINESS_WHITE_LABEL_COPY,
  LAUNCH_FEATURES_HEADING,
  planHighlightBadge,
} from "@/lib/dropshipper/plan-labels";
import {
  DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS,
  type DropshipperPlan,
  type PublicDropshippingSettings,
} from "@/lib/mart-api/dropshipper-hybrid";

type Props = {
  plans: DropshipperPlan[];
  settings?: PublicDropshippingSettings;
};

function formatLimit(val: number | null | undefined, suffix: string, unlimitedLabel: string): string {
  if (val === null || val === undefined) return `${unlimitedLabel} ${suffix}`;
  return `${val} ${suffix}`;
}

export function DropshippingPricingSection({
  plans,
  settings = DEFAULT_PUBLIC_DROPSHIPPING_SETTINGS,
}: Props) {
  const { locale: lang, tx } = useI18n();
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const copy = buildDropshippingCopy(settings);

  const launchFreeMode = Boolean(settings.launch_free_mode);
  const sortedPlans = [...plans]
    .filter((p) => p.is_active && p.is_public !== false)
    .sort((a, b) => a.sort_order - b.sort_order);

  const unlimitedLabel = lang === "bn" ? "আনলিমিটেড" : "Unlimited";

  return (
    <>
      {/* Pricing Plans */}
      <section id="plans" className="scroll-mt-20 py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#d6f7f5] px-3 py-1 text-xs font-bold text-[#0b5e56]">
              <Sparkles className="h-3.5 w-3.5" />
              {launchFreeMode ? tx("Launch Offer — Free For All") : tx("Transparent SaaS Pricing")}
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              {launchFreeMode
                ? tx(LAUNCH_FEATURES_HEADING)
                : tx("Start Free Forever. Upgrade Only As You Scale.")}
            </h2>
            <p className="mt-2 text-sm text-slate-600">{copy.pricingSubtitle}</p>

            {launchFreeMode ? (
              <div className="mt-5 rounded-2xl border border-[#2bc0b5]/50 bg-[#d6f7f5]/50 px-5 py-4 text-sm text-[#0b5e56]">
                <p className="font-bold">
                  {tx("Launch Mode is currently active — every approved dropshipper gets all storefront templates, landing funnels, CAPI/GTM, and profit analytics at ৳0.")}
                </p>
                <Link
                  href="/dropshipper/apply"
                  className="mt-3 inline-flex items-center rounded-xl bg-[#0b5e56] px-5 py-2 text-xs font-bold text-white hover:bg-[#094c45]"
                >
                  {tx("Start Free Now")}
                </Link>
              </div>
            ) : (
              /* Monthly / Yearly Toggle */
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
                  {tx("Monthly")}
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
                  {tx("Yearly")}
                  <span className="rounded-full bg-[#0b5e56] px-2 py-0.5 text-[10px] font-bold text-white">
                    {tx("Save 2 Months")}
                  </span>
                </button>
              </div>
            )}
          </div>

          {sortedPlans.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-medium text-slate-600">
                {tx("Plans are loading dynamically from our live server. You can apply right away to start on the Free Starter plan.")}
              </p>
              <Link
                href="/dropshipper/apply"
                className="mt-4 inline-flex items-center rounded-xl bg-[#0b5e56] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#094c45]"
              >
                {tx("Start Free Now")}
              </Link>
            </div>
          ) : (
            <>
              <div
                className={`mt-10 grid gap-6 ${
                  sortedPlans.length === 1
                    ? "mx-auto max-w-md"
                    : sortedPlans.length === 2
                      ? "mx-auto max-w-4xl lg:grid-cols-2"
                      : "lg:grid-cols-3"
                }`}
              >
                {sortedPlans.map((plan) => {
                  const badgeText = planHighlightBadge(plan);
                  const isPopular = Boolean(badgeText) || plan.slug === "growth";
                  const rawPrice = cycle === "yearly" ? plan.yearly_price : plan.monthly_price;
                  const isTbd =
                    rawPrice === null ||
                    (cycle === "yearly" ? Boolean(plan.yearly_price_tbd) : Boolean(plan.monthly_price_tbd));
                  const isFree = !isTbd && rawPrice === 0;
                  const displayName = lang === "bn" && plan.name_bn ? plan.name_bn : plan.name;
                  const displayDesc =
                    lang === "bn" && plan.description_bn
                      ? plan.description_bn
                      : plan.description || tx("Everything you need to run your dropshipping store.");
                  return (
                    <div
                      key={plan.id}
                      className={`relative flex flex-col rounded-2xl border p-6 transition ${
                        isPopular
                          ? "border-[#0b5e56] bg-white shadow-lg ring-1 ring-[#0b5e56]/20"
                          : "border-slate-200 bg-white shadow-xs"
                      }`}
                    >
                      {badgeText ? (
                        <span className="absolute -top-3 right-5 rounded-full bg-[#0b5e56] px-3 py-0.5 text-[11px] font-bold text-white shadow-xs">
                          {badgeText ? tx(badgeText) : null}
                        </span>
                      ) : null}

                      <div>
                        <h3 className="text-lg font-extrabold text-slate-900">{displayName}</h3>
                        <p className="mt-1 min-h-[36px] text-xs text-slate-600">{displayDesc}</p>
                      </div>

                      <div className="mt-5 flex items-baseline gap-1.5 border-b border-slate-100 pb-5">
                        {isTbd ? (
                          <span className="text-2xl font-black tracking-tight text-amber-700">
                            {lang === "bn" ? "শীঘ্রই" : "Coming soon"}
                          </span>
                        ) : (
                          <>
                            <span className="text-3xl font-black tracking-tight text-slate-900">
                              ৳{(rawPrice ?? 0).toLocaleString("en-US")}
                            </span>
                            <span className="text-xs font-semibold text-slate-500">
                              {isFree
                                ? tx("/ forever")
                                : cycle === "yearly"
                                  ? tx("/ year")
                                  : tx("/ month")}
                            </span>
                          </>
                        )}
                      </div>

                      <ul className="mt-5 flex-1 space-y-2.5 text-xs text-slate-700">
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          <span>{tx("Unlimited Implesia Wholesale Products")}</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          <span>
                            {plan.max_templates === null || plan.max_templates === undefined
                              ? tx("All Branded Storefront Templates")
                              : `${plan.max_templates} ${tx("Branded Storefront Template")}`}
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          <span>
                            {formatLimit(
                              plan.max_external_products,
                              tx("External Products"),
                              unlimitedLabel,
                            )}
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          <span>
                            {formatLimit(
                              plan.max_monthly_offline_orders,
                              tx("Offline Orders / mo"),
                              unlimitedLabel,
                            )}
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          {plan.allow_landing_funnel ? (
                            <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          ) : (
                            <Minus className="h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          <span className={plan.allow_landing_funnel ? "" : "text-slate-400"}>
                            {tx("1-Page High-Conversion Landing Funnels")}
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          {plan.allow_incomplete_recovery ? (
                            <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          ) : (
                            <Minus className="h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          <span className={plan.allow_incomplete_recovery ? "" : "text-slate-400"}>
                            {tx("Incomplete Checkout Recovery CRM")}
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          {plan.allow_capi_and_gtm ? (
                            <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          ) : (
                            <Minus className="h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          <span className={plan.allow_capi_and_gtm ? "" : "text-slate-400"}>
                            {tx("Meta Conversions API (CAPI) & GTM")}
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          {plan.allow_ad_profit_analytics ? (
                            <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          ) : (
                            <Minus className="h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          <span className={plan.allow_ad_profit_analytics ? "" : "text-slate-400"}>
                            {tx("Ad-Spend & True Net Profit Analytics")}
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          {plan.hide_powered_by ? (
                            <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                          ) : (
                            <Minus className="h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          <span className={plan.hide_powered_by ? "" : "text-slate-400"}>
                            {tx("Remove Powered-By Branding")}
                          </span>
                        </li>
                        {plan.slug === "business" ? (
                          <li className="flex items-center gap-2">
                            <Check className="h-4 w-4 shrink-0 text-[#0b5e56]" />
                            <span>{tx(BUSINESS_WHITE_LABEL_COPY)}</span>
                          </li>
                        ) : null}
                      </ul>

                      <Link
                        href={`/dropshipper/apply?plan=${encodeURIComponent(plan.slug)}`}
                        className={`mt-6 inline-flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                          isPopular
                            ? "bg-[#0b5e56] text-white hover:bg-[#094c45]"
                            : "border border-slate-300 bg-white text-slate-900 hover:border-[#0b5e56] hover:text-[#0b5e56]"
                        }`}
                      >
                        {isFree
                          ? tx("Start Free Now")
                          : isTbd
                            ? tx("Start Free & Upgrade Later")
                            : `${tx("Get Started with")} ${displayName}`}
                      </Link>
                    </div>
                  );
                })}
              </div>

              {/* Feature Comparison Table */}
              {sortedPlans.length > 1 ? (
                <div className="mt-10 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80">
                        <th className="px-4 py-3 font-bold text-slate-700">
                          {tx("Feature Comparison")}
                        </th>
                        {sortedPlans.map((p) => (
                          <th
                            key={p.id}
                            className="px-4 py-3 text-center font-extrabold text-slate-900"
                          >
                            {lang === "bn" && p.name_bn ? p.name_bn : p.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="px-4 py-2.5 font-medium text-slate-700">
                          {tx("Storefront Templates")}
                        </td>
                        {sortedPlans.map((p) => (
                          <td key={p.id} className="px-4 py-2.5 text-center font-semibold text-slate-900">
                            {p.max_templates === null || p.max_templates === undefined
                              ? unlimitedLabel
                              : p.max_templates}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-medium text-slate-700">
                          {tx("External Products")}
                        </td>
                        {sortedPlans.map((p) => (
                          <td key={p.id} className="px-4 py-2.5 text-center font-semibold text-slate-900">
                            {p.max_external_products === null ? unlimitedLabel : p.max_external_products}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="px-4 py-2.5 font-medium text-slate-700">
                          {tx("Monthly Offline Orders")}
                        </td>
                        {sortedPlans.map((p) => (
                          <td key={p.id} className="px-4 py-2.5 text-center font-semibold text-slate-900">
                            {p.max_monthly_offline_orders === null
                              ? unlimitedLabel
                              : p.max_monthly_offline_orders}
                          </td>
                        ))}
                      </tr>
                      {(
                        [
                          [tx("1-Page Landing Funnels"), "allow_landing_funnel"],
                          [tx("Incomplete Checkout Recovery"), "allow_incomplete_recovery"],
                          [tx("Meta CAPI & Google Tag Manager"), "allow_capi_and_gtm"],
                          [tx("Ad-Spend & True Net Profit Analytics"), "allow_ad_profit_analytics"],
                          [tx("Custom Domain Support"), "allow_custom_domain"],
                          [tx("Hide Powered-By Badge"), "hide_powered_by"],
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
              ) : null}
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
