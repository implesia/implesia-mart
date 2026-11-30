"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  deleteHeroSlide,
  heroImage,
  listHeroSlides,
  moveHeroSlide,
  updateHeroSlide,
  type AdminHeroSlide,
  type HeroBannerTemplate,
} from "@/lib/mart-api/hero";
import { MartApiError } from "@/lib/mart-api/products";
import { type HeroAccent } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { adminButtonClass, AdminLoading } from "../../_components/admin-ui";
import { BannerSettingsEditor } from "../_components/banner-settings-editor";
import { HomeCmsHeader } from "../_components/home-cms-header";
import { useAdminNotify, useConfirmDelete } from "../../_components/confirm-delete";
import { useI18n } from "@/lib/i18n/provider";

type PublishFilter = "all" | "live" | "off";

const PREVIEW_BG: Record<HeroAccent, string> = {
  gold: "bg-[#1c1408]",
  teal: "bg-[#071820]",
  rose: "bg-[#1a0c14]",
  ink: "bg-[#071018]",
};

function isFilter(value: string | null): value is Exclude<PublishFilter, "all"> {
  return value === "live" || value === "off";
}

function heroHref(filter: PublishFilter) {
  if (filter === "all") return "/admin/home/hero";
  return `/admin/home/hero?status=${filter}`;
}

