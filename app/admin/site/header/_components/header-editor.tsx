"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { adminCoverSrc, canOptimize } from "@/lib/blog-view";
import {
  HEADER_LIMITS,
  headerDraftError,
  navItemsToShow,
  type HeaderAdmin,
} from "@/lib/header-view";
import { getAdminHeader, resetHeader, saveHeader } from "@/lib/mart-api/header";
import { MartApiError } from "@/lib/mart-api/products";
import { cn } from "@/lib/utils";

import {
  AdminLoading,
  AdminNotice,
  AdminPageHeader,
  FieldLabel,
  adminButtonClass,
  adminFieldClass,
} from "../../../_components/admin-ui";
import { useConfirmDelete } from "../../../_components/confirm-delete";
import { ImageField } from "../../../_components/image-field";
import { Card, LinkList } from "../../footer/_components/footer-editor";
import { DropshippingMenuQuickAdd } from "../../_components/dropshipping-menu-quick-add";
import { useI18n } from "@/lib/i18n/provider";

const SAME = (a: HeaderAdmin, b: HeaderAdmin) => JSON.stringify(a) === JSON.stringify(b);

const BUILTIN_LOGO = "/images/common/logo.png";

const QUICK_LINK_PRESETS = [
  { label: "Home", href: "/" },
  { label: "Products", href: "/products" },
  { label: "About Us", href: "/about-us" },
  { label: "Sustainability", href: "/sustainability" },
  { label: "Contact", href: "/contact-us" },
  { label: "Blogs", href: "/blogs" },
  { label: "FAQs", href: "/faqs" },
  { label: "Shipping", href: "/shipping-returns" },
] as const;

type PreviewViewport = "desktop" | "mobile";

