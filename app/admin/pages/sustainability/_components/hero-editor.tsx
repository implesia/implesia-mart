"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  getSustainabilityHero,
  saveSustainabilityHero,
  type SustainabilityHero,
} from "@/lib/mart-api/sustainability-hero";
import { MartApiError } from "@/lib/mart-api/products";
import { optionalImageErrors } from "@/lib/mart-api/about-single-image-rules";
import { cn } from "@/lib/utils";

import { AdminFormModal } from "../../../_components/admin-form-modal";
import {
  adminButtonClass,
  adminFieldClass,
  FieldError,
  FieldLabel,
} from "../../../_components/admin-ui";
import { FormCloseGuard } from "../../../_components/form-close-guard";
import { SingleImageField } from "../../about/_components/single-image-field";
import { replaceSearch, SustainHeader, useSustainNav } from "./sustain-shared";
import { useI18n } from "@/lib/i18n/provider";

type SustainHero = {
  eyebrow: string;
  title: string;
  subtitle: string;
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
  /** Optional single photo; src "" means none. */
  image: { src: string; alt: string };
};

type HeroDraft = {
  eyebrow: string;
  title: string;
  subtitle: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  /** Optional single photo; src "" means none. */
  image: { src: string; alt: string };
};

function viewFromApi(hero: SustainabilityHero): SustainHero {
  return {
    eyebrow: hero.eyebrow,
    title: hero.title,
    subtitle: hero.subtitle,
    primaryCta: { label: hero.primaryLabel, href: hero.primaryHref },
    secondaryCta: { label: hero.secondaryLabel, href: hero.secondaryHref },
    image: { src: hero.image?.src ?? "", alt: hero.image?.alt ?? "" },
  };
}

function draftFromHero(hero: SustainHero): HeroDraft {
  return {
    eyebrow: hero.eyebrow,
    title: hero.title,
    subtitle: hero.subtitle,
    primaryLabel: hero.primaryCta.label,
    primaryHref: hero.primaryCta.href,
    secondaryLabel: hero.secondaryCta.label,
    secondaryHref: hero.secondaryCta.href,
    image: { ...hero.image },
  };
}

