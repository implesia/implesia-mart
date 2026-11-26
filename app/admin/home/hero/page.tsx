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
import { useConfirmDelete } from "../../_components/confirm-delete";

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
  const params = useSearchParams();
  const raw = params.get("status");
  const filter: PublishFilter = isFilter(raw) ? raw : "all";
  const [banners, setBanners] = useState<AdminHeroSlide[] | null>(null);
  const [activeTemplate, setActiveTemplate] = useState<HeroBannerTemplate>("classic");
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const confirmDelete = useConfirmDelete();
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
    return <p className="rounded-2xl bg-white px-4 py-10 text-center text-sm text-red-700 ring-1 ring-red-100">{error}</p>;
  }

  const canReorder = filter === "all" && !needle;
  const firstLiveId = banners.find((banner) => banner.published && banner.imageSrc)?.id;

  async function change(banner: AdminHeroSlide, published: boolean) {
    setError("");
    try {
      await updateHeroSlide(banner.id, { ...banner, published });
      setReloadKey((key) => key + 1);
    } catch (actionError) {
      setError(actionError instanceof MartApiError ? actionError.message : "Could not update the slide.");
    }
  }

  async function move(id: string, direction: "earlier" | "later") {
    setError("");
    try {
      await moveHeroSlide(id, direction);
      setReloadKey((key) => key + 1);
    } catch (actionError) {
      setError(actionError instanceof MartApiError ? actionError.message : "Could not reorder the slide.");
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
      [banner.eyebrow, banner.title, banner.description, banner.priceLabel, banner.primaryCtaLabel]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    return matches ? [{ banner, position: index + 1, isFirst: index === 0, isLast: index === banners.length - 1 }] : [];
  });

  return (
    <div>
      <HomeCmsHeader
        title="Hero"
        description="Manage the banner layout and slide order shown at the top of the home page."
        sectionId="hero"
        autosave
        extra={
          <Link href="/admin/home/hero/new" className={adminButtonClass.primary}>
            <MaterialIcon name="add" className="text-[18px]" />
            New slide
          </Link>
        }
      />

      <BannerSettingsEditor onTemplateChange={setActiveTemplate} />

      {error ? <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      <section className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-neutral-200/90">
        <div className="flex flex-col gap-3 border-b border-neutral-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex rounded-full bg-[#f5f6f8] p-1" role="tablist" aria-label="Filter slides">
              <FilterPill href={heroHref("all")} label="All" count={counts.all} active={filter === "all"} />
              <FilterPill href={heroHref("live")} label="Live" count={counts.live} active={filter === "live"} />
              <FilterPill href={heroHref("off")} label="Hidden" count={counts.off} active={filter === "off"} />
            </div>
          </div>
          <label className="relative block w-full sm:w-64">
            <MaterialIcon
              name="search"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[17px] text-neutral-400"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search slides…"
              aria-label="Search slides"
              className="h-9 w-full rounded-xl border border-neutral-200 bg-[#f5f6f8] pr-3 pl-9 text-xs text-neutral-950 outline-none placeholder:text-neutral-500 focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/20"
            />
          </label>
        </div>

        {!canReorder && visible.length > 0 ? (
          <p className="border-b border-neutral-100 bg-[#fafbfc] px-5 py-2.5 text-xs text-neutral-500">
            Switch to All and clear search to change the slide order.
          </p>
        ) : null}

        {visible.length === 0 ? (
          <EmptyState filtered={Boolean(needle) || filter !== "all"} />
        ) : (
          <ol>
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
        "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium",
        active ? "bg-white text-neutral-950 shadow-sm" : "text-neutral-500 hover:text-neutral-800",
      )}
    >
      {label}
      <span className={cn("text-xs tabular-nums", active ? "text-primary" : "text-neutral-500")}>{count}</span>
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
  onToggle: (published: boolean) => void;
  onMove: (direction: "earlier" | "later") => void;
  onDelete: () => void;
}) {
  const isImageOnly = template === "image_only";
  return (
    <li className="border-t border-neutral-100 first:border-t-0 transition-colors hover:bg-neutral-50/70">
      <div className="flex flex-col gap-2.5 px-4 py-3 sm:px-5 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="w-5 shrink-0 text-right text-xs font-semibold tabular-nums text-neutral-400">
            {position}
          </span>
          <Link
            href={`/admin/home/hero/${banner.id}`}
            className={cn(
              "relative block h-12 w-24 shrink-0 overflow-hidden rounded-lg ring-1 ring-black/10 sm:h-14 sm:w-32",
              PREVIEW_BG[banner.accent],
            )}
          >
            {banner.imageSrc ? (
              <Image
                src={heroImage(banner.imageSrc)}
                alt=""
                fill
                sizes="128px"
                className={isImageOnly ? "object-contain object-center" : "object-contain p-1"}
              />
            ) : (
              <span className="grid h-full place-items-center text-[11px] text-white/50">No image</span>
            )}
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/admin/home/hero/${banner.id}`}
                className="truncate text-sm font-semibold text-neutral-950 hover:text-primary"
              >
                {banner.title || banner.imageAlt || "Untitled slide"}
              </Link>
              {showsFirst ? (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                  First
                </span>
              ) : null}
              {!banner.published ? (
                <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-500">
                  Hidden
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-xs text-neutral-500">
              {isImageOnly
                ? `Link: ${banner.primaryCtaHref || "/products"}`
                : [banner.priceLabel, banner.primaryCtaLabel].filter(Boolean).join(" · ") || "Add a price and button"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-1.5 pl-8 lg:pl-0">
          <button
            type="button"
            role="switch"
            aria-checked={banner.published}
            title={banner.published ? "Live — click to hide" : "Hidden — click to publish"}
            aria-label={banner.published ? `Hide ${banner.title || "slide"}` : `Publish ${banner.title || "slide"}`}
            onClick={() => onToggle(!banner.published)}
            className="mr-1 inline-flex cursor-pointer items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2"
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
          </button>
          <IconButton
            label="Move up"
            icon="arrow_upward"
            disabled={!canReorder || isFirst}
            onClick={() => onMove("earlier")}
          />
          <IconButton
            label="Move down"
            icon="arrow_downward"
            disabled={!canReorder || isLast}
            onClick={() => onMove("later")}
          />
          <Link
            href={`/admin/home/hero/${banner.id}`}
            title="Edit slide"
            aria-label={`Edit ${banner.title || "slide"}`}
            className="grid size-8 place-items-center rounded-lg text-neutral-500 transition-colors hover:bg-indigo-50 hover:text-indigo-700"
          >
            <MaterialIcon name="edit" className="text-[18px]" />
          </Link>
          <IconButton label="Delete slide" icon="delete" danger onClick={onDelete} />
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
        "grid size-9 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 disabled:opacity-30",
        danger && "hover:bg-red-50 hover:text-red-600",
      )}
    >
      <MaterialIcon name={icon} className="text-[18px]" />
    </button>
  );
}

function EmptyState({ filtered }: { filtered: boolean }) {
  return (
    <div className="px-5 py-16 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#f5f6f8] text-neutral-500">
        <MaterialIcon name="view_carousel" className="text-[24px]" />
      </span>
      <p className="mt-3 text-sm font-semibold text-neutral-950">
        {filtered ? "No slides match" : "No hero slides yet"}
      </p>
      <p className="mt-1 text-sm text-neutral-500">
        {filtered ? "Try another filter or clear the search." : "Add a slide to show it at the top of the home page."}
      </p>
      {filtered ? null : (
        <Link
          href="/admin/home/hero/new"
          className="mt-4 inline-flex h-10 items-center rounded-full bg-primary px-4 text-sm font-semibold text-white hover:bg-primary/80"
        >
          New slide
        </Link>
      )}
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
