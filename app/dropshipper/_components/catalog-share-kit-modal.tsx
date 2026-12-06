"use client";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import {
  buildFacebookShareUrl,
  buildMessengerShareUrl,
  buildStoreProductUtmUrl,
  buildWhatsAppShareUrl,
  getMarketingKitDetail,
  getMarketingKitZipUrl,
  recordMarketingShare,
  updateMarketingFooter,
  type MarketingCaptionTemplate,
  type MarketingChannel,
  type MarketingKitDetail,
} from "@/lib/mart-api/dropshipper-marketing";
import { mediaUrl } from "@/lib/mart-api/media-url";

export function CatalogShareKitModal({
  productId,
  title,
  imageSrc,
  suggestedPrice,
  storeUrl,
  onClose,
}: {
  productId: string;
  title: string;
  imageSrc: string;
  suggestedPrice: number;
  storeUrl: string;
  shopName?: string;
  onClose: () => void;
}) {
  const { tx } = useI18n();
  const [kit, setKit] = useState<MarketingKitDetail | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [activeStyle, setActiveStyle] = useState<MarketingCaptionTemplate["style"]>("short");
  const [editedText, setEditedText] = useState("");
  const [footerDraft, setFooterDraft] = useState("");
  const [savingFooter, setSavingFooter] = useState(false);
  const [footerSaved, setFooterSaved] = useState(false);
  const [copied, setCopied] = useState<"caption" | "link" | null>(null);

  const loading = loadedId !== productId;

  useEffect(() => {
    let active = true;
    getMarketingKitDetail(productId)
      .then((detail) => {
        if (!active) return;
        setKit(detail);
        setError("");
        setActiveStyle("short");
        setEditedText(detail.captions[0]?.text ?? "");
        setFooterDraft(detail.marketing_footer ?? "");
        setLoadedId(productId);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load marketing kit.");
        setLoadedId(productId);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  function selectTemplate(style: MarketingCaptionTemplate["style"]) {
    setActiveStyle(style);
    const tpl = kit?.captions.find((c) => c.style === style);
    if (tpl) setEditedText(tpl.text);
  }

  async function trackShare(channel: MarketingChannel) {
    const updated = await recordMarketingShare(productId, channel);
    if (updated) {
      setKit((prev) => (prev ? { ...prev, stats: updated } : prev));
    }
  }

  async function copyText(text: string, kind: "caption" | "link") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
      void trackShare(kind === "caption" ? "copy_caption" : "copy_link");
    } catch {
      /* ignore */
    }
  }

  async function handleSaveFooter() {
    setSavingFooter(true);
    setFooterSaved(false);
    try {
      await updateMarketingFooter(footerDraft);
      const refreshed = await getMarketingKitDetail(productId);
      setKit(refreshed);
      const currentTpl =
        refreshed.captions.find((c) => c.style === activeStyle) ?? refreshed.captions[0];
      if (currentTpl) setEditedText(currentTpl.text);
      setFooterSaved(true);
      setTimeout(() => setFooterSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save footer.");
    } finally {
      setSavingFooter(false);
    }
  }

  function channelUrl(channel: string): string {
    if (kit?.store_slug && kit.product_slug) {
      return buildStoreProductUtmUrl(kit.store_slug, kit.product_slug, channel);
    }
    return kit?.store_product_url || storeUrl;
  }

  async function handleNativeShare() {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") return;
    const shareUrl = channelUrl("web_share");
    try {
      await navigator.share({
        title: kit?.product_title || title,
        text: editedText,
        url: shareUrl,
      });
      void trackShare("web_share");
    } catch {
      /* user cancelled */
    }
  }

  const fbUrl = channelUrl("facebook");
  const waUrl = channelUrl("whatsapp");
  const msgUrl = channelUrl("messenger");
  const copyLinkUrl = channelUrl("copy_link");
  const displayPrice = kit?.selling_price ?? suggestedPrice;
  const zipHref = getMarketingKitZipUrl(productId);
  const canWebShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <MaterialIcon name="campaign" className="text-[20px] text-[#0b5e56]" />
            <h3 className="text-base font-bold text-slate-900">{tx("Marketing Kit")}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label={tx("Close")}
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>

        {/* Product summary + lightweight stats */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
          {imageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={mediaUrl(imageSrc)}
              alt={title}
              className="h-14 w-14 rounded-lg border border-slate-200 bg-white object-cover"
            />
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-slate-900">{kit?.product_title || title}</p>
            <p className="text-sm font-semibold text-[#0b5e56]">
              ৳{displayPrice.toLocaleString("en-US")}
            </p>
          </div>
          {kit ? (
            <div className="flex items-center gap-3 text-center">
              <div className="rounded-lg bg-white px-2.5 py-1 border border-slate-200">
                <div className="text-xs font-bold text-slate-900">{kit.stats.shares}</div>
                <div className="text-[10px] text-slate-500">{tx("Shares")}</div>
              </div>
              <div className="rounded-lg bg-white px-2.5 py-1 border border-slate-200">
                <div className="text-xs font-bold text-slate-900">{kit.stats.visits}</div>
                <div className="text-[10px] text-slate-500">{tx("Visits")}</div>
              </div>
              <div className="rounded-lg bg-white px-2.5 py-1 border border-slate-200">
                <div className="text-xs font-bold text-emerald-700">{kit.stats.attributed_orders}</div>
                <div className="text-[10px] text-slate-500">{tx("Orders")}</div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Loading / Error / Warnings */}
        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500">
            {tx("Loading marketing kit...")}
          </div>
        ) : null}

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        ) : null}

        {kit?.store_disabled_reason ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {kit.store_disabled_reason}
          </div>
        ) : null}

        {kit?.price_warning ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {kit.price_warning}
          </div>
        ) : null}

        {!loading && kit ? (
          <>
            {/* 1-Click Share Actions */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">{tx("One-Click Share")}</p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={buildFacebookShareUrl(fbUrl, editedText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void trackShare("facebook")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1877F2] px-3 py-1.5 text-xs font-bold text-white hover:opacity-95"
                >
                  <MaterialIcon name="share" className="text-[15px]" />
                  Facebook
                </a>
                <a
                  href={buildWhatsAppShareUrl(editedText || waUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void trackShare("whatsapp")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-bold text-white hover:opacity-95"
                >
                  <MaterialIcon name="chat" className="text-[15px]" />
                  WhatsApp
                </a>
                <a
                  href={buildMessengerShareUrl(msgUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void trackShare("messenger")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0084FF] px-3 py-1.5 text-xs font-bold text-white hover:opacity-95"
                >
                  <MaterialIcon name="forum" className="text-[15px]" />
                  Messenger
                </a>
                <button
                  type="button"
                  onClick={() => void copyText(copyLinkUrl, "link")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <MaterialIcon name="link" className="text-[15px]" />
                  {copied === "link" ? tx("Link Copied!") : tx("Copy Store Link")}
                </button>
                {canWebShare ? (
                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <MaterialIcon name="ios_share" className="text-[15px]" />
                    {tx("More")}
                  </button>
                ) : null}
              </div>
            </div>

            {/* Bangla Caption Templates */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {kit.captions.map((tpl) => (
                    <button
                      key={tpl.style}
                      type="button"
                      onClick={() => selectTemplate(tpl.style)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        activeStyle === tpl.style
                          ? "bg-[#0b5e56] text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {tpl.label_bn}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(editedText, "caption")}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0b5e56] px-3 py-1 text-xs font-bold text-white hover:bg-[#094c45]"
                >
                  <MaterialIcon name="content_copy" className="text-[14px]" />
                  {copied === "caption" ? tx("Copied!") : tx("Copy Caption")}
                </button>
              </div>
              <textarea
                rows={7}
                value={editedText}
                onChange={(e) => setEditedText(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800 focus:border-[#0b5e56] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Remembered Custom Footer */}
            <div className="rounded-xl border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  {tx("Custom Caption Footer (saved for all products)")}
                </label>
                <button
                  type="button"
                  disabled={savingFooter}
                  onClick={() => void handleSaveFooter()}
                  className="rounded-lg border border-[#0b5e56] px-2.5 py-1 text-[11px] font-bold text-[#0b5e56] hover:bg-[#0b5e56]/5 disabled:opacity-50"
                >
                  {savingFooter
                    ? tx("Saving...")
                    : footerSaved
                      ? tx("Saved!")
                      : tx("Save Footer")}
                </button>
              </div>
              <input
                type="text"
                maxLength={300}
                value={footerDraft}
                onChange={(e) => setFooterDraft(e.target.value)}
                placeholder={tx("e.g. অর্ডার করতে ইনবক্স করুন অথবা কল করুন 017XXXXXXXX")}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800 focus:border-[#0b5e56] focus:outline-none"
              />
            </div>

            {/* Media Pack Download */}
            <div className="rounded-xl border border-slate-200 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-800">
                    {tx("Product Media Pack")} ({kit.media.length})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {tx("Clean product photos + Bangla caption.txt inside one ZIP.")}
                  </p>
                </div>
                <a
                  href={zipHref}
                  download
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <MaterialIcon name="folder_zip" className="text-[16px]" />
                  {tx("Download All (.zip)")}
                </a>
              </div>

              {kit.media.length === 0 ? (
                <p className="text-xs text-amber-700">
                  {tx("No downloadable images are attached to this product yet.")}
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {kit.media.slice(0, 10).map((item) => (
                    <a
                      key={item.url}
                      href={mediaUrl(item.url)}
                      download={item.filename}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                      title={item.filename}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={mediaUrl(item.url)}
                        alt={item.filename}
                        className="h-16 w-full object-cover transition group-hover:scale-105"
                      />
                      <span className="absolute bottom-0 inset-x-0 bg-slate-900/65 px-1 py-0.5 text-center text-[9px] font-semibold text-white truncate">
                        {item.filename}
                      </span>
                    </a>
                  ))}
                </div>
              )}

              {kit.oversized_media.length > 0 ? (
                <div className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600 space-y-1">
                  <p className="font-semibold text-slate-700">
                    {tx("Large files (download individually):")}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {kit.oversized_media.map((m) => (
                      <a
                        key={m.url}
                        href={mediaUrl(m.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline text-[#0b5e56]"
                      >
                        {m.filename}
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
