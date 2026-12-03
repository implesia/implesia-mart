"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  deletePaymentQr,
  getAdminPaymentSettings,
  uploadPaymentQr,
} from "@/lib/mart-api/payment-settings";
import { MartApiError } from "@/lib/mart-api/products";
import { BANGLA_QR_HINT, type PaymentSettings } from "@/lib/payment";
import { cn } from "@/lib/utils";

import { AdminLoading, AdminNotice, AdminPageHeader, adminButtonClass } from "../../../_components/admin-ui";
import { useConfirmDelete } from "../../../_components/confirm-delete";
import { uploadImage } from "../../../_components/image-field";
import { Card } from "../../footer/_components/footer-editor";
import { useI18n } from "@/lib/i18n/provider";

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

export function PaymentQrEditor() {
  const { tx } = useI18n();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState<PaymentSettings | null>(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<"upload" | "delete" | null>(null);
  const [dragging, setDragging] = useState(false);
  const confirmDelete = useConfirmDelete();

  useEffect(() => {
    let cancelled = false;
    getAdminPaymentSettings()
      .then((next) => {
        if (!cancelled) setSaved(next);
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(e instanceof MartApiError ? e.message : "Could not load the payment QR.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const header = (
    <AdminPageHeader
      title={tx("Payment QR")}
      description={tx("Manage the storewide Bangla QR image shown on product pages and in checkout under the “Bangla QR” payment option.")}
      action={
        <a
          href="/checkout"
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-white px-4 text-sm font-medium text-neutral-800 ring-1 ring-neutral-200 transition-colors hover:bg-neutral-50 sm:w-auto"
        >
          {tx("View checkout")}
          <MaterialIcon name="open_in_new" className="text-[18px]" />
        </a>
      }
    />
  );

  if (loadError) {
    return (
      <div className="min-w-0 space-y-4">
        {header}
        <AdminNotice tone="warning">{loadError}</AdminNotice>
      </div>
    );
  }
  if (!saved) {
    return (
      <div className="min-w-0 space-y-4">
        {header}
        <AdminLoading />
      </div>
    );
  }

  async function handleFile(file: File | undefined) {
    if (!file || busy) return;
    setError("");
    setNotice("");
    try {
      // Same type and size checks as the other image fields; the API checks the bytes too.
      URL.revokeObjectURL(await uploadImage(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Use a JPG, PNG, WEBP, or GIF image.");
      return;
    }
    setBusy("upload");
    try {
      const next = await uploadPaymentQr(file);
      setSaved(next);
      setNotice("Saved. The QR is live on the product pages and in checkout.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not upload the payment QR.");
    } finally {
      setBusy(null);
    }
  }

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    await handleFile(file);
  }

  function onDelete() {
    if (busy) return;
    setError("");
    setNotice("");
    void confirmDelete({
      title: "Remove the payment QR?",
      description: "The QR card on product pages and the Bangla QR checkout option will be hidden immediately.",
      confirmLabel: "Remove QR",
      successMessage: "Removed. The QR card and the Bangla QR checkout option are hidden.",
      errorMessage: "Could not remove the payment QR.",
      onConfirm: async () => {
        setBusy("delete");
        try {
          const next = await deletePaymentQr();
          setSaved(next);
          setNotice("Removed. The QR card and the Bangla QR checkout option are hidden.");
        } finally {
          setBusy(null);
        }
      },
    });
  }

  const qr = saved.qrSrc;

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      {header}

      {/* Quick overview strip */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-neutral-200/90">
          <span
            className={cn(
              "inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
              qr ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-500",
            )}
          >
            <MaterialIcon name="qr_code_2" className="text-[20px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Bangla QR status")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950">
              {qr ? tx("Active (Live)") : tx("Hidden (No QR)")}
            </p>
          </div>
          <span
            className={cn("size-2 shrink-0 rounded-full", qr ? "bg-emerald-500" : "bg-neutral-300")}
            aria-hidden
          />
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-neutral-200/90">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MaterialIcon name="storefront" className="text-[20px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Product pages")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950">
              {qr ? tx("Shown beside price") : tx("Hidden")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-neutral-200/90">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <MaterialIcon name="payments" className="text-[20px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Checkout option")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950">
              {qr ? tx("Bangla QR enabled") : tx("Hidden")}
            </p>
          </div>
        </div>
      </div>

      {/* Live storefront placement preview */}
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0b2628] via-[#0d3133] to-[#081718] p-4 text-white shadow-sm ring-1 ring-white/10 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-emerald-300 ring-1 ring-white/15">
              <MaterialIcon name="visibility" className="text-[18px]" />
            </span>
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-white sm:text-base">
                {tx("Storefront placement preview")}
              </h2>
              <p className="text-xs text-white/65">
                {tx("How your Bangla QR appears to shoppers on product pages and at checkout.")}
              </p>
            </div>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1",
              qr
                ? "bg-emerald-400/15 text-emerald-200 ring-emerald-300/25"
                : "bg-white/10 text-white/75 ring-white/15",
            )}
          >
            <span className={cn("size-1.5 rounded-full", qr ? "bg-emerald-400" : "bg-white/40")} aria-hidden />
            {qr ? tx("Shown to shoppers") : tx("Hidden everywhere")}
          </span>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {/* Product page placement */}
          <div className="rounded-xl bg-white/[0.08] p-3.5 ring-1 ring-white/12">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold tracking-wider text-white/70 uppercase">
                {tx("1. Product page card")}
              </p>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/80">
                {tx("Beside Add to cart")}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-3 rounded-xl bg-white p-3 text-neutral-900 shadow-xs">
              <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-neutral-50 ring-1 ring-neutral-200">
                {qr ? (
                  <Image src={qr} alt={tx("Bangla QR preview")} fill unoptimized sizes="64px" className="object-contain p-1" />
                ) : (
                  <div className="flex h-full items-center justify-center text-neutral-300">
                    <MaterialIcon name="qr_code_2" className="text-[28px]" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-neutral-950">{tx("Pay with Bangla QR")}</p>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-neutral-600">
                  {qr ? BANGLA_QR_HINT : tx("Hidden on product pages until you upload a QR image.")}
                </p>
              </div>
            </div>
          </div>

          {/* Checkout placement */}
          <div className="rounded-xl bg-white/[0.08] p-3.5 ring-1 ring-white/12">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold tracking-wider text-white/70 uppercase">
                {tx("2. Checkout payment method")}
              </p>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/80">
                /checkout
              </span>
            </div>
            <div className="mt-3 flex items-center gap-3 rounded-xl bg-white p-3 text-neutral-900 shadow-xs">
              <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-neutral-50 ring-1 ring-neutral-200">
                {qr ? (
                  <Image src={qr} alt={tx("Checkout QR preview")} fill unoptimized sizes="64px" className="object-contain p-1" />
                ) : (
                  <div className="flex h-full items-center justify-center text-neutral-300">
                    <MaterialIcon name="qr_code_scanner" className="text-[28px]" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "inline-flex size-3.5 items-center justify-center rounded-full border",
                      qr ? "border-primary bg-primary" : "border-neutral-300",
                    )}
                    aria-hidden
                  >
                    {qr ? <span className="size-1.5 rounded-full bg-white" /> : null}
                  </span>
                  <p className="text-xs font-bold text-neutral-950">{tx("Bangla QR")}</p>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-neutral-600">
                  {qr ? BANGLA_QR_HINT : tx("This checkout method stays hidden until a QR is uploaded.")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main QR upload & management card */}
      <Card
        title={tx("Bangla QR image")}
        icon="qr_code_2"
        hint={tx("Upload a crisp, square QR code image. Changes take effect immediately across the storefront.")}
        badge={
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
              qr
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                : "bg-neutral-100 text-neutral-600",
            )}
          >
            <span className={cn("size-1.5 rounded-full", qr ? "bg-emerald-500" : "bg-neutral-400")} aria-hidden />
            {qr ? tx("Live") : tx("Not set")}
          </span>
        }
      >
        <div className="grid gap-5 md:grid-cols-[240px_1fr] md:items-start">
          {/* Interactive dropzone / preview */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!busy) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files?.[0];
              void handleFile(file);
            }}
            className={cn(
              "relative mx-auto aspect-square w-full max-w-[240px] overflow-hidden rounded-2xl border-2 border-dashed transition-all",
              dragging
                ? "border-primary bg-primary/5 ring-4 ring-primary/10"
                : qr
                  ? "border-neutral-200 bg-white shadow-2xs"
                  : "border-neutral-300 bg-neutral-50/80 hover:border-primary/50",
            )}
          >
            {qr ? (
              <Image src={qr} alt={tx("Payment QR")} fill unoptimized sizes="240px" className="object-contain p-3" />
            ) : (
              <button
                type="button"
                onClick={() => input.current?.click()}
                disabled={busy !== null}
                className="flex h-full w-full flex-col items-center justify-center gap-2 p-5 text-center text-neutral-500 transition-colors hover:text-neutral-800"
              >
                <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-white text-primary shadow-2xs ring-1 ring-neutral-200">
                  <MaterialIcon name="qr_code_2" className="text-[28px]" />
                </span>
                <span className="text-sm font-semibold text-neutral-800">{tx("Drop QR image here")}</span>
                <span className="text-xs text-neutral-500">{tx("or tap to browse files")}</span>
              </button>
            )}
          </div>

          {/* Controls & guidelines */}
          <div className="min-w-0 space-y-4">
            <div className="rounded-xl border border-neutral-200/80 bg-neutral-50/80 p-3.5">
              <p className="text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                {tx("Caption shown under the QR")}
              </p>
              <p className="mt-1 text-sm font-medium text-neutral-900">{BANGLA_QR_HINT}</p>
            </div>

            <div className="rounded-xl border border-neutral-200/80 bg-white p-3.5 text-xs text-neutral-600">
              <p className="font-semibold text-neutral-800">{tx("Best practices for reliable scanning")}</p>
              <ul className="mt-2 space-y-1.5">
                <li className="flex items-start gap-2">
                  <MaterialIcon name="check_circle" className="mt-0.5 text-[15px] text-primary" />
                  <span>{tx("Use a square (1:1) JPG, PNG, WEBP, or GIF image up to 5 MB.")}</span>
                </li>
                <li className="flex items-start gap-2">
                  <MaterialIcon name="check_circle" className="mt-0.5 text-[15px] text-primary" />
                  <span>{tx("Keep a clean white border around the QR code so banking apps scan instantly.")}</span>
                </li>
              </ul>
            </div>

            <input
              ref={input}
              id={`${id}-file`}
              type="file"
              accept={ACCEPT}
              className="sr-only"
              onChange={onFile}
              disabled={busy !== null}
            />

            <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <button
                type="button"
                className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
                onClick={() => input.current?.click()}
                disabled={busy !== null}
              >
                <MaterialIcon name="upload" className="text-[18px]" />
                {busy === "upload" ? tx("Uploading…") : qr ? tx("Replace QR") : tx("Upload QR")}
              </button>
              {qr ? (
                <button
                  type="button"
                  className={cn(
                    adminButtonClass.secondary,
                    "w-full justify-center text-red-700 hover:bg-red-50 sm:w-auto",
                  )}
                  onClick={onDelete}
                  disabled={busy !== null}
                >
                  <MaterialIcon name="delete" className="text-[18px]" />
                  {busy === "delete" ? tx("Removing…") : tx("Remove QR")}
                </button>
              ) : null}
            </div>

            <div aria-live="polite" className="text-sm">
              {error ? (
                <p role="alert" className="flex items-center gap-1.5 font-medium text-red-700">
                  <MaterialIcon name="error" className="shrink-0 text-[18px]" />
                  <span>{error}</span>
                </p>
              ) : notice ? (
                <p role="status" className="flex items-center gap-1.5 font-medium text-emerald-800">
                  <MaterialIcon name="check_circle" className="shrink-0 text-[18px]" />
                  <span>{notice}</span>
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
