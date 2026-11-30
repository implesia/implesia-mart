"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  blankHeroSlide,
  createHeroSlide,
  deleteHeroSlide,
  getBannerSettings,
  getHeroSlide,
  heroImage,
  updateHeroSlide,
  type HeroBannerTemplate,
  type HeroSlideInput,
} from "@/lib/mart-api/hero";
import { MartApiError } from "@/lib/mart-api/products";
import { type HeroAccent } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { ImageField } from "../../../_components/image-field";
import {
  AdminLoading,
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
  FieldLabel,
} from "../../../_components/admin-ui";
import { HomeCmsHeader } from "../../_components/home-cms-header";
import { useConfirmDelete } from "../../../_components/confirm-delete";
import { useI18n } from "@/lib/i18n/provider";

const ACCENTS: { id: HeroAccent; label: string; swatch: string; banner: string }[] = [
  { id: "gold", label: "Gold", swatch: "bg-[#c4a35a]", banner: "bg-[linear-gradient(100deg,#1c1408_0%,#0c0d12_42%,#05060a_100%)]" },
  { id: "teal", label: "Teal", swatch: "bg-primary", banner: "bg-[linear-gradient(100deg,#071820_0%,#070c14_46%,#05060a_100%)]" },
  { id: "rose", label: "Rose", swatch: "bg-[#c45b7a]", banner: "bg-[linear-gradient(100deg,#1a0c14_0%,#0c0a10_46%,#05060a_100%)]" },
  { id: "ink", label: "Ink", swatch: "bg-[#243140]", banner: "bg-[linear-gradient(100deg,#071018_0%,#07090f_46%,#05060a_100%)]" },
];

