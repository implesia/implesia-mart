"use client";

import Image from "next/image";
import { useRef, type RefObject } from "react";

import { BANGLA_QR_HINT } from "@/lib/payment";
import { cn } from "@/lib/utils";

import { MaterialIcon } from "./material-icon";

/** Full-size QR in a native modal dialog (Esc, the close button or a backdrop tap close it). */
function QrDialog({ src, dialogRef }: { src: string; dialogRef: RefObject<HTMLDialogElement | null> }) {
  return (
    <dialog
      ref={dialogRef}
      aria-label="Bangla QR"
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="m-auto max-h-[96vh] w-[min(96vw,46rem)] overflow-hidden rounded-2xl bg-white p-0 text-on-background shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-xs sm:rounded-3xl"
    >
      <div className="flex max-h-[96vh] flex-col">
        {/* Compact header so maximum vertical space goes to the QR image */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-neutral-100 px-4 py-2.5 sm:px-5 sm:py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#0b5e56]/10 text-[#0b5e56]">
              <MaterialIcon name="qr_code_2" className="text-[20px]" />
            </span>
            <p className="truncate text-base font-semibold tracking-tight text-neutral-950 sm:text-lg">
              Bangla QR
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <a
              href={src}
              download="bangla-qr.png"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-neutral-100 px-3 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b5e56]"
              title="QR ছবি সেভ বা ফুল স্ক্রিনে দেখুন"
            >
              <MaterialIcon name="download" className="text-[17px]" />
              <span className="hidden min-[380px]:inline">সেভ করুন</span>
            </a>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="inline-flex size-9 items-center justify-center rounded-full text-neutral-700 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b5e56]"
              aria-label="বন্ধ করুন"
            >
              <MaterialIcon name="close" className="text-[22px]" />
            </button>
          </div>
        </div>

        {/* Full-height adaptive image stage: scales both portrait standees and square QR codes to maximum scannable size */}
        <div className="flex min-h-0 flex-1 items-center justify-center bg-neutral-50/70 p-2 sm:p-4">
          <div className="relative h-[72vh] w-full sm:h-[80vh]">
            <Image
              src={src}
              alt="Bangla QR কোড"
              fill
              unoptimized
              sizes="(max-width: 640px) 94vw, 44rem"
              className="object-contain"
            />
          </div>
        </div>

        {/* Compact footer hint */}
        <p className="shrink-0 border-t border-neutral-100 bg-white px-4 py-2.5 text-center text-xs leading-snug text-neutral-700 sm:px-5 sm:py-3 sm:text-sm">
          {BANGLA_QR_HINT}
        </p>
      </div>
    </dialog>
  );
}

/** Small QR card for the product page. Tap to see the QR full size. */
export function BanglaQrCard({ src, className }: { src: string; className?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        aria-haspopup="dialog"
        className={cn(
          "flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left ring-1 ring-neutral-200 transition hover:ring-primary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b5e56]",
          className,
        )}
      >
        <span className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-neutral-200 sm:size-[72px]">
          <Image src={src} alt="Bangla QR কোড" fill unoptimized sizes="72px" className="object-contain p-1" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-[#0b5e56]">Bangla QR</span>
          <span className="mt-0.5 block text-sm leading-snug text-on-background">{BANGLA_QR_HINT}</span>
          <span className="mt-1 inline-flex items-center gap-1 text-xs text-neutral-500">
            <MaterialIcon name="zoom_in" className="text-[16px]" />
            বড় করে দেখতে ট্যাপ করুন
          </span>
        </span>
      </button>
      <QrDialog src={src} dialogRef={dialogRef} />
    </>
  );
}

/** Larger QR for checkout, also tappable to enlarge. */
export function BanglaQrPreview({ src, className }: { src: string; className?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        aria-haspopup="dialog"
        aria-label="Bangla QR বড় করে দেখুন"
        className={cn(
          "group relative block size-40 shrink-0 overflow-hidden rounded-2xl bg-white ring-1 ring-neutral-200 transition hover:ring-primary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b5e56]",
          className,
        )}
      >
        <Image src={src} alt="Bangla QR কোড" fill unoptimized sizes="160px" className="object-contain p-2" />
        <span className="absolute bottom-1.5 right-1.5 inline-flex size-7 items-center justify-center rounded-full bg-white/90 text-neutral-700 shadow-sm ring-1 ring-neutral-200">
          <MaterialIcon name="zoom_in" className="text-[18px]" />
        </span>
      </button>
      <QrDialog src={src} dialogRef={dialogRef} />
    </>
  );
}