function HeroSlidesView() {
  const { tx } = useI18n();
  const params = useSearchParams();
  const raw = params.get("status");
  const filter: PublishFilter = isFilter(raw) ? raw : "all";
  const [banners, setBanners] = useState<AdminHeroSlide[] | null>(null);
  const [activeTemplate, setActiveTemplate] = useState<HeroBannerTemplate>("classic");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const confirmDelete = useConfirmDelete();
  const notify = useAdminNotify();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();

  useEffect(() => {
    let cancelled = false;
    listHeroSlides()
      .then((next) => {
        if (!cancelled) {
          setBanners(next);
          setError("");
        }
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setError(loadError instanceof MartApiError ? loadError.message : "Could not load hero slides.");
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  if (!banners && !error) return <AdminLoading />;
  if (!banners) {
    return (
      <p className="rounded-2xl bg-white px-4 py-10 text-center text-sm text-red-700 ring-1 ring-red-100">
        {error}
      </p>
    );
  }

  const canReorder = filter === "all" && !needle;
  const firstLiveId = banners.find((banner) => banner.published && banner.imageSrc)?.id;

  async function change(banner: AdminHeroSlide, published: boolean) {
    setError("");
    setBusyId(banner.id);
    try {
      await updateHeroSlide(banner.id, { ...banner, published });
      notify(published ? "Slide is now live" : "Slide hidden", "ok");
      setReloadKey((key) => key + 1);
    } catch (actionError) {
      setError(actionError instanceof MartApiError ? actionError.message : "Could not update the slide.");
    } finally {
      setBusyId(null);
    }
  }

  async function move(id: string, direction: "earlier" | "later") {
    setError("");
    setBusyId(id);
    try {
      await moveHeroSlide(id, direction);
      setReloadKey((key) => key + 1);
    } catch (actionError) {
      setError(actionError instanceof MartApiError ? actionError.message : "Could not reorder the slide.");
    } finally {
      setBusyId(null);
    }
  }

  function remove(id: string) {
    setError("");
    void confirmDelete({
      title: "Delete this slide?",
      description: "It will be removed from the home page hero. This cannot be undone.",
      successMessage: "Slide deleted",
      errorMessage: "Could not delete the slide.",
      onConfirm: async () => {
        await deleteHeroSlide(id);
        setReloadKey((key) => key + 1);
      },
    });
  }

  const counts = {
    all: banners.length,
    live: banners.filter((banner) => banner.published).length,
    off: banners.filter((banner) => !banner.published).length,
  };
  const visible = banners.flatMap((banner, index) => {
    if (filter === "live" && !banner.published) return [];
    if (filter === "off" && banner.published) return [];
    const matches =
      !needle ||
      [banner.eyebrow, banner.title, banner.description, banner.priceLabel, banner.primaryCtaLabel, banner.primaryCtaHref]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    return matches ? [{ banner, position: index + 1, isFirst: index === 0, isLast: index === banners.length - 1 }] : [];
  });

  return (
    <div className="min-w-0">
      <HomeCmsHeader
        title={tx("Hero")}
        description={tx("Manage the banner layout and slide order shown at the top of the home page.")}
        sectionId="hero"
        autosave
        extra={
          <Link
            href="/admin/home/hero/new"
            className={cn(adminButtonClass.primary, "flex-1 justify-center sm:flex-none")}
          >
            <MaterialIcon name="add" className="text-[18px]" />
            {tx("New slide")}
          </Link>
        }
      />

      <BannerSettingsEditor onTemplateChange={setActiveTemplate} />

      {error ? (
        <p role="alert" className="mb-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700 ring-1 ring-red-100">
          {error}
        </p>
      ) : null}

      {counts.all > 0 && counts.live === 0 ? (
        <div className="mb-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900">
          <MaterialIcon name="info" className="mt-0.5 shrink-0 text-[16px] text-amber-600" />
          <p>
            {tx("No slides are currently live. Turn on the")} <strong>{tx("Live")}</strong> {tx("switch on at least one slide to show the hero banner on your storefront.")}
          </p>
        </div>
      ) : null}

      <section className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-neutral-200/90">
        {/* Responsive Filter + Search Toolbar */}
        <div className="flex flex-col gap-3 border-b border-neutral-100 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div
            className="grid w-full grid-cols-3 rounded-xl bg-[#f5f6f8] p-1 sm:inline-flex sm:w-auto sm:rounded-full"
            role="tablist"
            aria-label={tx("Filter slides")}
          >
            <FilterPill href={heroHref("all")} label={tx("All")} count={counts.all} active={filter === "all"} />
            <FilterPill href={heroHref("live")} label={tx("Live")} count={counts.live} active={filter === "live"} />
            <FilterPill href={heroHref("off")} label={tx("Hidden")} count={counts.off} active={filter === "off"} />
          </div>

          <label className="relative block w-full sm:w-64 md:w-72">
            <MaterialIcon
              name="search"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[17px] text-neutral-400"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={tx("Search slides…")}
              aria-label={tx("Search slides")}
              className="h-9 w-full rounded-xl border border-neutral-200 bg-[#f5f6f8] pr-8 pl-9 text-xs text-neutral-950 outline-none placeholder:text-neutral-500 focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/20"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={tx("Clear search")}
                className="absolute top-1/2 right-2 grid size-5 -translate-y-1/2 place-items-center rounded-full text-neutral-400 hover:bg-neutral-200/70 hover:text-neutral-700"
              >
                <MaterialIcon name="close" className="text-[14px]" />
              </button>
            ) : null}
          </label>
        </div>

        {!canReorder && visible.length > 0 ? (
          <p className="border-b border-neutral-100 bg-[#fafbfc] px-4 py-2 text-xs text-neutral-500 sm:px-5">
            {tx("Switch to")} <strong>{tx("All")}</strong> {tx("and clear search to change the slide order.")}
          </p>
        ) : null}

        {visible.length === 0 ? (
          <EmptyState filtered={Boolean(needle) || filter !== "all"} onClear={() => setQuery("")} />
        ) : (
          <ol className="divide-y divide-neutral-100">
            {visible.map(({ banner, position, isFirst, isLast }) => (
              <SlideRow
                key={banner.id}
                banner={banner}
                template={activeTemplate}
                position={position}
                showsFirst={banner.id === firstLiveId}
                canReorder={canReorder}
                isFirst={isFirst}
                isLast={isLast}
                busy={busyId === banner.id}
                onToggle={(published) => void change(banner, published)}
                onMove={(direction) => void move(banner.id, direction)}
                onDelete={() => remove(banner.id)}
              />
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function FilterPill({
  href,
  label,
  count,
  active,
}: {
  href: string;
  label: string;
  count: number;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      role="tab"
      aria-selected={active}
      className={cn(
        "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors sm:rounded-full sm:px-3 sm:text-sm",
        active ? "bg-white text-neutral-950 shadow-xs" : "text-neutral-500 hover:text-neutral-800",
      )}
    >
      <span>{label}</span>
      <span className={cn("text-[11px] tabular-nums sm:text-xs", active ? "text-primary" : "text-neutral-500")}>
        {count}
      </span>
    </Link>
  );
}

function SlideRow({
  banner,
  template,
  position,
  showsFirst,
  canReorder,
  isFirst,
  isLast,
  busy,
  onToggle,
  onMove,
  onDelete,
}: {
  banner: AdminHeroSlide;
  template: HeroBannerTemplate;
  position: number;
  showsFirst: boolean;
  canReorder: boolean;
  isFirst: boolean;
  isLast: boolean;
  busy: boolean;
  onToggle: (published: boolean) => void;
  onMove: (direction: "earlier" | "later") => void;
  onDelete: () => void;
}) {
  const { tx } = useI18n();
  const isImageOnly = template === "image_only";
  const missingImage = !banner.imageSrc;

  return (
    <li className={cn("transition-colors hover:bg-neutral-50/70", busy && "opacity-65")}>
      <div className="flex flex-col gap-3 px-3.5 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:gap-4">
        {/* Slide Preview + Copy */}
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5 sm:shrink-0">
            <span
              className="grid size-6 shrink-0 place-items-center rounded-full bg-neutral-100 text-[11px] font-semibold tabular-nums text-neutral-500"
              title={`Slide position #${position}`}
            >
              {position}
            </span>
            <Link
              href={`/admin/home/hero/${banner.id}`}
              className={cn(
                "relative block aspect-[5/2] w-full flex-1 overflow-hidden rounded-xl ring-1 ring-black/10 sm:h-16 sm:w-36 sm:flex-none",
                PREVIEW_BG[banner.accent],
              )}
            >
              {banner.imageSrc ? (
                <Image
                  src={heroImage(banner.imageSrc)}
                  alt={banner.imageAlt || banner.title || ""}
                  fill
                  sizes="(max-width: 640px) 85vw, 144px"
                  className={isImageOnly ? "object-contain object-center" : "object-contain p-1"}
                />
              ) : (
                <span className="flex h-full flex-col items-center justify-center gap-0.5 text-[11px] text-white/55">
                  <MaterialIcon name="image_not_supported" className="text-[18px]" />
                  {tx("No image")}
                </span>
              )}
            </Link>
          </div>

          <div className="min-w-0 flex-1 pl-8 sm:pl-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/admin/home/hero/${banner.id}`}
                className="truncate text-sm font-semibold text-neutral-950 hover:text-primary"
              >
                {banner.title || banner.imageAlt || tx("Untitled slide")}
              </Link>
              {showsFirst ? (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                  {tx("First slide")}
                </span>
              ) : null}
              {!banner.published ? (
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-500">
                  {tx("Hidden")}
                </span>
              ) : null}
              {missingImage ? (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200/80">
                  {tx("Add image")}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-xs text-neutral-500">
              {isImageOnly
                ? `Link: ${banner.primaryCtaHref || "/products"}`
                : [banner.priceLabel, banner.primaryCtaLabel].filter(Boolean).join(" · ") || tx("Add a price and button")}
            </p>
          </div>
        </div>

        {/* Responsive Actions Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-2.5 pl-8 sm:pl-0 lg:shrink-0 lg:justify-end lg:border-t-0 lg:pt-0">
          {/* Status Switch with Clear Label */}
          <button
            type="button"
            role="switch"
            aria-checked={banner.published}
            disabled={busy}
            title={banner.published ? "Live — click to hide" : "Hidden — click to publish"}
            aria-label={banner.published ? `Hide ${banner.title || "slide"}` : `Publish ${banner.title || "slide"}`}
            onClick={() => onToggle(!banner.published)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-neutral-100/80 py-1 pr-2.5 pl-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50"
          >
            <span
              className={cn(
                "relative h-5 w-9 shrink-0 rounded-full transition-colors",
                banner.published ? "bg-emerald-500" : "bg-neutral-300",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-all",
                  banner.published ? "left-4" : "left-0.5",
                )}
              />
            </span>
            <span className={cn("text-[11px] font-semibold", banner.published ? "text-emerald-700" : "text-neutral-500")}>
              {banner.published ? tx("Live") : tx("Hidden")}
            </span>
          </button>

          {/* Reorder + Edit + Delete Controls */}
          <div className="flex items-center gap-1">
            <IconButton
              label={tx("Move up")}
              icon="arrow_upward"
              disabled={busy || !canReorder || isFirst}
              onClick={() => onMove("earlier")}
            />
            <IconButton
              label={tx("Move down")}
              icon="arrow_downward"
              disabled={busy || !canReorder || isLast}
              onClick={() => onMove("later")}
            />
            <Link
              href={`/admin/home/hero/${banner.id}`}
              title={tx("Edit slide")}
              aria-label={`Edit ${banner.title || "slide"}`}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-neutral-200 bg-white px-2.5 text-xs font-semibold text-neutral-700 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 lg:size-9 lg:justify-center lg:rounded-full lg:border-0 lg:bg-transparent lg:px-0 lg:text-neutral-500"
            >
              <MaterialIcon name="edit" className="text-[17px]" />
              <span className="lg:hidden">{tx("Edit")}</span>
            </Link>
            <IconButton label={tx("Delete slide")} icon="delete" danger disabled={busy} onClick={onDelete} />
          </div>
        </div>
      </div>
    </li>
  );
}

function IconButton({
  label,
  icon,
  onClick,
  danger,
  disabled,
}: {
  label: string;
  icon: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid size-9 place-items-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-100 disabled:pointer-events-none disabled:opacity-30",
        danger && "hover:bg-red-50 hover:text-red-600",
      )}
    >
      <MaterialIcon name={icon} className="text-[18px]" />
    </button>
  );
}

function EmptyState({ filtered, onClear }: { filtered: boolean; onClear: () => void }) {
  const { tx } = useI18n();
  return (
    <div className="px-5 py-14 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#f5f6f8] text-neutral-500">
        <MaterialIcon name="view_carousel" className="text-[24px]" />
      </span>
      <p className="mt-3 text-sm font-semibold text-neutral-950">
        {filtered ? tx("No slides match your filter") : tx("No hero slides yet")}
      </p>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-neutral-500">
        {filtered
          ? tx("Try switching back to All or clearing the search box.")
          : tx("Add your first slide to showcase featured offers at the top of your home page.")}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {filtered ? (
          <Link href="/admin/home/hero" onClick={onClear} className={adminButtonClass.secondary}>
            {tx("Show all slides")}
          </Link>
        ) : (
          <Link href="/admin/home/hero/new" className={adminButtonClass.primary}>
            <MaterialIcon name="add" className="text-[18px]" />
            {tx("New slide")}
          </Link>
        )}
      </div>
    </div>
  );
}

export default function AdminHomeHeroPage() {
  return (
    <Suspense fallback={<AdminLoading />}>
      <HeroSlidesView />
    </Suspense>
  );
}
