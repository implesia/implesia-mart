"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";

import Footer from "@/app/(client)/_components/common/footer";
import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { adminCoverSrc } from "@/lib/blog-view";
import {
  FOOTER_LIMITS,
  blankLink,
  blankSection,
  blankTrustPoint,
  copyrightLine,
  footerDraftError,
  moveItem,
  previewFooter,
  type FooterAdmin,
  type FooterLink,
  type FooterSection,
  type FooterTrustPoint,
} from "@/lib/footer-view";
import { getAdminFooter, resetFooter, saveFooter } from "@/lib/mart-api/footer";
import { MartApiError } from "@/lib/mart-api/products";
import {
  FALLBACK_CONTACT_DETAILS,
  listPublicContactDetails,
  type ContactDetails,
} from "@/lib/mart-api/contact-details";
import { cn } from "@/lib/utils";

import {
  AdminLoading,
  AdminNotice,
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
  FieldLabel,
} from "../../../_components/admin-ui";
import { ImageField } from "../../../_components/image-field";
import { useConfirmDelete } from "../../../_components/confirm-delete";
import { DropshippingMenuQuickAdd } from "../../_components/dropshipping-menu-quick-add";
import { useI18n } from "@/lib/i18n/provider";

const SAME = (a: FooterAdmin, b: FooterAdmin) => JSON.stringify(a) === JSON.stringify(b);
const iconButton =
  "inline-flex size-9 items-center justify-center rounded-full text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-40";

function RowTools({
  label,
  index,
  count,
  enabled,
  onEnabled,
  onMove,
  onRemove,
}: {
  label: string;
  index: number;
  count: number;
  enabled: boolean;
  onEnabled: (next: boolean) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const { tx } = useI18n();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200/70 pt-2.5">
      <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-neutral-700 ring-1 ring-neutral-200/90 transition-colors hover:bg-neutral-50">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => onEnabled(e.target.checked)}
          className="size-4 accent-primary"
        />
        <span>{enabled ? tx("Visible") : tx("Hidden")}</span>
        <span className="sr-only"> {label}</span>
      </label>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className={iconButton}
          disabled={index === 0}
          onClick={() => onMove(index - 1)}
          aria-label={`Move ${label} up`}
          title={tx("Move up")}
        >
          <MaterialIcon name="arrow_upward" className="text-[18px]" />
        </button>
        <button
          type="button"
          className={iconButton}
          disabled={index === count - 1}
          onClick={() => onMove(index + 1)}
          aria-label={`Move ${label} down`}
          title={tx("Move down")}
        >
          <MaterialIcon name="arrow_downward" className="text-[18px]" />
        </button>
        <button
          type="button"
          className={cn(iconButton, "hover:bg-red-50 hover:text-red-700 hover:ring-red-200")}
          onClick={onRemove}
          aria-label={`Remove ${label}`}
          title={tx("Remove")}
        >
          <MaterialIcon name="delete" className="text-[18px]" />
        </button>
      </div>
    </div>
  );
}

