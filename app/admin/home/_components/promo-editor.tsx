"use client";

import { useEffect, useId, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { PromoBannerView } from "@/app/(client)/_components/home/promo-banner-section";
import { adminCoverSrc } from "@/lib/blog-view";
import { getAdminPromo, savePromo } from "@/lib/mart-api/promo";
import { MartApiError } from "@/lib/mart-api/products";
import {
  PROMO_LIMITS,
  blankPromo,
  focalPosition,
  promoDraftError,
  safeCtaHref,
  type PromoAdmin,
} from "@/lib/promo-view";
import { cn } from "@/lib/utils";

import {
  ActiveStatusField,
  AdminLoading,
  AdminNotice,
  adminButtonClass,
  adminFieldClass,
  FieldLabel,
} from "../../_components/admin-ui";
import { useAdminNotify } from "../../_components/confirm-delete";
import { ImageField } from "../../_components/image-field";
import { HomeCmsHeader } from "./home-cms-header";
import { useI18n } from "@/lib/i18n/provider";

const SAME = (a: PromoAdmin, b: PromoAdmin) => JSON.stringify(a) === JSON.stringify(b);

export function HomePromo() {
  const { tx } = useI18n();
  const [saved, setSaved] = useState<PromoAdmin | null>(null);
  const [draft, setDraft] = useState<PromoAdmin>(blankPromo);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const notify = useAdminNotify();
  const id = useId();
  const formId = `${id}-form`;

  useEffect(() => {
    let cancelled = false;
    getAdminPromo()
      .then((next) => {
        if (cancelled) return;
        setSaved(next);
        setDraft(next);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setLoadError(e instanceof MartApiError ? e.message : "Could not load the banner.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const dirty = saved ? !SAME(saved, draft) : false;

  function change(patch: Partial<PromoAdmin>) {
    setDraft((current) => ({ ...current, ...patch }));
    setError("");
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !dirty) return;
    const problem = promoDraftError(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const next = await savePromo(draft);
      if (draft.imageSrc.startsWith("blob:")) URL.revokeObjectURL(draft.imageSrc);
      setSaved(next);
      setDraft(next);
      notify(
        next.isActive ? "Promo banner saved and live" : "Promo banner saved (hidden)",
        "ok",
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not save the banner.";
      setError(message);
      notify(message, "error");
    } finally {
      setBusy(false);
    }
  }

  const header = (
    <HomeCmsHeader
      title={tx("Promo banner")}
      description={tx("A slim banner shown directly under Featured Products. It stays hidden until you add an image and turn it on.")}
      sectionId="promo"
      extra={
        saved ? (
          <button
            type="submit"
            form={formId}
            disabled={!dirty || busy || picking}
            className={cn(adminButtonClass.primary, "flex-1 justify-center sm:flex-none")}
          >
            {busy ? tx("Saving…") : tx("Save banner")}
          </button>
        ) : undefined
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

  const previewSrc = adminCoverSrc(draft.imageSrc);
  const previewCta =
    draft.ctaLabel.trim() && safeCtaHref(draft.ctaHref)
      ? { href: safeCtaHref(draft.ctaHref), label: draft.ctaLabel.trim() }
      : null;
  const focalMoved = draft.focalX !== 50 || draft.focalY !== 50;

  return (
    <div className="min-w-0 space-y-4">
      {header}

      {saved.imageNeedsUpload ? (
        <AdminNotice tone="warning">
          {tx("The saved image can no longer be shown on the site. Upload the image again and save.")}
        </AdminNotice>
      ) : null}

      {/* Live Preview at Top (always visible before editing on mobile & desktop) */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-neutral-200/90">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-neutral-950">{tx("Live preview")}</h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              {tx("Updates instantly as you change the image, focal point, text, or overlay tone.")}
            </p>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
              draft.isActive && previewSrc
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
                : "bg-neutral-100 text-neutral-600",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                draft.isActive && previewSrc ? "bg-emerald-500" : "bg-neutral-400",
              )}
            />
            {draft.isActive && previewSrc ? tx("Live on home page") : tx("Hidden")}
          </span>
        </div>

        <div className="bg-[#f5f6f8] p-3.5 sm:p-5">
          {previewSrc ? (
            <PromoBannerView
              promo={draft}
              image={previewSrc}
              alt={draft.imageAlt || "Banner preview"}
              cta={previewCta}
              position={focalPosition(draft.focalX, draft.focalY)}
            />
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-white px-4 py-10 text-center">
              <span className="grid size-11 place-items-center rounded-2xl bg-neutral-100 text-neutral-400">
                <MaterialIcon name="panorama" className="text-[24px]" />
              </span>
              <p className="mt-2.5 text-sm font-semibold text-neutral-900">{tx("No banner image uploaded")}</p>
              <p className="mt-1 max-w-sm text-xs text-neutral-500">
                {tx("Upload a wide image (~2400 × 600 px) below to preview how your promo banner will look on the storefront.")}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Main Editor Form */}
      <form id={formId} onSubmit={onSubmit} className="min-w-0 space-y-4" aria-busy={busy}>
        {error ? (
          <p
            role="alert"
            className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700 ring-1 ring-red-100"
          >
            {error}
          </p>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Card 1: Visibility, Image & Focal Point */}
          <section className="space-y-4 rounded-2xl bg-white p-4 shadow-xs ring-1 ring-neutral-200/90 sm:p-5">
            <div>
              <h2 className="text-sm font-semibold text-neutral-950">{tx("Visibility &amp; Image")}</h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                {tx("Wide banner image (~2400 × 600 px, JPG/PNG/WEBP up to 5 MB). Keep the subject away from the left side where text sits.")}
              </p>
            </div>

            <ActiveStatusField
              checked={draft.isActive}
              onChange={(isActive) => change({ isActive })}
            />

            <ImageField
              label={tx("Banner image")}
              variant="thumb"
              value={previewSrc}
              onChange={(imageSrc) => change({ imageSrc })}
              onBusy={setPicking}
            />

            <div>
              <FieldLabel htmlFor={`${id}-alt`}>{tx("Image description (alt text)")}</FieldLabel>
              <input
                id={`${id}-alt`}
                className={adminFieldClass}
                value={draft.imageAlt}
                maxLength={PROMO_LIMITS.imageAlt}
                placeholder={tx("e.g. Eid flash sale up to 30% off")}
                onChange={(e) => change({ imageAlt: e.target.value })}
              />
            </div>

            {/* Focal Point Controls */}
            <div className="rounded-xl border border-neutral-200/80 bg-[#fafbfc] p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-neutral-800">{tx("Image focal point")}</span>
                {focalMoved ? (
                  <button
                    type="button"
                    onClick={() => change({ focalX: 50, focalY: 50 })}
                    className="text-[11px] font-semibold text-primary hover:underline"
                  >
                    {tx("Reset to center")}
                  </button>
                ) : null}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-neutral-600">
                    <label htmlFor={`${id}-fx`}>{tx("Left – Right")}</label>
                    <span className="font-mono text-[11px] tabular-nums">{draft.focalX}%</span>
                  </div>
                  <input
                    id={`${id}-fx`}
                    type="range"
                    min={0}
                    max={100}
                    value={draft.focalX}
                    onChange={(e) => change({ focalX: Number(e.target.value) })}
                    className="w-full accent-neutral-950"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs text-neutral-600">
                    <label htmlFor={`${id}-fy`}>{tx("Top – Bottom")}</label>
                    <span className="font-mono text-[11px] tabular-nums">{draft.focalY}%</span>
                  </div>
                  <input
                    id={`${id}-fy`}
                    type="range"
                    min={0}
                    max={100}
                    value={draft.focalY}
                    onChange={(e) => change({ focalY: Number(e.target.value) })}
                    className="w-full accent-neutral-950"
                  />
                </div>
              </div>
            </div>

            {/* Overlay Tone Toggle */}
            <div>
              <FieldLabel>{tx("Text overlay contrast")}</FieldLabel>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label={tx("Text overlay contrast")}>
                {(
                  [
                    {
                      id: "dark",
                      title: "Dark overlay",
                      subtitle: "Light text on dark fade",
                      swatch: "bg-neutral-900 text-white",
                    },
                    {
                      id: "light",
                      title: "Light overlay",
                      subtitle: "Dark text on light fade",
                      swatch: "bg-neutral-100 text-neutral-900 ring-1 ring-neutral-300",
                    },
                  ] as const
                ).map((option) => {
                  const active = draft.tone === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => change({ tone: option.id })}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all",
                        active
                          ? "border-primary bg-primary/[0.04] ring-1 ring-primary/25"
                          : "border-neutral-200 bg-white hover:border-neutral-300",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-7 shrink-0 place-items-center rounded-lg text-[11px] font-bold",
                          option.swatch,
                        )}
                      >
                        {tx("Aa")}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-neutral-950">{tx(option.title)}</span>
                        <span className="block text-[11px] text-neutral-500">{tx(option.subtitle)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Card 2: Copy & Call-to-Action */}
          <section className="flex flex-col justify-between gap-4 rounded-2xl bg-white p-4 shadow-xs ring-1 ring-neutral-200/90 sm:p-5">
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-neutral-950">{tx("Banner Copy &amp; Button")}</h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {tx("All text fields are optional — leave them blank for a pure image banner.")}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor={`${id}-eyebrow`}>{tx("Small label (optional)")}</FieldLabel>
                  <input
                    id={`${id}-eyebrow`}
                    className={adminFieldClass}
                    value={draft.eyebrow}
                    maxLength={PROMO_LIMITS.eyebrow}
                    placeholder={tx("e.g. Limited offer")}
                    onChange={(e) => change({ eyebrow: e.target.value })}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor={`${id}-heading`}>{tx("Heading (optional)")}</FieldLabel>
                  <input
                    id={`${id}-heading`}
                    className={adminFieldClass}
                    value={draft.heading}
                    maxLength={PROMO_LIMITS.heading}
                    placeholder={tx("e.g. Flat 20% Off Combos")}
                    onChange={(e) => change({ heading: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <FieldLabel htmlFor={`${id}-body`}>
                  {tx("Short text (optional, hidden on very small screens)")}
                </FieldLabel>
                <textarea
                  id={`${id}-body`}
                  rows={3}
                  className={cn(adminFieldClass, "h-auto py-2.5")}
                  value={draft.body}
                  maxLength={PROMO_LIMITS.body}
                  placeholder={tx("Add a brief supporting line…")}
                  onChange={(e) => change({ body: e.target.value })}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor={`${id}-cta`}>{tx("Button text (optional)")}</FieldLabel>
                  <input
                    id={`${id}-cta`}
                    className={adminFieldClass}
                    value={draft.ctaLabel}
                    maxLength={PROMO_LIMITS.ctaLabel}
                    placeholder={tx("e.g. Shop now")}
                    onChange={(e) => change({ ctaLabel: e.target.value })}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor={`${id}-href`}>{tx("Button link")}</FieldLabel>
                  <input
                    id={`${id}-href`}
                    className={adminFieldClass}
                    value={draft.ctaHref}
                    maxLength={PROMO_LIMITS.ctaHref}
                    placeholder="/products"
                    onChange={(e) => change({ ctaHref: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Bottom Save / Discard Bar */}
            <div className="flex flex-col-reverse gap-2 border-t border-neutral-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-center text-xs text-neutral-500 sm:text-left">
                {dirty ? (
                  <span className="font-medium text-amber-700">{tx("You have unsaved changes")}</span>
                ) : (
                  <span>{tx("All changes saved")}</span>
                )}
              </div>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
                {dirty && !busy ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(saved);
                      setError("");
                    }}
                    className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
                  >
                    {tx("Discard")}
                  </button>
                ) : null}
                <button
                  type="submit"
                  className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
                  disabled={!dirty || busy || picking}
                >
                  {busy ? tx("Saving…") : tx("Save banner")}
                </button>
              </div>
            </div>
          </section>
        </div>
      </form>
    </div>
  );
}
