"use client";

import { useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import {
  buildBanglaFacebookCaption,
  buildWhatsAppShareText,
} from "@/lib/mart-api/dropshipper-portal-ux";

export function CatalogShareKitModal({
  title,
  imageSrc,
  suggestedPrice,
  storeUrl,
  shopName,
  onClose,
}: {
  title: string;
  imageSrc: string;
  suggestedPrice: number;
  storeUrl: string;
  shopName: string;
  onClose: () => void;
}) {
  const { tx } = useI18n();
  const [copied, setCopied] = useState<"fb" | "wa" | null>(null);

  const fbCaption = buildBanglaFacebookCaption({
    title,
    price: suggestedPrice,
    storeUrl,
    shopName,
  });
  const waText = buildWhatsAppShareText({
    title,
    price: suggestedPrice,
    storeUrl,
  });

  async function copy(text: string, kind: "fb" | "wa") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-bold text-slate-900">{tx("Share Kit")}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          {imageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageSrc}
              alt={title}
              className="h-14 w-14 rounded-lg border border-slate-200 object-cover"
            />
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-900">{title}</p>
            <p className="text-xs font-semibold text-[#0b5e56]">
              ৳{suggestedPrice.toLocaleString("en-US")}
            </p>
          </div>
          {imageSrc ? (
            <a
              href={imageSrc}
              download
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {tx("Download Image")}
            </a>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              {tx("Bangla Facebook Caption")}
            </span>
            <button
              type="button"
              onClick={() => void copy(fbCaption, "fb")}
              className="rounded-lg bg-[#0b5e56] px-2.5 py-1 text-[11px] font-bold text-white"
            >
              {copied === "fb" ? tx("Copied!") : tx("Copy Caption")}
            </button>
          </div>
          <textarea
            readOnly
            rows={4}
            value={fbCaption}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-800"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">{tx("WhatsApp Message")}</span>
            <button
              type="button"
              onClick={() => void copy(waText, "wa")}
              className="rounded-lg border border-emerald-600 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800"
            >
              {copied === "wa" ? tx("Copied!") : tx("Copy WhatsApp")}
            </button>
          </div>
          <textarea
            readOnly
            rows={2}
            value={waText}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-800"
          />
        </div>
      </div>
    </div>
  );
}