export function LinkList({
  name,
  links,
  max,
  onChange,
}: {
  name: string;
  links: FooterLink[];
  max: number;
  onChange: (links: FooterLink[]) => void;
}) {
  const { tx } = useI18n();
  const id = useId();
  const patch = (index: number, change: Partial<FooterLink>) =>
    onChange(links.map((item, i) => (i === index ? { ...item, ...change } : item)));
  return (
    <div className="space-y-3">
      {links.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50/70 px-4 py-6 text-center text-sm text-neutral-500">
          {tx("No links yet. Add your first link below.")}
        </div>
      ) : null}
      {links.map((item, index) => {
        const label = `${name} link ${index + 1}`;
        return (
          <div
            key={index}
            className={cn(
              "grid gap-3 rounded-2xl p-3.5 ring-1 transition-all sm:p-4",
              item.enabled
                ? "bg-neutral-50/70 ring-neutral-200/80 hover:bg-white hover:shadow-xs hover:ring-neutral-300/80"
                : "bg-neutral-100/60 opacity-80 ring-neutral-200/60",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-[11px] font-bold text-white tabular-nums">
                  {index + 1}
                </span>
                <span className="truncate text-xs font-semibold text-neutral-700">
                  {item.label.trim() || `Untitled ${name.toLowerCase()} link`}
                </span>
              </div>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  item.enabled
                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                    : "bg-neutral-200/80 text-neutral-600",
                )}
              >
                <span
                  className={cn("size-1.5 rounded-full", item.enabled ? "bg-emerald-500" : "bg-neutral-400")}
                  aria-hidden
                />
                {item.enabled ? tx("Shown") : tx("Hidden")}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <FieldLabel htmlFor={`${id}-l-${index}`}>{tx("Label")}</FieldLabel>
                <input
                  id={`${id}-l-${index}`}
                  className={adminFieldClass}
                  value={item.label}
                  maxLength={FOOTER_LIMITS.linkLabel}
                  placeholder={tx("e.g. Products")}
                  onChange={(e) => patch(index, { label: e.target.value })}
                />
              </div>
              <div className="min-w-0">
                <FieldLabel htmlFor={`${id}-h-${index}`}>{tx("Link URL or path")}</FieldLabel>
                <input
                  id={`${id}-h-${index}`}
                  className={adminFieldClass}
                  value={item.href}
                  maxLength={FOOTER_LIMITS.linkHref}
                  placeholder={tx("/page, https://…, mailto:…, tel:…")}
                  onChange={(e) => patch(index, { href: e.target.value })}
                />
              </div>
            </div>
            <RowTools
              label={label}
              index={index}
              count={links.length}
              enabled={item.enabled}
              onEnabled={(enabled) => patch(index, { enabled })}
              onMove={(to) => onChange(moveItem(links, index, to))}
              onRemove={() => onChange(links.filter((_, i) => i !== index))}
            />
          </div>
        );
      })}
      <button
        type="button"
        className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
        disabled={links.length >= max}
        onClick={() => onChange([...links, blankLink()])}
      >
        <MaterialIcon name="add" className="text-[18px]" />
        {tx("Add link")}
      </button>
    </div>
  );
}

export function Card({
  title,
  hint,
  badge,
  icon,
  children,
}: {
  title: string;
  hint?: string;
  badge?: React.ReactNode;
  icon?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid min-w-0 gap-4 rounded-2xl bg-white p-4 shadow-2xs ring-1 ring-neutral-200/90 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {icon ? (
            <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <MaterialIcon name={icon} className="text-[20px]" />
            </span>
          ) : null}
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-neutral-950">{title}</h2>
            {hint ? <p className="mt-0.5 text-sm leading-relaxed text-neutral-500">{hint}</p> : null}
          </div>
        </div>
        {badge ? <div className="shrink-0">{badge}</div> : null}
      </div>
      {children}
    </section>
  );
}

const TRUST_ICON_PRESETS = [
  "verified",
  "local_shipping",
  "payments",
  "support_agent",
  "eco",
  "autorenew",
  "lock",
] as const;

const LEGAL_LINK_PRESETS = [
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Shipping & Returns", href: "/shipping-returns" },
  { label: "FAQs", href: "/faqs" },
  { label: "Contact Us", href: "/contact-us" },
] as const;

const FOOTER_SECTIONS_NAV = [
  { id: "footer-preview", label: "Preview", icon: "visibility" },
  { id: "footer-brand", label: "Brand", icon: "branding_watermark" },
  { id: "footer-contact", label: "Contact & Social", icon: "contact_phone" },
  { id: "footer-columns", label: "Link Columns", icon: "view_column" },
  { id: "footer-trust", label: "Trust Points", icon: "verified" },
  { id: "footer-legal", label: "Legal Links", icon: "gavel" },
] as const;