export default function EditHomeHeroSlidePage() {
  const { tx } = useI18n();
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id ?? "");
  const creating = id === "new";
  const router = useRouter();
  const [banner, setBanner] = useState<HeroSlideInput | null>(creating ? blankHeroSlide() : null);
  const [activeTemplate, setActiveTemplate] = useState<HeroBannerTemplate>("classic");
  const [previewTemplate, setPreviewTemplate] = useState<HeroBannerTemplate>("classic");
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const confirmDelete = useConfirmDelete();

  useEffect(() => {
    let cancelled = false;
    getBannerSettings()
      .then((settings) => {
        if (cancelled) return;
        setActiveTemplate(settings.template);
        setPreviewTemplate(settings.template);
      })
      .catch(() => {
        /* non-blocking: defaults to classic */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (creating) return;
    let cancelled = false;
    getHeroSlide(id)
      .then((slide) => {
        if (cancelled) return;
        if (!slide) setMissing(true);
        else setBanner(slide);
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setError(loadError instanceof MartApiError ? loadError.message : "Could not load this slide.");
      });
    return () => {
      cancelled = true;
    };
  }, [creating, id]);

  if (!banner && !missing && !error) return <AdminLoading />;
  if (error && !banner) {
    return <p className="rounded-2xl bg-white px-4 py-10 text-center text-sm text-red-700 ring-1 ring-red-100">{error}</p>;
  }

  if (!banner) {
    return (
      <>
        <AdminPageHeader title={tx("Slide not found")} />
        <Link href="/admin/home/hero" className="text-sm font-medium text-primary">
          {tx("Back to hero slides")}
        </Link>
      </>
    );
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!banner) return;
    setSaving(true);
    setError("");
    try {
      if (creating) await createHeroSlide(banner);
      else await updateHeroSlide(id, banner);
      router.push("/admin/home/hero");
    } catch (saveError) {
      setSaving(false);
      setError(saveError instanceof MartApiError ? saveError.message : "Could not save the slide.");
    }
  }

  const accent = ACCENTS.find((item) => item.id === banner.accent) ?? ACCENTS[1];

  return (
    <form onSubmit={save}>
      <HomeCmsHeader
        title={creating ? "New slide" : "Edit slide"}
        description={
          creating
            ? "Write the slide, then save it. Turn on Live if it should appear on the home page."
            : "Changes show on the home page when this slide is live."
        }
        sectionId="hero"
        extra={
          <button
            type="submit"
            disabled={saving}
            className={cn(adminButtonClass.primary, "flex-1 justify-center sm:flex-none")}
          >
            {saving ? tx("Saving…") : creating ? tx("Create slide") : tx("Save")}
          </button>
        }
      />

      {error ? <p className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      {activeTemplate === "image_only" ? (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-primary/20 bg-primary/[0.05] px-4 py-3 text-xs leading-relaxed text-neutral-700">
          <MaterialIcon name="panorama" className="mt-0.5 shrink-0 text-[18px] text-primary" />
          <p>
            <strong className="font-semibold text-neutral-950">{tx("Full-Bleed Image template is active.")}</strong>{" "}
            {tx("On the home page, this slide renders purely as a full-bleed image (recommended 1600×640 px) with zero text overlay, and clicking it opens the")}{" "}
            <strong className="font-semibold text-neutral-950">{tx("Link")}</strong> {tx("URL below. Your headline, description, price, and button label remain saved in case you switch back to Classic.")}
          </p>
        </div>
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="order-2 flex flex-col gap-4 xl:order-1">
          <Panel
            title={tx("Copy")}
            badge={activeTemplate === "image_only" ? "Hidden in Image-Only" : undefined}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="banner-eyebrow"
                label={tx("Eyebrow")}
                value={banner.eyebrow}
                placeholder={tx("Short line above the title")}
                onChange={(eyebrow) => setBanner({ ...banner, eyebrow })}
              />
              <Field
                id="banner-price"
                label={tx("Price")}
                value={banner.priceLabel}
                placeholder={tx("৳999")}
                onChange={(priceLabel) => setBanner({ ...banner, priceLabel })}
              />
            </div>
            <Field
              id="banner-title"
              label={tx("Title")}
              value={banner.title}
              placeholder={tx("What visitors should notice")}
              onChange={(title) => setBanner({ ...banner, title })}
            />
            <div>
              <FieldLabel htmlFor="banner-description">{tx("Description")}</FieldLabel>
              <textarea
                id="banner-description"
                value={banner.description}
                rows={3}
                placeholder={tx("One or two lines under the title")}
                onChange={(event) => setBanner({ ...banner, description: event.target.value })}
                className={cn(adminFieldClass, "h-auto py-3")}
              />
            </div>
          </Panel>

          <Panel title={tx("Button")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="banner-cta"
                label={tx("Label")}
                value={banner.primaryCtaLabel}
                placeholder={tx("Order now")}
                onChange={(primaryCtaLabel) => setBanner({ ...banner, primaryCtaLabel })}
              />
              <Field
                id="banner-cta-href"
                label={tx("Link")}
                value={banner.primaryCtaHref}
                placeholder="/products"
                onChange={(primaryCtaHref) => setBanner({ ...banner, primaryCtaHref })}
              />
            </div>
          </Panel>

          <Panel title={tx("Image")}>
            <ImageField
              value={heroImage(banner.imageSrc)}
              onChange={(imageSrc) => setBanner({ ...banner, imageSrc })}
            />
            <Field
              id="banner-alt"
              label={tx("Image description")}
              value={banner.imageAlt}
              placeholder={tx("What the picture shows")}
              onChange={(imageAlt) => setBanner({ ...banner, imageAlt })}
            />
            <div>
              <FieldLabel>{tx("Background")}</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {ACCENTS.map((item) => {
                  const selected = banner.accent === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setBanner({ ...banner, accent: item.id })}
                      className={cn(
                        "inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-medium ring-1",
                        selected
                          ? "bg-neutral-950 text-white ring-neutral-950"
                          : "bg-white text-neutral-700 ring-neutral-200 hover:bg-neutral-50",
                      )}
                    >
                      <span className={cn("size-3 rounded-full", item.swatch)} />
                      {tx(item.label)}
                    </button>
                  );
                })}
              </div>
            </div>
          </Panel>

          <Panel title={tx("Visibility")}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-neutral-950">{banner.published ? tx("Live on the home page") : tx("Hidden")}</p>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {banner.published ? tx("Visitors can see this slide.") : tx("Saved, but not shown until you publish it.")}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={banner.published}
                onClick={() => setBanner({ ...banner, published: !banner.published })}
                className={cn(
                  "relative h-6 w-11 shrink-0 rounded-full",
                  banner.published ? "bg-primary" : "bg-neutral-300",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 size-5 rounded-full bg-white",
                    banner.published ? "left-5" : "left-0.5",
                  )}
                />
              </button>
            </div>
            {creating ? null : (
              <div className="border-t border-neutral-100 pt-4">
                <button
                  type="button"
                  onClick={() =>
                    void confirmDelete({
                      title: "Delete this slide?",
                      description: "It will be removed from the home page hero. This cannot be undone.",
                      successMessage: "Slide deleted",
                      errorMessage: "Could not delete the slide.",
                      onConfirm: async () => {
                        await deleteHeroSlide(id);
                        router.push("/admin/home/hero");
                      },
                    })
                  }
                  className="text-sm font-medium text-neutral-500 hover:text-red-600"
                >
                  {tx("Delete slide")}
                </button>
              </div>
            )}
          </Panel>
          {/* Mobile / Bottom Action Bar so users don't need to scroll back up to save */}
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end xl:hidden">
            <Link
              href="/admin/home/hero"
              className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
            >
              {tx("Cancel")}
            </Link>
            <button
              type="submit"
              disabled={saving}
              className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
            >
              {saving ? tx("Saving…") : creating ? tx("Create slide") : tx("Save changes")}
            </button>
          </div>
        </div>

        <aside className="order-1 xl:order-2 xl:sticky xl:top-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">{tx("Preview")}</p>
            <div className="inline-flex rounded-full bg-neutral-200/75 p-0.5" role="tablist" aria-label={tx("Preview template")}>
              {(
                [
                  { id: "classic", label: "Classic Split" },
                  { id: "image_only", label: "Image Only" },
                ] as const
              ).map((tab) => {
                const selected = previewTemplate === tab.id;
                const isLive = activeTemplate === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setPreviewTemplate(tab.id)}
                    className={cn(
                      "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors",
                      selected ? "bg-white text-neutral-950 shadow-xs" : "text-neutral-600 hover:text-neutral-900",
                    )}
                  >
                    {isLive ? <span className="size-1.5 rounded-full bg-emerald-500" title={tx("Live on home page")} /> : null}
                    {tx(tab.label)}
                  </button>
                );
              })}
            </div>
          </div>

          {previewTemplate === "image_only" ? (
            <div className={cn("relative aspect-[5/2] w-full overflow-hidden rounded-2xl text-white", accent.banner)}>
              {banner.imageSrc ? (
                <>
                  <Image
                    src={heroImage(banner.imageSrc)}
                    alt=""
                    aria-hidden
                    fill
                    sizes="(max-width: 1280px) 100vw, 50vw"
                    className="scale-110 object-cover opacity-55 blur-2xl"
                  />
                  <Image
                    src={heroImage(banner.imageSrc)}
                    alt={banner.imageAlt || banner.title || "Hero banner preview"}
                    fill
                    sizes="(max-width: 1280px) 100vw, 50vw"
                    className="object-contain object-center"
                  />
                </>
              ) : (
                <div className="grid h-full place-items-center text-white/45">
                  <div className="flex flex-col items-center gap-1.5">
                    <MaterialIcon name="panorama" className="text-[36px]" />
                    <span className="text-xs">{tx("Upload a 1600×640 px banner image")}</span>
                  </div>
                </div>
              )}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/40 via-black/15 to-transparent px-4 pt-6 pb-3"
              >
                <span className="flex gap-1.5">
                  <span className="h-1.5 w-5 rounded-full bg-white shadow-xs" />
                  <span className="size-1.5 rounded-full bg-white/55" />
                  <span className="size-1.5 rounded-full bg-white/55" />
                </span>
                <span className="flex gap-1.5">
                  <span className="grid size-8 place-items-center rounded-full bg-black/45 text-white ring-1 ring-white/25">‹</span>
                  <span className="grid size-8 place-items-center rounded-full bg-black/45 text-white ring-1 ring-white/25">›</span>
                </span>
              </div>
            </div>
          ) : (
            <div className={cn("overflow-hidden rounded-2xl text-white", accent.banner)}>
              <div className="grid min-h-48 grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] items-center sm:h-72 lg:h-80">
                <div className="min-w-0 px-4 py-4 sm:px-7 sm:py-6">
                  <p className="text-[11px] font-medium text-primary">{banner.eyebrow || tx("Eyebrow")}</p>
                  <p className="mt-1.5 text-lg font-bold leading-tight tracking-tight sm:mt-2 sm:text-3xl">
                    {banner.title || tx("Slide title")}
                  </p>
                  <p className="mt-1.5 line-clamp-2 max-w-[36ch] text-xs leading-relaxed text-white/70 sm:mt-2 sm:text-sm">
                    {banner.description || tx("Description shows here.")}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2.5 sm:mt-4 sm:gap-3">
                    <span className="inline-flex h-8 items-center rounded-full bg-primary px-3.5 text-xs font-semibold text-white sm:h-9 sm:px-4 sm:text-sm">
                      {banner.primaryCtaLabel || tx("Button")}
                    </span>
                    {banner.priceLabel ? (
                      <span className="text-xs font-semibold text-white/90 sm:text-sm">{banner.priceLabel}</span>
                    ) : null}
                  </div>
                </div>
                <div className="relative h-full">
                  {banner.imageSrc ? (
                    <Image src={heroImage(banner.imageSrc)} alt="" fill sizes="40vw" className="object-contain p-4" />
                  ) : (
                    <div className="grid h-full place-items-center text-white/40">
                      <MaterialIcon name="image" className="text-[32px]" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <p className="mt-3 text-xs text-neutral-500">
            {banner.published ? tx("This preview matches a live slide.") : tx("Hidden slides stay off the home page.")}
            {previewTemplate === "image_only"
              ? ` Clicking the banner navigates to ${banner.primaryCtaHref.trim() || "/products"}.`
              : ""}
          </p>
        </aside>
      </div>
    </form>
  );
}

function Panel({
  title,
  badge,
  children,
}: {
  title: string;
  badge?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl bg-white p-4 ring-1 ring-neutral-200/90 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-neutral-950">{title}</h2>
        {badge ? (
          <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium text-neutral-600">
            {badge}
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <input
        id={id}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={adminFieldClass}
      />
    </div>
  );
}
