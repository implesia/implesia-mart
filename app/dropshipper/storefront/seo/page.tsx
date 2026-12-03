"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  getMyStore,
  updateMyStoreSeoTracking,
} from "@/lib/mart-api/dropshipper-store";

import { useDropshipperPortal } from "../../_components/dropshipper-shell";
import { useI18n } from "@/lib/i18n/provider";

export default function StorefrontSeoTrackingPage() {
  const { tx } = useI18n();
  const { subscription } = useDropshipperPortal();
  const allowCapiGtm = subscription?.plan.allow_capi_and_gtm ?? false;

  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [googleSiteVerification, setGoogleSiteVerification] = useState("");
  const [bingSiteVerification, setBingSiteVerification] = useState("");
  const [metaPixelId, setMetaPixelId] = useState("");
  const [metaCapiToken, setMetaCapiToken] = useState("");
  const [hasMetaCapiToken, setHasMetaCapiToken] = useState(false);
  const [metaTestEventCode, setMetaTestEventCode] = useState("");
  const [gtmId, setGtmId] = useState("");
  const [ga4MeasurementId, setGa4MeasurementId] = useState("");
  const [tiktokPixelId, setTiktokPixelId] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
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
        setMetaTestEventCode(s.metaTestEventCode ?? "");
        setGtmId(s.gtmId ?? "");
        setGa4MeasurementId(s.ga4MeasurementId ?? "");
        setTiktokPixelId(s.tiktokPixelId ?? "");
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load SEO settings.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      const updated = await updateMyStoreSeoTracking({
        seoTitle: seoTitle.trim(),
        seoDescription: seoDescription.trim(),
        googleSiteVerification: googleSiteVerification.trim() || null,
        bingSiteVerification: bingSiteVerification.trim() || null,
        metaPixelId: metaPixelId.trim() || null,
        ...(allowCapiGtm && metaCapiToken.trim() ? { metaCapiToken: metaCapiToken.trim() } : {}),
        ...(allowCapiGtm ? { metaTestEventCode: metaTestEventCode.trim() || null } : {}),
        ...(allowCapiGtm ? { gtmId: gtmId.trim() || null } : {}),
        ga4MeasurementId: ga4MeasurementId.trim() || null,
        tiktokPixelId: tiktokPixelId.trim() || null,
      });
      setHasMetaCapiToken(updated.hasMetaCapiToken);
      setMetaCapiToken("");
      setSavedMsg("SEO & tracking pixels saved cleanly.");
      setTimeout(() => setSavedMsg(""), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save SEO & tracking.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-xs text-slate-500">{tx("Loading SEO &amp; Tracking...")}</div>;
  }

  return (
    <form onSubmit={handleSave} className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{tx("SEO &amp; Ad Tracking")}</h1>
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
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Search SEO */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h2 className="text-sm font-bold text-slate-900">{tx("Search Engine Optimization (SEO)")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("SEO Meta Title")}</label>
            <input
              type="text"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              placeholder={tx("Your Shop Name — Best Gadgets & Fashion in BD")}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#0b5e56] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("SEO Meta Description")}
            </label>
            <textarea
              rows={2}
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              placeholder={tx("Shop trending products with fast Cash on Delivery across Bangladesh.")}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#0b5e56] focus:outline-none"
            />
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
          </div>
        </div>
      </section>

      {/* Ad Tracking */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">{tx("Marketing Pixels &amp; Server CAPI")}</h2>
          {!allowCapiGtm ? (
            <Link
              href="/dropshipper/billing"
              className="rounded-full bg-[#d6f7f5] px-3 py-1 text-[11px] font-bold text-[#0b5e56] hover:bg-[#2bc0b5]/30"
            >
              {tx("Upgrade to Growth for Meta CAPI &amp; GTM →")}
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
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Meta Conversions API (CAPI) Token")} {!allowCapiGtm ? tx("(Growth+)") : ""}
            </label>
            <input
              type="password"
              disabled={!allowCapiGtm}
              value={metaCapiToken}
              onChange={(e) => setMetaCapiToken(e.target.value)}
              placeholder={hasMetaCapiToken ? "•••••••• (saved — paste new to replace)" : "EAA..."}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#0b5e56] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Meta Test Event Code (Optional)")}
            </label>
            <input
              type="text"
              disabled={!allowCapiGtm}
              value={metaTestEventCode}
              onChange={(e) => setMetaTestEventCode(e.target.value)}
              placeholder="TEST12345"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#0b5e56] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
            />
          </div>
        </div>
      </section>
    </form>
  );
}