function ToggleCard({
  checked,
  onChange,
  icon,
  title,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  icon: string;
  title: string;
  description: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-2xl p-3.5 ring-1 transition-all",
        checked
          ? "bg-primary/[0.04] ring-primary/35 shadow-2xs"
          : "bg-neutral-50/70 ring-neutral-200/80 hover:bg-white hover:ring-neutral-300",
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 size-4 shrink-0 accent-primary"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <MaterialIcon
            name={icon}
            className={cn("text-[17px]", checked ? "text-primary" : "text-neutral-500")}
          />
          <span className="text-sm font-semibold text-neutral-900">{title}</span>
        </div>
        <p className="mt-0.5 text-xs leading-relaxed text-neutral-500">{description}</p>
      </div>
    </label>
  );
}

export function FooterEditor() {
  const { tx } = useI18n();
  const [saved, setSaved] = useState<FooterAdmin | null>(null);
  const [draft, setDraft] = useState<FooterAdmin | null>(null);
  const [contact, setContact] = useState<ContactDetails>(FALLBACK_CONTACT_DETAILS);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const confirmDelete = useConfirmDelete();
  const [picking, setPicking] = useState(false);
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const id = useId();

  useEffect(() => {
    let cancelled = false;
    getAdminFooter()
      .then((next) => {
        if (cancelled) return;
        setSaved(next);
        setDraft(next);
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(e instanceof MartApiError ? e.message : "Could not load the footer.");
      });
    listPublicContactDetails()
      .then((next) => {
        if (!cancelled && next) setContact(next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const header = (
    <AdminPageHeader
      title={tx("Footer")}
      description={tx("Manage the brand intro, link columns, trust highlights, and legal links shown at the bottom of every storefront page.")}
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

  function change(patch: Partial<FooterAdmin>) {
    setDraft((current) => (current ? { ...current, ...patch } : current));
    setError("");
    setNotice("");
  }
  function changeSection(index: number, patch: Partial<FooterSection>) {
    if (!draft) return;
    change({ sections: draft.sections.map((s, i) => (i === index ? { ...s, ...patch } : s)) });
  }
  function changeTrust(index: number, patch: Partial<FooterTrustPoint>) {
    if (!draft) return;
    change({ trustPoints: draft.trustPoints.map((p, i) => (i === index ? { ...p, ...patch } : p)) });
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !dirty || !draft) return;
    const problem = footerDraftError(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const next = await saveFooter(draft);
      if (draft.logoSrc.startsWith("blob:")) URL.revokeObjectURL(draft.logoSrc);
      setSaved(next);
      setDraft(next);
      setNotice("Saved. The footer is live on the storefront.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the footer.");
    } finally {
      setBusy(false);
    }
  }

  function onReset() {
    if (busy) return;
    setError("");
    void confirmDelete({
      title: "Restore the built-in footer?",
      description: "Your saved footer will be removed.",
      confirmLabel: "Restore",
      successMessage: "Restored the built-in footer.",
      errorMessage: "Could not restore the default footer.",
      onConfirm: async () => {
        setBusy(true);
        try {
          const next = await resetFooter();
          setSaved(next);
          setDraft(next);
        } finally {
          setBusy(false);
        }
      },
    });
  }

  const previewConfig = previewFooter({ ...draft, logoSrc: adminCoverSrc(draft.logoSrc) });
  const problem = footerDraftError(draft);
  const currentYear = new Date().getFullYear();
  const visibleColumns = draft.sections.filter((s) => s.enabled).length;
  const totalColumnLinks = draft.sections.reduce((acc, s) => acc + s.links.length, 0);
  const visibleTrust = draft.trustPoints.filter((p) => p.enabled).length;
  const existingLegalHrefs = new Set(draft.legalLinks.map((l) => l.href.trim().toLowerCase()));
  const availableLegalPresets = LEGAL_LINK_PRESETS.filter(
    (preset) => !existingLegalHrefs.has(preset.href.toLowerCase()),
  );

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      {header}

      <DropshippingMenuQuickAdd
        surface="footer"
        current={saved}
        onUpdated={(next, msg) => {
          setSaved(next);
          setDraft(next);
          setNotice(msg);
        }}
      />

      {/* Quick overview stats */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3 ring-1 ring-neutral-200/90 sm:px-4">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MaterialIcon name="branding_watermark" className="text-[20px]" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Footer logo")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950">
              {draft.logoSrc ? tx("Custom logo") : tx("Built-in")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3 ring-1 ring-neutral-200/90 sm:px-4">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <MaterialIcon name="view_column" className="text-[20px]" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Link columns")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950 tabular-nums">
              {visibleColumns} {tx("visible")}
              <span className="ml-1 hidden font-normal text-neutral-500 sm:inline">
                ({totalColumnLinks} {tx("links)")}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3 ring-1 ring-neutral-200/90 sm:px-4">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <MaterialIcon name="verified" className="text-[20px]" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Trust points")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950 tabular-nums">
              {visibleTrust} / {FOOTER_LIMITS.trustPoints} {tx("shown")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3 ring-1 ring-neutral-200/90 sm:px-4">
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
              {dirty ? tx("Unsaved draft") : saved.isDefault ? tx("Built-in default") : tx("Live on site")}
            </p>
          </div>
        </div>
      </div>

      {/* Horizontal quick-jump section pills */}
      <nav
        aria-label={tx("Footer sections")}
        className="flex items-center gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {FOOTER_SECTIONS_NAV.map((sec) => (
          <a
            key={sec.id}
            href={`#${sec.id}`}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-medium text-neutral-700 ring-1 ring-neutral-200/90 transition-colors hover:bg-primary/5 hover:text-primary hover:ring-primary/30 sm:h-9 sm:px-3.5"
          >
            <MaterialIcon name={sec.icon} className="text-[15px]" />
            {tx(sec.label)}
          </a>
        ))}
      </nav>

      {saved.isDefault ? (
        <AdminNotice tone="success">
          {tx("Showing the built-in footer. Make a change and save to start managing it here.")}
        </AdminNotice>
      ) : null}
      {saved.logoNeedsUpload ? (
        <AdminNotice tone="warning">
          {tx("The saved logo can no longer be shown on the site. Upload it again and save.")}
        </AdminNotice>
      ) : null}

      {/* Live interactive storefront preview */}
      <section
        id="footer-preview"
        aria-labelledby={`${id}-preview`}
        className="scroll-mt-20 overflow-hidden rounded-2xl bg-gradient-to-br from-[#0b2628] via-[#0d3133] to-[#081718] p-4 text-white shadow-sm ring-1 ring-white/10 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-emerald-300 ring-1 ring-white/15">
              <MaterialIcon name="visibility" className="text-[18px]" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id={`${id}-preview`} className="text-sm font-semibold tracking-tight text-white sm:text-base">
                  {tx("Live storefront preview")}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-200 uppercase ring-1 ring-emerald-300/25">
                  <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden />
                  {tx("Instant")}
                </span>
              </div>
              <p className="text-xs text-white/65">
                {tx("What visitors will see once you save (unsaved changes included).")}
              </p>
            </div>
          </div>

          <div
            className="inline-flex w-full rounded-full bg-white/10 p-1 ring-1 ring-white/15 sm:w-auto"
            role="group"
            aria-label={tx("Footer preview viewport")}
          >
            <button
              type="button"
              onClick={() => setPreviewMode("desktop")}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-initial",
                previewMode === "desktop"
                  ? "bg-white text-neutral-950 shadow-xs"
                  : "text-white/80 hover:text-white",
              )}
            >
              <MaterialIcon name="desktop_windows" className="text-[16px]" />
              {tx("Desktop")}
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("mobile")}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-initial",
                previewMode === "mobile"
                  ? "bg-white text-neutral-950 shadow-xs"
                  : "text-white/80 hover:text-white",
              )}
            >
              <MaterialIcon name="smartphone" className="text-[16px]" />
              {tx("Mobile")}
            </button>
          </div>
        </div>

        <div className="mt-4">
          <div
            inert
            className={cn(
              "overflow-hidden rounded-xl border border-white/15 bg-neutral-950 shadow-lg transition-all [&>footer]:mt-0",
              previewMode === "mobile" ? "mx-auto max-w-[360px]" : "w-full",
            )}
          >
            <Footer details={contact} config={previewConfig} />
          </div>
        </div>
      </section>

      <form onSubmit={onSubmit} className="grid min-w-0 gap-4 sm:gap-5" aria-busy={busy}>
        <div id="footer-brand" className="scroll-mt-20">
          <Card
            title={tx("Brand & identity")}
            icon="branding_watermark"
            hint={tx("Shown at the top left of the footer along with your store summary, service area, and copyright notice.")}
            badge={
              <span
                className={cn(
                  "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold",
                  draft.logoSrc ? "bg-primary/10 text-primary" : "bg-neutral-100 text-neutral-600",
                )}
              >
                {draft.logoSrc ? tx("Custom logo") : tx("Built-in logo")}
              </span>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel htmlFor={`${id}-brand`}>{tx("Brand name")}</FieldLabel>
                  <span className="text-xs text-neutral-400 tabular-nums">
                    {draft.brandName.length}/{FOOTER_LIMITS.brandName}
                  </span>
                </div>
                <input
                  id={`${id}-brand`}
                  className={adminFieldClass}
                  value={draft.brandName}
                  maxLength={FOOTER_LIMITS.brandName}
                  onChange={(e) => change({ brandName: e.target.value })}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel htmlFor={`${id}-copy`}>{tx("Copyright text")}</FieldLabel>
                  <span className="text-xs text-neutral-400 tabular-nums">
                    {draft.copyrightText.length}/{FOOTER_LIMITS.copyrightText}
                  </span>
                </div>
                <input
                  id={`${id}-copy`}
                  className={adminFieldClass}
                  value={draft.copyrightText}
                  maxLength={FOOTER_LIMITS.copyrightText}
                  onChange={(e) => change({ copyrightText: e.target.value })}
                  aria-describedby={`${id}-copy-hint`}
                />
                <p id={`${id}-copy-hint`} className="mt-1.5 text-xs text-neutral-500">
                  {tx("Use")} <code className="rounded bg-neutral-100 px-1 py-0.5 text-[11px]">{tx("{year}")}</code> {tx("for the current year — renders as")}{" "}
                  <span className="font-medium text-neutral-700">
                    {copyrightLine(draft.copyrightText, currentYear) || "—"}
                  </span>
                </p>
              </div>
              <div className="min-w-0 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel htmlFor={`${id}-desc`}>{tx("Description")}</FieldLabel>
                  <span className="text-xs text-neutral-400 tabular-nums">
                    {draft.description.length}/{FOOTER_LIMITS.description}
                  </span>
                </div>
                <textarea
                  id={`${id}-desc`}
                  rows={3}
                  className={`${adminFieldClass} h-auto py-2.5`}
                  value={draft.description}
                  maxLength={FOOTER_LIMITS.description}
                  onChange={(e) => change({ description: e.target.value })}
                />
              </div>
              <div className="min-w-0 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel htmlFor={`${id}-address`}>{tx("Address or service area (optional)")}</FieldLabel>
                  <span className="text-xs text-neutral-400 tabular-nums">
                    {draft.address.length}/{FOOTER_LIMITS.address}
                  </span>
                </div>
                <textarea
                  id={`${id}-address`}
                  rows={2}
                  className={`${adminFieldClass} h-auto py-2.5`}
                  value={draft.address}
                  maxLength={FOOTER_LIMITS.address}
                  onChange={(e) => change({ address: e.target.value })}
                />
              </div>
            </div>

            <div className="grid gap-4 border-t border-neutral-100 pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
              <div className="min-w-0">
                <ImageField
                  label={tx("Footer logo (optional, replaces the built-in logo)")}
                  variant="thumb"
                  value={adminCoverSrc(draft.logoSrc)}
                  onChange={(logoSrc) => change({ logoSrc })}
                  onBusy={setPicking}
                />
              </div>
              <div className="min-w-0 space-y-3">
                {draft.logoSrc ? (
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <FieldLabel htmlFor={`${id}-logo-alt`}>{tx("Logo description (alt text)")}</FieldLabel>
                      <span className="text-xs text-neutral-400 tabular-nums">
                        {draft.logoAlt.length}/{FOOTER_LIMITS.logoAlt}
                      </span>
                    </div>
                    <input
                      id={`${id}-logo-alt`}
                      className={adminFieldClass}
                      value={draft.logoAlt}
                      maxLength={FOOTER_LIMITS.logoAlt}
                      onChange={(e) => change({ logoAlt: e.target.value })}
                    />
                  </div>
                ) : null}
                <div className="rounded-xl border border-neutral-200/80 bg-neutral-50/80 p-3.5 text-xs leading-relaxed text-neutral-600">
                  <p className="font-semibold text-neutral-800">{tx("Dark-surface logo tip")}</p>
                  <p className="mt-1">
                    {tx("Because the storefront footer uses a dark background, a white or light-colored transparent PNG/SVG logo will stay crisp and legible.")}
                  </p>
                </div>
              </div>
            </div>
          </Card>
        </div>

        <div id="footer-contact" className="scroll-mt-20">
          <Card
            title={tx("Contact & social visibility")}
            icon="contact_phone"
            hint={tx("Phone, email, WhatsApp and social links stay synced from the Contact page so you only update them once.")}
            badge={
              <Link
                href="/admin/site/contact"
                className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-700 transition-colors hover:bg-primary/10 hover:text-primary"
              >
                {tx("Edit contact info")}
                <MaterialIcon name="arrow_forward" className="text-[14px]" />
              </Link>
            }
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <ToggleCard
                checked={draft.showContact}
                onChange={(showContact) => change({ showContact })}
                icon="call"
                title={tx("Phone & email")}
                description={tx("Show hotline number and support email in the brand column.")}
              />
              <ToggleCard
                checked={draft.showSocial}
                onChange={(showSocial) => change({ showSocial })}
                icon="share"
                title={tx("Social icons")}
                description={tx("Display active WhatsApp, Facebook, and LinkedIn icon buttons.")}
              />
              <ToggleCard
                checked={draft.showWhatsappCta}
                onChange={(showWhatsappCta) => change({ showWhatsappCta })}
                icon="chat"
                title={tx("WhatsApp CTA")}
                description={tx("Show the prominent WhatsApp chat button beside trust points.")}
              />
            </div>
          </Card>
        </div>

        <div id="footer-columns" className="scroll-mt-20">
          <Card
            title={tx("Link columns")}
            icon="view_column"
            hint={tx("Organize storefront links into columns. Reorder columns or links anytime—hidden items stay saved.")}
            badge={
              <span className="inline-flex items-center rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-neutral-700 tabular-nums">
                {draft.sections.length} / {FOOTER_LIMITS.sections} {tx("columns")}
              </span>
            }
          >
            {draft.sections.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50/70 px-4 py-6 text-center text-sm text-neutral-500">
                {tx("No link columns yet. Add your first column below.")}
              </div>
            ) : null}
            <div className="space-y-4">
              {draft.sections.map((section, index) => {
                const label = `column ${index + 1}`;
                return (
                  <fieldset
                    key={index}
                    className={cn(
                      "grid min-w-0 gap-3.5 rounded-2xl border p-3.5 transition-colors sm:p-5",
                      section.enabled
                        ? "border-neutral-200/90 bg-white"
                        : "border-neutral-200/70 bg-neutral-50/80 opacity-85",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-2.5">
                      <legend className="flex items-center gap-2 text-sm font-semibold text-neutral-950">
                        <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary tabular-nums">
                          {index + 1}
                        </span>
                        <span>{section.title.trim() || `Column ${index + 1}`}</span>
                      </legend>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-600 tabular-nums">
                          {section.links.length}/{FOOTER_LIMITS.linksPerSection} {tx("links")}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                            section.enabled
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                              : "bg-neutral-200/80 text-neutral-600",
                          )}
                        >
                          {section.enabled ? tx("Shown") : tx("Hidden")}
                        </span>
                      </div>
                    </div>

                    <div className="min-w-0">
                      <FieldLabel htmlFor={`${id}-s-${index}`}>{tx("Column title")}</FieldLabel>
                      <input
                        id={`${id}-s-${index}`}
                        className={adminFieldClass}
                        value={section.title}
                        maxLength={FOOTER_LIMITS.sectionTitle}
                        placeholder={tx("e.g. Shop, Company, Help")}
                        onChange={(e) => changeSection(index, { title: e.target.value })}
                      />
                    </div>
                    <LinkList
                      name={`Column ${index + 1}`}
                      links={section.links}
                      max={FOOTER_LIMITS.linksPerSection}
                      onChange={(links) => changeSection(index, { links })}
                    />
                    <RowTools
                      label={label}
                      index={index}
                      count={draft.sections.length}
                      enabled={section.enabled}
                      onEnabled={(enabled) => changeSection(index, { enabled })}
                      onMove={(to) => change({ sections: moveItem(draft.sections, index, to) })}
                      onRemove={() => change({ sections: draft.sections.filter((_, i) => i !== index) })}
                    />
                  </fieldset>
                );
              })}
            </div>
            <div>
              <button
                type="button"
                className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
                disabled={draft.sections.length >= FOOTER_LIMITS.sections}
                onClick={() => change({ sections: [...draft.sections, blankSection()] })}
              >
                <MaterialIcon name="add" className="text-[18px]" />
                {tx("Add column")}
              </button>
            </div>
          </Card>
        </div>

        <div id="footer-trust" className="scroll-mt-20">
          <Card
            title={tx("Trust points")}
            icon="verified"
            hint={tx("Short highlights shown above the bottom bar (for example, fast delivery or verified sourcing).")}
            badge={
              <span className="inline-flex items-center rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-neutral-700 tabular-nums">
                {draft.trustPoints.length} / {FOOTER_LIMITS.trustPoints} {tx("items")}
              </span>
            }
          >
            {draft.trustPoints.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50/70 px-4 py-6 text-center text-sm text-neutral-500">
                {tx("No trust points yet. Add one below to highlight customer guarantees.")}
              </div>
            ) : null}
            <div className="space-y-3">
              {draft.trustPoints.map((point, index) => (
                <div
                  key={index}
                  className={cn(
                    "grid gap-3 rounded-2xl p-3.5 ring-1 transition-all sm:p-4",
                    point.enabled
                      ? "bg-neutral-50/70 ring-neutral-200/80 hover:bg-white hover:shadow-xs"
                      : "bg-neutral-100/60 opacity-80 ring-neutral-200/60",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-neutral-900 text-white">
                        <MaterialIcon name={point.icon.trim() || "verified"} className="text-[18px]" />
                      </span>
                      <span className="truncate text-xs font-semibold text-neutral-800">
                        {point.label.trim() || `Trust point ${index + 1}`}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                        point.enabled
                          ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                          : "bg-neutral-200/80 text-neutral-600",
                      )}
                    >
                      {point.enabled ? tx("Shown") : tx("Hidden")}
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-[13rem_1fr]">
                    <div className="min-w-0">
                      <FieldLabel htmlFor={`${id}-ti-${index}`}>{tx("Icon name")}</FieldLabel>
                      <input
                        id={`${id}-ti-${index}`}
                        className={adminFieldClass}
                        value={point.icon}
                        maxLength={FOOTER_LIMITS.trustIcon}
                        placeholder={tx("e.g. verified")}
                        onChange={(e) => changeTrust(index, { icon: e.target.value })}
                      />
                    </div>
                    <div className="min-w-0">
                      <FieldLabel htmlFor={`${id}-tl-${index}`}>{tx("Highlight text")}</FieldLabel>
                      <input
                        id={`${id}-tl-${index}`}
                        className={adminFieldClass}
                        value={point.label}
                        maxLength={FOOTER_LIMITS.trustLabel}
                        placeholder={tx("e.g. Nationwide Cash on Delivery")}
                        onChange={(e) => changeTrust(index, { label: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Quick-pick icon presets */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-neutral-500">{tx("Quick icons:")}</span>
                    {TRUST_ICON_PRESETS.map((iconName) => {
                      const active = point.icon.trim() === iconName;
                      return (
                        <button
                          key={iconName}
                          type="button"
                          onClick={() => changeTrust(index, { icon: iconName })}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 transition-colors",
                            active
                              ? "bg-primary/10 text-primary ring-primary/30"
                              : "bg-white text-neutral-600 ring-neutral-200 hover:bg-neutral-50",
                          )}
                          title={`Use ${iconName}`}
                        >
                          <MaterialIcon name={iconName} className="text-[14px]" />
                          <span className="hidden sm:inline">{iconName}</span>
                        </button>
                      );
                    })}
                  </div>

                  <RowTools
                    label={`trust point ${index + 1}`}
                    index={index}
                    count={draft.trustPoints.length}
                    enabled={point.enabled}
                    onEnabled={(enabled) => changeTrust(index, { enabled })}
                    onMove={(to) => change({ trustPoints: moveItem(draft.trustPoints, index, to) })}
                    onRemove={() => change({ trustPoints: draft.trustPoints.filter((_, i) => i !== index) })}
                  />
                </div>
              ))}
            </div>
            <div>
              <button
                type="button"
                className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
                disabled={draft.trustPoints.length >= FOOTER_LIMITS.trustPoints}
                onClick={() => change({ trustPoints: [...draft.trustPoints, blankTrustPoint()] })}
              >
                <MaterialIcon name="add" className="text-[18px]" />
                {tx("Add trust point")}
              </button>
            </div>
          </Card>
        </div>

        <div id="footer-legal" className="scroll-mt-20">
          <Card
            title={tx("Legal & policy links")}
            icon="gavel"
            hint={tx("Displayed beside the copyright line at the very bottom of the footer.")}
            badge={
              <span className="inline-flex items-center rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-neutral-700 tabular-nums">
                {draft.legalLinks.length} / {FOOTER_LIMITS.legalLinks} {tx("links")}
              </span>
            }
          >
            {draft.legalLinks.length < FOOTER_LIMITS.legalLinks && availableLegalPresets.length > 0 ? (
              <div className="rounded-xl border border-neutral-200/70 bg-neutral-50/70 p-3">
                <p className="mb-2 text-xs font-semibold text-neutral-700">{tx("Quick-add policy page")}</p>
                <div className="flex flex-wrap gap-1.5">
                  {availableLegalPresets.map((preset) => (
                    <button
                      key={preset.href}
                      type="button"
                      onClick={() =>
                        change({
                          legalLinks: [
                            ...draft.legalLinks,
                            { label: preset.label, href: preset.href, enabled: true },
                          ],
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
              name="Legal"
              links={draft.legalLinks}
              max={FOOTER_LIMITS.legalLinks}
              onChange={(legalLinks) => change({ legalLinks })}
            />
          </Card>
        </div>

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
              disabled={busy || saved.isDefault}
              onClick={onReset}
            >
              {tx("Restore built-in footer")}
            </button>
            <button
              type="submit"
              className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
              disabled={!dirty || busy || picking}
            >
              {busy ? tx("Saving…") : tx("Save footer")}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
