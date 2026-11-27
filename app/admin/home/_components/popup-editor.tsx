"use client";

import Image from "next/image";
import { useEffect, useId, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { mediaUrl } from "@/lib/mart-api/media-url";
import {
  getAdminPopup,
  saveAdminPopup,
  type PopupAdmin,
} from "@/lib/mart-api/popup";
import { MartApiError } from "@/lib/mart-api/products";
import { cn } from "@/lib/utils";

import {
  adminButtonClass,
  adminFieldClass,
  FieldError,
  FieldLabel,
} from "../../_components/admin-ui";
import { useAdminNotify } from "../../_components/confirm-delete";
import { ImageField } from "../../_components/image-field";
import { HomeCmsHeader } from "./home-cms-header";

const COOLDOWN_OPTIONS = [
  { value: 0, label: "Once per browser session" },
  { value: 6, label: "Once every 6 hours" },
  { value: 24, label: "Once every 24 hours (Recommended)" },
  { value: 72, label: "Once every 3 days" },
  { value: 168, label: "Once every 7 days" },
];

export function HomePopupEditor() {
  const formId = useId();
  const notify = useAdminNotify();
  const [draft, setDraft] = useState<PopupAdmin | null>(null);
  const [baseline, setBaseline] = useState<PopupAdmin | null>(null);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getAdminPopup()
      .then((next) => {
        if (cancelled) return;
        setDraft(next);
        setBaseline(next);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          error instanceof MartApiError
            ? error.message
            : "Could not load popup settings.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!draft && !loadError) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-white ring-1 ring-neutral-200/90" />
        <div className="h-72 animate-pulse rounded-2xl bg-white ring-1 ring-neutral-200/90" />
      </div>
    );
  }

  if (!draft) {
    return (
      <p className="rounded-2xl bg-white px-4 py-10 text-center text-sm text-red-700 ring-1 ring-red-100">
        {loadError}
      </p>
    );
  }

  const dirty = baseline != null && JSON.stringify(draft) !== JSON.stringify(baseline);
  const previewSrc = draft.imageSrc
    ? draft.imageSrc.startsWith("blob:")
      ? draft.imageSrc
      : mediaUrl(draft.imageSrc)
    : "";

  function patch(partial: Partial<PopupAdmin>) {
    setSaveError("");
    setDraft((current) => (current ? { ...current, ...partial } : current));
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || saving) return;
    if (draft.isActive && !draft.heading.trim() && !draft.imageSrc.trim()) {
      setSaveError("Add a heading or a popup image before turning the popup on.");
      return;
    }
    if (Boolean(draft.ctaLabel.trim()) !== Boolean(draft.ctaHref.trim())) {
      setSaveError("Provide both a CTA button label and link, or leave both empty.");
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const saved = await saveAdminPopup(draft);
      setDraft(saved);
      setBaseline(saved);
      notify(
        saved.isActive ? "Promo popup saved and live on storefront" : "Promo popup saved (turned off)",
        "ok",
      );
    } catch (error) {
      setSaveError(
        error instanceof MartApiError ? error.message : "Could not save popup settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-w-0 space-y-5">
      <HomeCmsHeader
        title="Promo popup"
        description="Configure a scroll-triggered promotional popup for storefront visitors. Turn it off anytime with one click."
        sectionId="popup"
      />

      <form onSubmit={(event) => void handleSave(event)} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          {/* Status & Master Switch */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 shadow-xs ring-1 ring-neutral-200/90">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-semibold text-neutral-950">Popup status</h2>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    draft.isActive
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
                      : "bg-neutral-100 text-neutral-600",
                  )}
                >
                  <span
                    className={cn(
                      "size-1.5 rounded-full",
                      draft.isActive ? "bg-emerald-500" : "bg-neutral-400",
                    )}
                  />
                  {draft.isActive ? "Active on website" : "Hidden (Off)"}
                </span>
              </div>
              <p className="mt-1 text-xs text-neutral-500">
                When active, visitors see this popup {draft.delaySeconds}s after scrolling{" "}
                {draft.minScrollPx}px. Always hidden on Checkout, Login, and Dashboard.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2.5 select-none">
              <span className="text-sm font-medium text-neutral-700">
                {draft.isActive ? "Enabled" : "Disabled"}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={draft.isActive}
                onClick={() => patch({ isActive: !draft.isActive })}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                  draft.isActive ? "bg-emerald-600" : "bg-neutral-300",
                )}
              >
                <span
                  className={cn(
                    "inline-block size-4 transform rounded-full bg-white shadow transition-transform",
                    draft.isActive ? "translate-x-6" : "translate-x-1",
                  )}
                />
              </button>
            </label>
          </div>

          {/* Content */}
          <section
            id="popup-content"
            className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-neutral-200/90"
          >
            <div className="mb-4">
              <h2 className="text-base font-semibold text-neutral-950">Popup content</h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Write a short, high-converting offer. You can include an image, a copyable coupon code, and a call-to-action button.
              </p>
            </div>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor={`${formId}-badge`}>Badge / eyebrow (optional)</FieldLabel>
                  <input
                    id={`${formId}-badge`}
                    type="text"
                    maxLength={60}
                    value={draft.badgeText}
                    onChange={(event) => patch({ badgeText: event.target.value })}
                    placeholder="e.g. LIMITED TIME OFFER"
                    className={adminFieldClass}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor={`${formId}-coupon`}>Coupon code (optional)</FieldLabel>
                  <input
                    id={`${formId}-coupon`}
                    type="text"
                    maxLength={40}
                    value={draft.couponCode}
                    onChange={(event) => patch({ couponCode: event.target.value.toUpperCase() })}
                    placeholder="e.g. WELCOME10"
                    className={cn(adminFieldClass, "font-mono uppercase")}
                  />
                </div>
              </div>

              <div>
                <FieldLabel htmlFor={`${formId}-heading`}>Heading</FieldLabel>
                <input
                  id={`${formId}-heading`}
                  type="text"
                  maxLength={140}
                  value={draft.heading}
                  onChange={(event) => patch({ heading: event.target.value })}
                  placeholder="e.g. Flat 10% Off Your First Order!"
                  className={adminFieldClass}
                />
              </div>

              <div>
                <FieldLabel htmlFor={`${formId}-body`}>Description (optional)</FieldLabel>
                <textarea
                  id={`${formId}-body`}
                  rows={3}
                  maxLength={400}
                  value={draft.body}
                  onChange={(event) => patch({ body: event.target.value })}
                  placeholder="Short message about your offer, delivery, or seasonal campaign."
                  className={cn(adminFieldClass, "h-auto py-2.5 leading-relaxed")}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor={`${formId}-cta-label`}>Button label (optional)</FieldLabel>
                  <input
                    id={`${formId}-cta-label`}
                    type="text"
                    maxLength={60}
                    value={draft.ctaLabel}
                    onChange={(event) => patch({ ctaLabel: event.target.value })}
                    placeholder="e.g. Shop Hot Deals"
                    className={adminFieldClass}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor={`${formId}-cta-href`}>Button link</FieldLabel>
                  <input
                    id={`${formId}-cta-href`}
                    type="text"
                    maxLength={255}
                    value={draft.ctaHref}
                    onChange={(event) => patch({ ctaHref: event.target.value })}
                    placeholder="/products?view=featured"
                    className={adminFieldClass}
                  />
                </div>
              </div>

              <div className="pt-1">
                <ImageField
                  label="Popup image (optional, recommended 800×450)"
                  value={previewSrc}
                  onChange={(src) => patch({ imageSrc: src })}
                  confirmRemove
                />
                {draft.imageSrc ? (
                  <div className="mt-3">
                    <FieldLabel htmlFor={`${formId}-alt`}>Image alt text</FieldLabel>
                    <input
                      id={`${formId}-alt`}
                      type="text"
                      maxLength={200}
                      value={draft.imageAlt}
                      onChange={(event) => patch({ imageAlt: event.target.value })}
                      placeholder="Short description of the popup image"
                      className={adminFieldClass}
                    />
                  </div>
                ) : null}
              </div>
            </div>
          </section>

          {/* Trigger & Frequency Rules */}
          <section
            id="popup-triggers"
            className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-neutral-200/90"
          >
            <div className="mb-4">
              <h2 className="text-base font-semibold text-neutral-950">Trigger &amp; display rules</h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                Control when the popup appears after a visitor scrolls and how often it shows to the same visitor.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor={`${formId}-delay`}>Delay after scroll (seconds)</FieldLabel>
                <input
                  id={`${formId}-delay`}
                  type="number"
                  min={0}
                  max={60}
                  value={draft.delaySeconds}
                  onChange={(event) =>
                    patch({ delaySeconds: Math.max(0, Math.min(60, Number(event.target.value) || 0)) })
                  }
                  className={adminFieldClass}
                />
                <p className="mt-1 text-xs text-neutral-500">Recommended: 4–5 seconds.</p>
              </div>
              <div>
                <FieldLabel htmlFor={`${formId}-scroll`}>Minimum scroll distance (px)</FieldLabel>
                <input
                  id={`${formId}-scroll`}
                  type="number"
                  min={0}
                  max={2000}
                  step={50}
                  value={draft.minScrollPx}
                  onChange={(event) =>
                    patch({ minScrollPx: Math.max(0, Math.min(2000, Number(event.target.value) || 0)) })
                  }
                  className={adminFieldClass}
                />
                <p className="mt-1 text-xs text-neutral-500">Recommended: 150px (a light scroll).</p>
              </div>
              <div>
                <FieldLabel htmlFor={`${formId}-cooldown`}>Show frequency</FieldLabel>
                <select
                  id={`${formId}-cooldown`}
                  value={draft.dismissCooldownHours}
                  onChange={(event) => patch({ dismissCooldownHours: Number(event.target.value) })}
                  className={adminFieldClass}
                >
                  {COOLDOWN_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <FieldLabel htmlFor={`${formId}-scope`}>Where to show</FieldLabel>
                <select
                  id={`${formId}-scope`}
                  value={draft.showOnAllPages ? "all" : "home"}
                  onChange={(event) => patch({ showOnAllPages: event.target.value === "all" })}
                  className={adminFieldClass}
                >
                  <option value="all">All storefront pages (Recommended)</option>
                  <option value="home">Homepage only (/)</option>
                </select>
              </div>
            </div>
          </section>

          {saveError ? <FieldError message={saveError} /> : null}

          <div className="flex items-center justify-end gap-3">
            {dirty && baseline ? (
              <button
                type="button"
                onClick={() => {
                  setDraft(baseline);
                  setSaveError("");
                }}
                disabled={saving}
                className={adminButtonClass.secondary}
              >
                Discard changes
              </button>
            ) : null}
            <button
              type="submit"
              disabled={saving || !dirty}
              className={adminButtonClass.primary}
            >
              <MaterialIcon name="save" className="text-[18px]" />
              {saving ? "Saving…" : "Save popup"}
            </button>
          </div>
        </div>

        {/* Sticky Live Preview */}
        <aside className="xl:sticky xl:top-20 xl:self-start">
          <div className="rounded-2xl bg-neutral-900/95 p-4 shadow-sm ring-1 ring-neutral-800">
            <div className="mb-3 flex items-center justify-between text-xs text-neutral-300">
              <span className="font-semibold tracking-wide uppercase">Live Preview</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px]">
                {draft.delaySeconds}s after {draft.minScrollPx}px scroll
              </span>
            </div>
            <div className="relative overflow-hidden rounded-2xl bg-white shadow-xl">
              <span className="absolute top-3 right-3 z-10 grid size-7 place-items-center rounded-full bg-white/90 text-neutral-600 shadow-xs">
                <MaterialIcon name="close" className="text-[16px]" />
              </span>
              {previewSrc ? (
                <div className="relative aspect-[16/9] w-full bg-neutral-100">
                  <Image
                    src={previewSrc}
                    alt={draft.imageAlt || draft.heading || "Popup preview"}
                    fill
                    unoptimized={previewSrc.startsWith("blob:")}
                    sizes="360px"
                    className="object-cover"
                  />
                </div>
              ) : null}
              <div className="p-5 text-center">
                {draft.badgeText ? (
                  <span className="inline-block rounded-full bg-primary/10 px-3 py-1 text-[11px] font-bold tracking-wider text-primary uppercase">
                    {draft.badgeText}
                  </span>
                ) : null}
                <h3 className="mt-2.5 text-lg leading-snug font-bold text-neutral-950">
                  {draft.heading || "Your popup headline appears here"}
                </h3>
                {draft.body ? (
                  <p className="mt-2 text-xs leading-relaxed text-neutral-600">{draft.body}</p>
                ) : null}
                {draft.couponCode ? (
                  <div className="mt-3.5 inline-flex items-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-3.5 py-2">
                    <span className="font-mono text-sm font-bold tracking-wider text-primary">
                      {draft.couponCode}
                    </span>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-neutral-700 shadow-2xs">
                      Copy
                    </span>
                  </div>
                ) : null}
                {draft.ctaLabel ? (
                  <div className="mt-4">
                    <span className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-primary-ink px-4 text-xs font-semibold text-white">
                      {draft.ctaLabel}
                    </span>
                  </div>
                ) : null}
                <p className="mt-3 text-[11px] text-neutral-400">No thanks, maybe later</p>
              </div>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