function HeaderLivePreview({
  draft,
  viewport,
  onViewportChange,
}: {
  draft: HeaderAdmin;
  viewport: PreviewViewport;
  onViewportChange: (next: PreviewViewport) => void;
}) {
  const { tx } = useI18n();
  const previewLinks = useMemo(() => navItemsToShow(draft.items), [draft.items]);
  const logoPreviewSrc = draft.logoSrc ? adminCoverSrc(draft.logoSrc) : BUILTIN_LOGO;
  const logoPreviewAlt = draft.logoSrc ? draft.logoAlt.trim() || "Storefront logo" : "Implesia Mart";

  return (
    <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0b2628] via-[#0d3133] to-[#081718] p-4 text-white shadow-sm ring-1 ring-white/10 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-emerald-300 ring-1 ring-white/15">
            <MaterialIcon name="visibility" className="text-[18px]" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold tracking-tight text-white sm:text-base">
                {tx("Live storefront preview")}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-200 uppercase ring-1 ring-emerald-300/25">
                <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden />
                {tx("Instant")}
              </span>
            </div>
            <p className="text-xs text-white/65">
              {tx("Reflects your current logo and enabled navigation links as you edit.")}
            </p>
          </div>
        </div>

        <div
          className="inline-flex w-full rounded-full bg-white/10 p-1 ring-1 ring-white/15 sm:w-auto"
          role="group"
          aria-label={tx("Preview device")}
        >
          <button
            type="button"
            onClick={() => onViewportChange("desktop")}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-initial",
              viewport === "desktop"
                ? "bg-white text-neutral-950 shadow-xs"
                : "text-white/80 hover:text-white",
            )}
          >
            <MaterialIcon name="desktop_windows" className="text-[16px]" />
            {tx("Desktop")}
          </button>
          <button
            type="button"
            onClick={() => onViewportChange("mobile")}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-initial",
              viewport === "mobile"
                ? "bg-white text-neutral-950 shadow-xs"
                : "text-white/80 hover:text-white",
            )}
          >
            <MaterialIcon name="smartphone" className="text-[16px]" />
            {tx("Mobile")}
          </button>
        </div>
      </div>

      {/* Preview Canvas */}
      <div className="mt-4">
        {viewport === "desktop" ? (
          <div className="overflow-hidden rounded-xl border border-white/15 bg-white text-neutral-900 shadow-lg">
            {/* Browser chrome */}
            <div className="flex items-center gap-2 border-b border-neutral-200/80 bg-neutral-100/90 px-3 py-1.5">
              <div className="flex items-center gap-1">
                <span className="size-2 rounded-full bg-rose-400/80" />
                <span className="size-2 rounded-full bg-amber-400/80" />
                <span className="size-2 rounded-full bg-emerald-400/80" />
              </div>
              <div className="mx-auto max-w-xs flex-1 truncate rounded-md bg-white px-2.5 py-0.5 text-center text-[10px] font-medium text-neutral-500 ring-1 ring-neutral-200/80">
                {tx("implesiamart.com")}
              </div>
            </div>

            {/* Storefront top bar */}
            <div className="pointer-events-none select-none overflow-x-auto">
              <div className="min-w-[540px]">
                <div className="flex items-center justify-between gap-4 border-b border-neutral-200/80 bg-white px-4 py-2.5">
                  <div className="relative h-8 w-32 shrink-0">
                    <Image
                      src={logoPreviewSrc}
                      alt={logoPreviewAlt}
                      fill
                      unoptimized={!canOptimize(logoPreviewSrc)}
                      className="object-contain object-left"
                      sizes="128px"
                    />
                  </div>
                  <div className="flex h-8 max-w-xs flex-1 items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3 text-[11px] text-neutral-400">
                    <MaterialIcon name="search" className="text-[15px]" />
                    <span className="truncate">{tx("Search products…")}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5 text-neutral-600">
                    <MaterialIcon name="call" className="text-[17px]" />
                    <MaterialIcon name="receipt_long" className="text-[18px]" />
                    <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-2.5 py-1 text-[11px] font-semibold text-neutral-700">
                      <MaterialIcon name="person" className="text-[14px]" />
                      {tx("Login")}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-neutral-900 px-2.5 py-1 text-[11px] font-semibold text-white">
                      <MaterialIcon name="shopping_bag" className="text-[14px]" />
                      0
                    </span>
                  </div>
                </div>

                {/* Dark categories & nav bar */}
                <div className="flex items-center gap-2.5 bg-neutral-950 px-4 py-2 text-white">
                  <span className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-white px-2 text-[11px] font-semibold text-neutral-950">
                    <MaterialIcon name="apps" className="text-[14px]" />
                    {tx("Categories")}
                    <MaterialIcon name="expand_more" className="text-[14px]" />
                  </span>
                  <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
                    {previewLinks.map((item, idx) => (
                      <span
                        key={`${idx}-${item.href}-${item.label}`}
                        className={cn(
                          "inline-flex h-7 shrink-0 items-center rounded-md px-2 text-[11px] font-medium whitespace-nowrap",
                          idx === 0 ? "bg-white/15 font-semibold text-white" : "text-white/80",
                        )}
                      >
                        {item.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-[320px] overflow-hidden rounded-2xl border border-white/15 bg-white text-neutral-900 shadow-lg">
            {/* Mobile top bar */}
            <div className="pointer-events-none select-none">
              <div className="flex items-center justify-between gap-2 border-b border-neutral-200/80 px-3 py-2.5">
                <div className="relative h-7 w-28 shrink-0">
                  <Image
                    src={logoPreviewSrc}
                    alt={logoPreviewAlt}
                    fill
                    unoptimized={!canOptimize(logoPreviewSrc)}
                    className="object-contain object-left"
                    sizes="112px"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-neutral-700">
                  <span className="inline-flex size-7 items-center justify-center rounded-lg bg-neutral-100">
                    <MaterialIcon name="shopping_bag" className="text-[16px]" />
                  </span>
                  <span className="inline-flex size-7 items-center justify-center rounded-lg bg-neutral-100">
                    <MaterialIcon name="search" className="text-[16px]" />
                  </span>
                  <span className="inline-flex size-7 items-center justify-center rounded-lg bg-neutral-950 text-white">
                    <MaterialIcon name="menu" className="text-[16px]" />
                  </span>
                </div>
              </div>

              {/* Mobile drawer preview */}
              <div className="bg-neutral-50/70 p-3">
                <p className="mb-1.5 text-[10px] font-semibold tracking-wider text-neutral-400 uppercase">
                  {tx("Mobile drawer links (")}{previewLinks.length})
                </p>
                <div className="space-y-1">
                  {previewLinks.map((item, idx) => (
                    <div
                      key={`${idx}-${item.href}-${item.label}`}
                      className={cn(
                        "flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium",
                        idx === 0
                          ? "bg-neutral-950 text-white"
                          : "bg-white text-neutral-800 ring-1 ring-neutral-200/70",
                      )}
                    >
                      <span className="truncate">{item.label}</span>
                      <MaterialIcon
                        name={idx === 0 ? "check" : "chevron_right"}
                        className={cn("text-[15px]", idx === 0 ? "text-white/80" : "text-neutral-400")}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function HeaderEditor() {
  const { tx } = useI18n();
  const [saved, setSaved] = useState<HeaderAdmin | null>(null);
  const [draft, setDraft] = useState<HeaderAdmin | null>(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [viewport, setViewport] = useState<PreviewViewport>("desktop");
  const confirmDelete = useConfirmDelete();

  useEffect(() => {
    let cancelled = false;
    getAdminHeader()
      .then((next) => {
        if (cancelled) return;
        setSaved(next);
        setDraft(next);
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(e instanceof MartApiError ? e.message : "Could not load the header.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const header = (
    <AdminPageHeader
      title={tx("Header")}
      description={tx("Manage the brand logo and navigation links shown at the top of every storefront page and in the mobile drawer.")}
      action={
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-white px-4 text-sm font-medium text-neutral-800 ring-1 ring-neutral-200 transition-colors hover:bg-neutral-50 sm:w-auto"
        >
          {tx("View on site")}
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
  if (!saved || !draft) {
    return (
      <div className="min-w-0 space-y-4">
        {header}
        <AdminLoading />
      </div>
    );
  }

  const dirty = !SAME(saved, draft);
  const problem = headerDraftError(draft.items, draft.logoSrc, draft.logoAlt);
  const enabledCount = draft.items.filter((item) => item.enabled).length;
  const hiddenCount = draft.items.length - enabledCount;
  const existingHrefs = new Set(draft.items.map((item) => item.href.trim().toLowerCase()));
  const availablePresets = QUICK_LINK_PRESETS.filter(
    (preset) => !existingHrefs.has(preset.href.toLowerCase()),
  );
  const canAddMore = draft.items.length < HEADER_LIMITS.items;

  function change(patch: Partial<HeaderAdmin>) {
    setDraft((current) => (current ? { ...current, ...patch } : current));
    setError("");
    setNotice("");
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !dirty || !draft) return;
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const next = await saveHeader(draft);
      if (draft.logoSrc.startsWith("blob:")) URL.revokeObjectURL(draft.logoSrc);
      setSaved(next);
      setDraft(next);
      setNotice("Saved. The header is live on the storefront.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the header.");
    } finally {
      setBusy(false);
    }
  }

  function onReset() {
    if (busy) return;
    setError("");
    void confirmDelete({
      title: "Restore the built-in header?",
      description: "Your saved menu and logo will be removed.",
      confirmLabel: "Restore",
      successMessage: "Restored the built-in header.",
      errorMessage: "Could not restore the default header.",
      onConfirm: async () => {
        setBusy(true);
        try {
          const next = await resetHeader();
          setSaved(next);
          setDraft(next);
        } finally {
          setBusy(false);
        }
      },
    });
  }

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      {header}

      <DropshippingMenuQuickAdd
        surface="header"
        current={saved}
        onUpdated={(next, msg) => {
          setSaved(next);
          setDraft(next);
          setNotice(msg);
        }}
      />

      {/* Quick overview strip */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-neutral-200/90">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MaterialIcon name="image" className="text-[20px]" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Navbar logo")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950">
              {draft.logoSrc ? tx("Custom logo") : tx("Built-in logo")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-neutral-200/90">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <MaterialIcon name="menu" className="text-[20px]" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Menu links")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950 tabular-nums">
              {enabledCount} {tx("visible")}
              {hiddenCount > 0 ? (
                <span className="ml-1 font-normal text-neutral-500">({hiddenCount} {tx("hidden)")}</span>
              ) : null}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-neutral-200/90">
          <span
            className={cn(
              "inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
              dirty ? "bg-amber-50 text-amber-700" : "bg-neutral-100 text-neutral-700",
            )}
          >
            <MaterialIcon name={dirty ? "edit_note" : "check_circle"} className="text-[20px]" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Publish status")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950">
              {dirty ? tx("Unsaved draft") : saved.isDefault ? tx("Built-in default") : tx("Live on storefront")}
            </p>
          </div>
        </div>
      </div>

      {saved.isDefault ? (
        <AdminNotice tone="success">
          {tx("Showing the built-in menu and logo. Make a change and save to start managing them here. The footer is managed under Site → Footer.")}
        </AdminNotice>
      ) : null}
      {saved.logoNeedsUpload ? (
        <AdminNotice tone="warning">
          {tx("The saved logo can no longer be shown on the site. Upload it again and save.")}
        </AdminNotice>
      ) : null}

      {/* Live interactive preview */}
      <HeaderLivePreview draft={draft} viewport={viewport} onViewportChange={setViewport} />

      <form onSubmit={onSubmit} className="grid min-w-0 gap-4 sm:gap-5" aria-busy={busy}>
        <Card
          title={tx("Brand logo")}
          icon="branding_watermark"
          hint={tx("Shown at the left of the storefront navbar. Leave empty to use the built-in Implesia Mart logo.")}
          badge={
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold",
                draft.logoSrc
                  ? "bg-primary/10 text-primary"
                  : "bg-neutral-100 text-neutral-600",
              )}
            >
              {draft.logoSrc ? tx("Custom upload") : tx("Built-in")}
            </span>
          }
        >
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
            <div className="min-w-0">
              <ImageField
                label={tx("Logo image (optional)")}
                variant="thumb"
                value={adminCoverSrc(draft.logoSrc)}
                onChange={(logoSrc) =>
                  change({ logoSrc, logoAlt: logoSrc ? draft.logoAlt || "Implesia Mart" : "" })
                }
                onBusy={setPicking}
              />
            </div>

            <div className="min-w-0 space-y-3">
              {draft.logoSrc ? (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <FieldLabel htmlFor="header-logo-alt">{tx("Logo description (alt text)")}</FieldLabel>
                    <span className="text-xs text-neutral-400 tabular-nums">
                      {draft.logoAlt.length}/{HEADER_LIMITS.logoAlt}
                    </span>
                  </div>
                  <input
                    id="header-logo-alt"
                    className={adminFieldClass}
                    value={draft.logoAlt}
                    maxLength={HEADER_LIMITS.logoAlt}
                    placeholder={tx("e.g. Implesia Mart")}
                    onChange={(e) => change({ logoAlt: e.target.value })}
                  />
                </div>
              ) : null}

              <div className="rounded-xl border border-neutral-200/80 bg-neutral-50/80 p-3.5 text-xs leading-relaxed text-neutral-600">
                <p className="font-semibold text-neutral-800">{tx("Recommended logo format")}</p>
                <ul className="mt-1.5 space-y-1 text-neutral-600">
                  <li className="flex items-start gap-1.5">
                    <MaterialIcon name="check" className="mt-0.5 text-[14px] text-primary" />
                    <span>{tx("Horizontal (wide) logo on a transparent PNG, SVG, or WebP background.")}</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <MaterialIcon name="check" className="mt-0.5 text-[14px] text-primary" />
                    <span>{tx("Dark or brand-colored mark works best on the light top navbar.")}</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </Card>

        <Card
          title={tx("Navigation menu links")}
          icon="link"
          hint={`Up to ${HEADER_LIMITS.items} links, displayed in this order across desktop and mobile. Use a site path like /products or a full https:// URL.`}
          badge={
            <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-neutral-700 tabular-nums">
              {draft.items.length} / {HEADER_LIMITS.items} {tx("links")}
            </span>
          }
        >
          {canAddMore && availablePresets.length > 0 ? (
            <div className="rounded-xl border border-neutral-200/70 bg-neutral-50/70 p-3">
              <p className="mb-2 text-xs font-semibold text-neutral-700">{tx("Quick-add storefront page")}</p>
              <div className="flex flex-wrap gap-1.5">
                {availablePresets.map((preset) => (
                  <button
                    key={preset.href}
                    type="button"
                    onClick={() =>
                      change({
                        items: [...draft.items, { label: preset.label, href: preset.href, enabled: true }],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 ring-1 ring-neutral-200 transition-colors hover:bg-primary/5 hover:text-primary hover:ring-primary/30"
                  >
                    <MaterialIcon name="add" className="text-[14px]" />
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <LinkList
            name="Menu"
            links={draft.items}
            max={HEADER_LIMITS.items}
            onChange={(items) => change({ items })}
          />
        </Card>

        <div className="sticky bottom-2 z-20 flex flex-col gap-3 rounded-2xl bg-white/95 p-3.5 shadow-lg shadow-neutral-950/5 ring-1 ring-neutral-200/90 backdrop-blur-md sm:bottom-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div className="min-w-0 flex-1 text-sm" aria-live="polite">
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
            ) : dirty && problem ? (
              <p className="flex items-center gap-1.5 font-medium text-amber-800">
                <MaterialIcon name="warning" className="shrink-0 text-[18px]" />
                <span>{problem}</span>
              </p>
            ) : dirty ? (
              <p className="flex items-center gap-2 text-neutral-700">
                <span className="size-2 shrink-0 rounded-full bg-amber-500" aria-hidden />
                <span>{tx("You have unsaved changes.")}</span>
              </p>
            ) : (
              <p className="flex items-center gap-2 text-neutral-500">
                <span className="size-2 shrink-0 rounded-full bg-emerald-500" aria-hidden />
                <span>{tx("All changes are saved.")}</span>
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:flex sm:shrink-0 sm:items-center">
            <button
              type="button"
              className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
              disabled={busy || picking || saved.isDefault}
              onClick={onReset}
            >
              {tx("Restore built-in header")}
            </button>
            <button
              type="submit"
              className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
              disabled={!dirty || busy || picking}
            >
              {busy ? tx("Saving…") : tx("Save header")}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