export function SustainabilityHeroEditor() {
  const { tx } = useI18n();
  const params = useSearchParams();
  const { pathname, router } = useSustainNav();
  const editing = params.has("edit") || params.has("photo");
  const [hero, setHero] = useState<SustainHero | null>(null);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const focusEdit = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  useEffect(() => {
    let cancelled = false;
    getSustainabilityHero()
      .then((next) => {
        if (!cancelled) setHero(viewFromApi(next));
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          error instanceof MartApiError
            ? error.message
            : "Could not load the sustainability hero.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (editing || !returnFocus.current) return;
    returnFocus.current = false;
    focusEdit.current?.focus();
  }, [editing]);

  function setEditing(open: boolean) {
    if (!open) returnFocus.current = true;
    replaceSearch(router, pathname, (next) => {
      if (open) next.set("edit", "hero");
      else {
        next.delete("edit");
        next.delete("photo");
      }
    });
  }

  async function save(draft: HeroDraft) {
    const next = await saveSustainabilityHero({
      eyebrow: draft.eyebrow.trim(),
      title: draft.title.trim(),
      subtitle: draft.subtitle.trim(),
      primaryLabel: draft.primaryLabel.trim(),
      primaryHref: draft.primaryHref.trim(),
      secondaryLabel: draft.secondaryLabel.trim(),
      secondaryHref: draft.secondaryHref.trim(),
      image: draft.image.src
        ? { id: "photo", src: draft.image.src, alt: draft.image.alt.trim() }
        : null,
    });
    setHero(viewFromApi(next));
    setNotice("Saved.");
    window.setTimeout(() => setNotice(""), 1600);
    setEditing(false);
  }

  return (
    <div className="min-w-0 space-y-4">
      <SustainHeader
        sectionId="hero"
        title={tx("Hero")}
        description={tx("The banner at the top of the sustainability page.")}
        extra={
          <button
            ref={focusEdit}
            type="button"
            onClick={() => setEditing(true)}
            className={cn(adminButtonClass.primary, "flex-1 justify-center sm:flex-none")}
          >
            <MaterialIcon name="edit" className="text-[18px]" />
            {tx("Edit hero")}
          </button>
        }
      />

      {notice ? (
        <p role="status" className="text-sm font-medium text-emerald-800">
          {notice} {tx("The sustainability banner is up to date.")}
        </p>
      ) : null}
      {loadError ? (
        <p
          role="alert"
          className="rounded-2xl bg-white px-4 py-3 text-sm text-red-700 ring-1 ring-red-200"
        >
          {loadError}
        </p>
      ) : null}
      {!hero ? (
        loadError ? null : (
          <p className="text-sm text-neutral-500">{tx("Loading the hero…")}</p>
        )
      ) : (
      <>
      <section
        className="overflow-hidden rounded-2xl bg-white ring-1 ring-neutral-200/90"
        aria-labelledby="sustain-hero-card-heading"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 px-4 py-3 sm:px-5">
          <div>
            <h2
              id="sustain-hero-card-heading"
              className="text-sm font-semibold text-neutral-950"
            >
              {tx("Hero content")}
            </h2>
            <p className="mt-1 text-sm text-neutral-500">
              {tx("Shown at the top of the sustainability page. Words on the left, an optional photo beside them.")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className={adminButtonClass.secondary}
          >
            {tx("Edit")}
          </button>
        </div>
        {hero.title.trim() || hero.subtitle.trim() ? (
          <div className="bg-admin-canvas p-4 sm:p-5">
            <HeroPreview hero={hero} />
          </div>
        ) : (
          <div className="px-4 py-12 text-center">
            <p className="text-sm font-semibold text-neutral-950">
              {tx("No hero content yet")}
            </p>
            <p className="mx-auto mt-1 max-w-md text-sm text-neutral-500">
              {tx("Add the heading, buttons, and photo for the sustainability banner.")}
            </p>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className={cn(adminButtonClass.primary, "mt-4")}
            >
              <MaterialIcon name="edit" className="text-[18px]" />
              {tx("Edit hero")}
            </button>
          </div>
        )}
      </section>

      {editing ? (
        <HeroFormModal
          hero={hero}
          onClose={() => setEditing(false)}
          onSave={save}
        />
      ) : null}
      </>
      )}
    </div>
  );
}

function HeroPreview({ hero }: { hero: SustainHero }) {
  const { tx } = useI18n();
  return (
    <div className="relative grid overflow-hidden rounded-2xl bg-[linear-gradient(125deg,#072422_0%,#061018_52%,#05070c_100%)] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_0%,rgba(43,192,181,0.2),transparent_55%)]"
      />
      <div className="relative z-10 px-4 py-5 sm:px-7 sm:py-7">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-primary ring-1 ring-primary/25">
          {hero.eyebrow.trim() || tx("Eyebrow")}
        </p>
        <p className="mt-2.5 text-xl leading-snug font-semibold text-white sm:text-2xl">
          {hero.title.trim() || tx("Title")}
        </p>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/75">
          {hero.subtitle.trim() || tx("Subtitle")}
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {hero.primaryCta.label.trim() ? (
            <span className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-white">
              {hero.primaryCta.label}
              <MaterialIcon name="arrow_forward" className="text-[18px]" />
            </span>
          ) : null}
          {hero.secondaryCta.label.trim() ? (
            <span className="inline-flex h-9 items-center justify-center rounded-full px-4 text-sm font-semibold text-white ring-1 ring-white/25">
              {hero.secondaryCta.label}
            </span>
          ) : null}
        </div>
      </div>
      <div className="relative z-10 p-4 pt-0 sm:p-5 lg:pt-5">
        <div className="relative mx-auto aspect-[4/3] w-full max-w-xs overflow-hidden rounded-xl bg-white/5 ring-1 ring-white/15 lg:mx-0">
          {hero.image.src ? (
            <Image
              src={hero.image.src}
              alt={hero.image.alt}
              fill
              sizes="320px"
              className="object-cover"
            />
          ) : (
            <span className="grid size-full place-items-center px-2 text-center text-xs text-white/60">
              {tx("No photo — text-only layout")}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function HeroFormModal({
  hero,
  onClose,
  onSave,
}: {
  hero: SustainHero;
  onClose: () => void;
  onSave: (draft: HeroDraft) => Promise<void>;
}) {
  const { tx } = useI18n();
  const initial = draftFromHero(hero);
  const [draft, setDraft] = useState(initial);
  const [baseline] = useState(initial);
  const [titleError, setTitleError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(0);
  const formId = useId();

  async function save() {
    if (saving || uploading > 0) return;
    if (!draft.title.trim()) {
      setTitleError("Title is required.");
      return;
    }
    const altError = optionalImageErrors(draft.image).alt;
    if (altError) {
      setPhotoError(altError);
      return;
    }
    setSaving(true);
    setTitleError("");
    setPhotoError("");
    setSaveError("");
    try {
      await onSave(draft);
    } catch (error) {
      setSaving(false);
      setSaveError(
        error instanceof MartApiError
          ? error.message
          : "Could not save the sustainability hero.",
      );
    }
  }

  return (
    <FormCloseGuard baseline={baseline} value={draft} onClose={onClose}>
      <AdminFormModal titleId="sustain-hero-drawer-title" size="lg">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-100 px-5 py-4">
          <div className="min-w-0">
            <h2
              id="sustain-hero-drawer-title"
              className="text-lg font-semibold text-neutral-950"
            >
              {tx("Edit hero")}
            </h2>
            <p className="mt-1 text-sm text-neutral-500">
              {tx("Update the banner displayed on the sustainability page.")}
            </p>
          </div>
          <button
            type="button"
            data-form-dismiss=""
            aria-label={tx("Close")}
            title={tx("Close")}
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-4">
          <section aria-labelledby={`${formId}-content`}>
            <h3
              id={`${formId}-content`}
              className="text-sm font-semibold text-neutral-950"
            >
              {tx("Content")}
            </h3>
            <p className="mt-1 text-sm text-neutral-500">
              {tx("The words on the left of the banner.")}
            </p>
            <div className="mt-3 grid gap-3">
              <div>
                <FieldLabel htmlFor={`${formId}-eyebrow`}>{tx("Eyebrow")}</FieldLabel>
                <input
                  id={`${formId}-eyebrow`}
                  value={draft.eyebrow}
                  placeholder={tx("Short line above the title")}
                  onChange={(event) =>
                    setDraft({ ...draft, eyebrow: event.target.value })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <FieldLabel htmlFor={`${formId}-title`}>
                  {tx("Title")} <span className="text-red-700">*</span>
                </FieldLabel>
                <input
                  id={`${formId}-title`}
                  autoFocus
                  value={draft.title}
                  placeholder={tx("The main line on the sustainability page")}
                  aria-invalid={titleError ? true : undefined}
                  aria-describedby={
                    titleError ? `${formId}-title-error` : undefined
                  }
                  onChange={(event) => {
                    setDraft({ ...draft, title: event.target.value });
                    setTitleError("");
                  }}
                  className={cn(
                    adminFieldClass,
                    titleError && "border-red-400",
                  )}
                />
                {titleError ? (
                  <div id={`${formId}-title-error`}>
                    <FieldError message={titleError} />
                  </div>
                ) : null}
              </div>
              <div>
                <FieldLabel htmlFor={`${formId}-subtitle`}>{tx("Subtitle")}</FieldLabel>
                <textarea
                  id={`${formId}-subtitle`}
                  value={draft.subtitle}
                  rows={4}
                  placeholder={tx("A short description under the title")}
                  onChange={(event) =>
                    setDraft({ ...draft, subtitle: event.target.value })
                  }
                  className={cn(adminFieldClass, "h-auto py-3")}
                />
              </div>
            </div>
          </section>

          <section
            className="border-t border-neutral-100 pt-5"
            aria-labelledby={`${formId}-buttons`}
          >
            <h3
              id={`${formId}-buttons`}
              className="text-sm font-semibold text-neutral-950"
            >
              {tx("Buttons")}
            </h3>
            <p className="mt-1 text-sm text-neutral-500">
              {tx("The filled button is first. The outline button is second.")}
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor={`${formId}-primary-label`}>
                  {tx("Primary button label")}
                </FieldLabel>
                <input
                  id={`${formId}-primary-label`}
                  value={draft.primaryLabel}
                  placeholder={tx("See all products")}
                  onChange={(event) =>
                    setDraft({ ...draft, primaryLabel: event.target.value })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <FieldLabel htmlFor={`${formId}-primary-link`}>
                  {tx("Primary button link")}
                </FieldLabel>
                <input
                  id={`${formId}-primary-link`}
                  value={draft.primaryHref}
                  placeholder="/products"
                  onChange={(event) =>
                    setDraft({ ...draft, primaryHref: event.target.value })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <FieldLabel htmlFor={`${formId}-secondary-label`}>
                  {tx("Secondary button label")}
                </FieldLabel>
                <input
                  id={`${formId}-secondary-label`}
                  value={draft.secondaryLabel}
                  placeholder={tx("Contact")}
                  onChange={(event) =>
                    setDraft({ ...draft, secondaryLabel: event.target.value })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <FieldLabel htmlFor={`${formId}-secondary-link`}>
                  {tx("Secondary button link")}
                </FieldLabel>
                <input
                  id={`${formId}-secondary-link`}
                  value={draft.secondaryHref}
                  placeholder="/contact-us"
                  onChange={(event) =>
                    setDraft({ ...draft, secondaryHref: event.target.value })
                  }
                  className={adminFieldClass}
                />
              </div>
            </div>
          </section>

          <section
            className="border-t border-neutral-100 pt-5"
            aria-labelledby={`${formId}-photos`}
          >
            <h3
              id={`${formId}-photos`}
              className="text-sm font-semibold text-neutral-950"
            >
              {tx("Photo")}
            </h3>
            <p className="mt-1 text-sm text-neutral-500">
              {tx("Optional. One photo beside the banner text; without it the banner uses a centred text-only layout.")}
            </p>
            <div className="mt-3 max-w-md">
              <SingleImageField
                id={`${formId}-photo`}
                optional
                value={{ id: "photo", ...draft.image }}
                altError={photoError}
                onBusy={(busy) =>
                  setUploading((count) => Math.max(0, count + (busy ? 1 : -1)))
                }
                onChange={(image) => {
                  setDraft((current) => ({
                    ...current,
                    image: { src: image?.src ?? "", alt: image?.alt ?? "" },
                  }));
                  setPhotoError("");
                }}
              />
            </div>
          </section>
          {saveError ? (
            <div role="alert">
              <FieldError message={saveError} />
            </div>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-neutral-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-5">
          <button
            type="button"
            data-form-dismiss=""
            onClick={onClose}
            className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
          >
            {tx("Cancel")}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || uploading > 0}
            className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
          >
            {saving ? tx("Saving…") : uploading > 0 ? tx("Uploading…") : tx("Save changes")}
          </button>
        </div>
      </AdminFormModal>
    </FormCloseGuard>
  );
}
