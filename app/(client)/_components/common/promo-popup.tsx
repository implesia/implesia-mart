"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { mediaUrl } from "@/lib/mart-api/media-url";
import type { PopupPublic } from "@/lib/mart-api/popup";

const EXCLUDED_PREFIXES = ["/checkout", "/login", "/register", "/dashboard", "/admin"];

function isExcludedPath(pathname: string, showOnAllPages: boolean): boolean {
  if (!showOnAllPages) return pathname !== "/";
  return EXCLUDED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function dismissKey(version: string) {
  return `implesia.popup.dismissed.${version}`;
}

function isDismissed(version: string, cooldownHours: number): boolean {
  try {
    const key = dismissKey(version);
    if (cooldownHours <= 0) {
      return window.sessionStorage.getItem(key) === "1";
    }
    const raw = window.localStorage.getItem(key);
    if (!raw) return false;
    const dismissedAt = Number(raw);
    if (!Number.isFinite(dismissedAt)) return false;
    const elapsedMs = Date.now() - dismissedAt;
    return elapsedMs < cooldownHours * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

function markDismissed(version: string, cooldownHours: number) {
  try {
    const key = dismissKey(version);
    if (cooldownHours <= 0) {
      window.sessionStorage.setItem(key, "1");
    } else {
      window.localStorage.setItem(key, String(Date.now()));
    }
  } catch {
    /* private browsing / storage unavailable */
  }
}

export function PromoPopup({ popup }: { popup: PopupPublic }) {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);
  const triggeredRef = useRef(false);

  const close = useCallback(() => {
    setOpen(false);
    markDismissed(popup.version, popup.dismissCooldownHours);
  }, [popup.version, popup.dismissCooldownHours]);

  // Passive scroll detection -> waits `delaySeconds` after user scrolls past `minScrollPx`.
  useEffect(() => {
    if (isExcludedPath(pathname, popup.showOnAllPages)) return;
    if (triggeredRef.current || isDismissed(popup.version, popup.dismissCooldownHours)) return;

    const scheduleOpen = () => {
      if (triggeredRef.current) return;
      triggeredRef.current = true;
      window.removeEventListener("scroll", onScroll);
      const delayMs = Math.max(0, popup.delaySeconds) * 1000;
      timerRef.current = window.setTimeout(() => {
        if (!isDismissed(popup.version, popup.dismissCooldownHours)) {
          setOpen(true);
        }
      }, delayMs);
    };

    const onScroll = () => {
      if (window.scrollY >= popup.minScrollPx) {
        scheduleOpen();
      }
    };

    if (popup.minScrollPx === 0 || window.scrollY >= popup.minScrollPx) {
      scheduleOpen();
    } else {
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    return () => {
      window.removeEventListener("scroll", onScroll);
      if (timerRef.current != null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [
    pathname,
    popup.delaySeconds,
    popup.minScrollPx,
    popup.dismissCooldownHours,
    popup.showOnAllPages,
    popup.version,
  ]);

  // Escape key & scroll lock while open.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close]);

  if (!open) return null;

  const imageUrl = popup.imageSrc ? mediaUrl(popup.imageSrc) : "";
  const isExternalCta =
    popup.ctaHref.startsWith("http://") || popup.ctaHref.startsWith("https://");

  async function handleCopyCoupon() {
    if (!popup.couponCode) return;
    try {
      await navigator.clipboard.writeText(popup.couponCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard permission denied */
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={popup.heading ? "storefront-promo-popup-title" : undefined}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        onClick={close}
        aria-hidden="true"
        className="absolute inset-0 bg-neutral-950/60 backdrop-blur-[2px] animate-in fade-in duration-200"
      />

      {/* Modal Card */}
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={close}
          aria-label="Close promotional popup"
          className="absolute top-3.5 right-3.5 z-20 grid size-9 place-items-center rounded-full bg-white/90 text-neutral-700 shadow-sm ring-1 ring-black/10 backdrop-blur-xs transition-colors hover:bg-white hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-primary"
        >
          <MaterialIcon name="close" className="text-[20px]" />
        </button>

        {imageUrl ? (
          <div className="relative aspect-[16/9] w-full bg-neutral-100">
            <Image
              src={imageUrl}
              alt={popup.imageAlt || popup.heading || "Special offer"}
              fill
              sizes="(max-width: 640px) 92vw, 448px"
              className="object-cover"
              priority
            />
          </div>
        ) : null}

        <div className="px-6 py-6 text-center sm:px-7 sm:py-7">
          {popup.badgeText ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-bold tracking-wider text-primary uppercase">
              <MaterialIcon name="local_offer" className="text-[14px]" />
              {popup.badgeText}
            </span>
          ) : null}

          {popup.heading ? (
            <h2
              id="storefront-promo-popup-title"
              className="mt-3 text-xl leading-tight font-bold tracking-tight text-neutral-950 sm:text-2xl"
            >
              {popup.heading}
            </h2>
          ) : null}

          {popup.body ? (
            <p className="mt-2.5 text-sm leading-relaxed text-neutral-600">{popup.body}</p>
          ) : null}

          {popup.couponCode ? (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => void handleCopyCoupon()}
                className="group inline-flex items-center gap-2.5 rounded-xl border border-dashed border-primary/45 bg-primary/5 px-4 py-2.5 transition-colors hover:border-primary hover:bg-primary/10"
              >
                <span className="font-mono text-base font-bold tracking-widest text-primary">
                  {popup.couponCode}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-neutral-800 shadow-2xs ring-1 ring-neutral-200/80 group-hover:text-primary">
                  <MaterialIcon
                    name={copied ? "check" : "content_copy"}
                    className="text-[14px]"
                  />
                  {copied ? "Copied" : "Copy"}
                </span>
              </button>
            </div>
          ) : null}

          {popup.ctaLabel && popup.ctaHref ? (
            <div className="mt-5">
              {isExternalCta ? (
                <a
                  href={popup.ctaHref}
                  target="_blank"
                  rel="noreferrer"
                  onClick={close}
                  className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-primary-ink px-5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
                >
                  <span>{popup.ctaLabel}</span>
                  <MaterialIcon name="arrow_forward" className="text-[18px]" />
                </a>
              ) : (
                <Link
                  href={popup.ctaHref}
                  onClick={close}
                  className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-primary-ink px-5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
                >
                  <span>{popup.ctaLabel}</span>
                  <MaterialIcon name="arrow_forward" className="text-[18px]" />
                </Link>
              )}
            </div>
          ) : null}

          <button
            type="button"
            onClick={close}
            className="mt-3.5 text-xs font-medium text-neutral-400 transition-colors hover:text-neutral-700"
          >
            No thanks, maybe later
          </button>
        </div>
      </div>
    </div>
  );
}
