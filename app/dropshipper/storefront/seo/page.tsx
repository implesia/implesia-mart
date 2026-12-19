"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  SEO_DESCRIPTION_MAX_LEN,
  SEO_TITLE_MAX_LEN,
  buildStoreSeoUpdatePayload,
  validateStoreSeoTracking,
  type StoreSeoValidationErrors,
} from "@/lib/dropshipper/seo-validation";
import { useI18n } from "@/lib/i18n/provider";
import { getMyStore, updateMyStoreSeoTracking } from "@/lib/mart-api/dropshipper-store";

import { useDropshipperPortal } from "../../_components/dropshipper-shell";
import { StorefrontSuiteBar } from "../_components/storefront-suite-bar";

export default function StorefrontSeoTrackingPage() {
  const { locale, tx } = useI18n();
  const isBn = locale === "bn";
  const { profile, storeSlug, subscription } = useDropshipperPortal();
  const allowCapiGtm = subscription?.plan.allow_capi_and_gtm ?? false;

  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [googleSiteVerification, setGoogleSiteVerification] = useState("");
  const [bingSiteVerification, setBingSiteVerification] = useState("");
  const [metaPixelId, setMetaPixelId] = useState("");
  const [metaCapiToken, setMetaCapiToken] = useState("");
  const [hasMetaCapiToken, setHasMetaCapiToken] = useState(false);
  const [clearMetaCapiToken, setClearMetaCapiToken] = useState(false);
  const [metaTestEventCode, setMetaTestEventCode] = useState("");
  const [gtmId, setGtmId] = useState("");
  const [ga4MeasurementId, setGa4MeasurementId] = useState("");
  const [tiktokPixelId, setTiktokPixelId] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<StoreSeoValidationErrors>({});
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const s = await getMyStore();
        if (!active) return;
        setSeoTitle(s.seoTitle);
        setSeoDescription(s.seoDescription);
        setGoogleSiteVerification(s.googleSiteVerification ?? "");
        setBingSiteVerification(s.bingSiteVerification ?? "");
        setMetaPixelId(s.metaPixelId ?? "");
        setHasMetaCapiToken(s.hasMetaCapiToken);
        setClearMetaCapiToken(false);
        setMetaTestEventCode(s.metaTestEventCode ?? "");
        setGtmId(s.gtmId ?? "");
        setGa4MeasurementId(s.ga4MeasurementId ?? "");
        setTiktokPixelId(s.tiktokPixelId ?? "");
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : isBn
                ? "SEO সেটিংস লোড করা যায়নি।"
                : "Failed to load SEO settings.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [isBn]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSavedMsg("");

    const input = {
      seoTitle,
      seoDescription,
      googleSiteVerification,
      bingSiteVerification,
      metaPixelId,
      metaCapiToken,
      metaTestEventCode,
      gtmId,
      ga4MeasurementId,
      tiktokPixelId,
      allowCapiGtm,
    };
    const nextErrors = validateStoreSeoTracking(input, locale);
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setError(
        isBn
          ? "অনুগ্রহ করে লাল চিহ্নিত ফিল্ডগুলো সঠিক ফরম্যাটে দিন।"
          : "Please fix the highlighted format errors before saving.",
      );
      return;
    }

    setSaving(true);
    try {
      const payload = buildStoreSeoUpdatePayload({
        ...input,
        clearMetaCapiToken,
      });
      const updated = await updateMyStoreSeoTracking(payload);
      setHasMetaCapiToken(updated.hasMetaCapiToken);
      setMetaCapiToken("");
      setClearMetaCapiToken(false);
      setSavedMsg(
        isBn
          ? "SEO এবং ট্র্যাকিং পিক্সেল সফলভাবে সেভ হয়েছে।"
          : "SEO & tracking pixels saved cleanly.",
      );
      setTimeout(() => setSavedMsg(""), 3500);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isBn
            ? "SEO ও ট্র্যাকিং সেভ করা যায়নি।"
            : "Failed to save SEO & tracking.",
      );
    } finally {
      setSaving(false);
    }
  }

  const serpTitle = seoTitle.trim() || profile.shopName || storeSlug || "Your Storefront";
  const serpDesc =
    seoDescription.trim() ||
    (isBn
      ? `${serpTitle}-এ দ্রুত ক্যাশ অন ডেলিভারিসহ পছন্দের পণ্য অর্ডার করুন।`
      : `Shop online at ${serpTitle} with fast Cash on Delivery across Bangladesh.`);
  const serpUrl = `https://mart.implesia.com/s/${storeSlug || profile.shopSlug || "your-shop"}`;

  const trackingStatuses = useMemo(
    () => [
      {
        label: "Meta Pixel",
        active: Boolean(metaPixelId.trim()),
        locked: false,
      },
      {
        label: "Meta Server CAPI",
        active: allowCapiGtm && !clearMetaCapiToken && (hasMetaCapiToken || Boolean(metaCapiToken.trim())),
        locked: !allowCapiGtm,
      },
      {
        label: "GA4 Analytics",
        active: Boolean(ga4MeasurementId.trim()),
        locked: false,
      },
      {
        label: "Google Tag Manager",
        active: allowCapiGtm && Boolean(gtmId.trim()),
        locked: !allowCapiGtm,
      },
      {
        label: "TikTok Pixel",
        active: Boolean(tiktokPixelId.trim()),
        locked: false,
      },
      {
        label: isBn ? "Google / Bing ভেরিফিকেশন" : "Google / Bing Verification",
        active: Boolean(googleSiteVerification.trim() || bingSiteVerification.trim()),
        locked: false,
      },
    ],
    [
      allowCapiGtm,
      bingSiteVerification,
      clearMetaCapiToken,
      ga4MeasurementId,
      googleSiteVerification,
      gtmId,
      hasMetaCapiToken,
      isBn,
      metaCapiToken,
      metaPixelId,
      tiktokPixelId,
    ],
  );

  if (loading) {
    return <div className="p-8 text-center text-xs text-slate-500">{tx("Loading SEO & Tracking...")}</div>;
  }

  return (
    <form onSubmit={handleSave} noValidate className="w-full space-y-5">
      <StorefrontSuiteBar />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{tx("SEO & Ad Tracking")}</h1>
          <p className="text-xs text-slate-500">
            {tx("Configure Google Search metadata, Meta Pixel, Server-Side Conversions API (CAPI), GA4, GTM, and TikTok Pixel.")}
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[#0b5e56] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#094c45] disabled:opacity-50"
        >
          {saving ? tx("Saving...") : tx("Save SEO & Tracking")}
        </button>
      </div>

      {savedMsg ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {savedMsg}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 8 Columns: Forms */}
        <div className="space-y-5 lg:col-span-8">
          {/* Search SEO */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900">{tx("Search Engine Optimization (SEO)")}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">{tx("SEO Meta Title")}</label>
                  <span className="text-[11px] tabular-nums text-slate-400">
                    {seoTitle.length} / {SEO_TITLE_MAX_LEN}
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={SEO_TITLE_MAX_LEN}
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder={tx("Your Shop Name — Best Gadgets & Fashion in BD")}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#0b5e56] focus:outline-none"
                />
                {fieldErrors.seoTitle ? (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.seoTitle}</p>
                ) : null}
              </div>
              <div className="sm:col-span-2">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    {tx("SEO Meta Description")}
                  </label>
                  <span className="text-[11px] tabular-nums text-slate-400">
                    {seoDescription.length} / {SEO_DESCRIPTION_MAX_LEN}
                  </span>
                </div>
                <textarea
                  rows={2}
                  maxLength={SEO_DESCRIPTION_MAX_LEN}
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  placeholder={tx("Shop trending products with fast Cash on Delivery across Bangladesh.")}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#0b5e56] focus:outline-none"
                />
                {fieldErrors.seoDescription ? (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    {fieldErrors.seoDescription}
                  </p>
                ) : null}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Google Site Verification Code")}
                </label>
                <input
                  type="text"
                  value={googleSiteVerification}
                  onChange={(e) => setGoogleSiteVerification(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#0b5e56] focus:outline-none"
                />
                {fieldErrors.googleSiteVerification ? (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    {fieldErrors.googleSiteVerification}
                  </p>
                ) : null}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Bing Webmaster Verification Code")}
                </label>
                <input
                  type="text"
                  value={bingSiteVerification}
                  onChange={(e) => setBingSiteVerification(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#0b5e56] focus:outline-none"
                />
                {fieldErrors.bingSiteVerification ? (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    {fieldErrors.bingSiteVerification}
                  </p>
                ) : null}
              </div>
            </div>
          </section>

          {/* Ad Tracking */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">{tx("Marketing Pixels & Server CAPI")}</h2>
              {!allowCapiGtm ? (
                <Link
                  href="/dropshipper/billing"
                  className="rounded-full bg-[#d6f7f5] px-3 py-1 text-[11px] font-bold text-[#0b5e56] hover:bg-[#2bc0b5]/30"
                >
                  {tx("Upgrade to Growth for Meta CAPI & GTM →")}
                </Link>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Meta (Facebook) Pixel ID")}
                </label>
                <input
                  type="text"
                  value={metaPixelId}
                  onChange={(e) => setMetaPixelId(e.target.value)}
                  placeholder="123456789012345"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#0b5e56] focus:outline-none"
                />
                {fieldErrors.metaPixelId ? (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    {fieldErrors.metaPixelId}
                  </p>
                ) : null}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("GA4 Measurement ID")}
                </label>
                <input
                  type="text"
                  value={ga4MeasurementId}
                  onChange={(e) => setGa4MeasurementId(e.target.value)}
                  placeholder={tx("G-XXXXXXXXXX")}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#0b5e56] focus:outline-none"
                />
                {fieldErrors.ga4MeasurementId ? (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    {fieldErrors.ga4MeasurementId}
                  </p>
                ) : null}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("TikTok Pixel ID")}
                </label>
                <input
                  type="text"
                  value={tiktokPixelId}
                  onChange={(e) => setTiktokPixelId(e.target.value)}
                  placeholder="CXXXXXXXXXXXXXXX"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#0b5e56] focus:outline-none"
                />
                {fieldErrors.tiktokPixelId ? (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    {fieldErrors.tiktokPixelId}
                  </p>
                ) : null}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Google Tag Manager (GTM) ID")} {!allowCapiGtm ? tx("(Growth+)") : ""}
                </label>
                <input
                  type="text"
                  disabled={!allowCapiGtm}
                  value={gtmId}
                  onChange={(e) => setGtmId(e.target.value)}
                  placeholder={tx("GTM-XXXXXXX")}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#0b5e56] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                />
                {fieldErrors.gtmId ? (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">{fieldErrors.gtmId}</p>
                ) : null}
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    {tx("Meta Conversions API (CAPI) Token")} {!allowCapiGtm ? tx("(Growth+)") : ""}
                  </label>
                  {hasMetaCapiToken ? (
                    <button
                      type="button"
                      onClick={() => {
                        setClearMetaCapiToken((prev) => !prev);
                        setMetaCapiToken("");
                      }}
                      className="text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      {clearMetaCapiToken
                        ? isBn
                          ? "মুছা বাতিল করুন"
                          : "Undo remove"
                        : isBn
                          ? "সংরক্ষিত টোকেন মুছুন"
                          : "Remove saved token"}
                    </button>
                  ) : null}
                </div>
                <input
                  type="password"
                  disabled={!allowCapiGtm || clearMetaCapiToken}
                  value={metaCapiToken}
                  onChange={(e) => {
                    setMetaCapiToken(e.target.value);
                    if (clearMetaCapiToken) setClearMetaCapiToken(false);
                  }}
                  placeholder={
                    clearMetaCapiToken
                      ? isBn
                        ? "সেভ করলে টোকেনটি মুছে যাবে"
                        : "Token will be removed on save"
                      : hasMetaCapiToken
                        ? isBn
                          ? "•••••••• (সংরক্ষিত — বদলাতে নতুন টোকেন দিন)"
                          : "•••••••• (saved — paste new to replace)"
                        : "EAA..."
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#0b5e56] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                />
                {fieldErrors.metaCapiToken ? (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    {fieldErrors.metaCapiToken}
                  </p>
                ) : null}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Meta Test Event Code (Optional)")} {!allowCapiGtm ? tx("(Growth+)") : ""}
                </label>
                <input
                  type="text"
                  disabled={!allowCapiGtm}
                  value={metaTestEventCode}
                  onChange={(e) => setMetaTestEventCode(e.target.value)}
                  placeholder="TEST12345"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#0b5e56] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                />
                {fieldErrors.metaTestEventCode ? (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    {fieldErrors.metaTestEventCode}
                  </p>
                ) : null}
              </div>
            </div>
          </section>
        </div>

        {/* Right 4 Columns: Live SERP Preview + Pixel Checklist */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="sticky top-20 space-y-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <MaterialIcon name="search" className="text-[16px] text-[#0b5e56]" />
                {isBn ? "Google সার্চ প্রিভিউ" : "Google Search Preview"}
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-1">
                <p className="truncate text-[11px] text-emerald-700">{serpUrl}</p>
                <p className="line-clamp-1 text-sm font-bold text-indigo-700">{serpTitle}</p>
                <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">{serpDesc}</p>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
              <h3 className="text-xs font-bold text-slate-900">
                {isBn ? "ট্র্যাকিং স্ট্যাটাস সারাংশ" : "Tracking Status Checklist"}
              </h3>
              <ul className="space-y-2 text-xs">
                {trackingStatuses.map((item) => (
                  <li key={item.label} className="flex items-center justify-between gap-2">
                    <span className="text-slate-700">{item.label}</span>
                    {item.locked ? (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        Growth+
                      </span>
                    ) : item.active ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        {isBn ? "চালু" : "Active"}
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        {isBn ? "সেট নেই" : "Not set"}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </aside>
      </div>
    </form>
  );
}
