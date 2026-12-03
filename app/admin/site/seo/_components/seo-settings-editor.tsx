"use client";

import { useEffect, useId, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { MartApiError } from "@/lib/mart-api/products";
import { getAdminSiteSettings, saveAdminSiteSettings } from "@/lib/mart-api/site-settings";
import { DEFAULT_DESCRIPTION, DEFAULT_TITLE, SITE_URL } from "@/lib/seo";
import {
  applyTitleTemplate,
  collapseSeoText,
  draftFromSettings,
  isTitleTemplate,
  previewStorefrontSeo,
  SEO_DESCRIPTION_GUIDE,
  SEO_DESCRIPTION_MAX,
  SEO_TEMPLATE_MAX,
  SEO_TITLE_GUIDE,
  SEO_TITLE_MAX,
  siteSettingsUpdate,
  type SeoDraft,
} from "@/lib/site-seo";
import { cn } from "@/lib/utils";

import {
  AdminLoading,
  AdminNotice,
  AdminPageHeader,
  FieldLabel,
  adminButtonClass,
  adminFieldClass,
} from "../../../_components/admin-ui";
import { Card } from "../../footer/_components/footer-editor";
import { useI18n } from "@/lib/i18n/provider";

const EMPTY: SeoDraft = { title: "", description: "", template: "" };

const TEMPLATE_PRESETS = [
  "%s | Implesia Mart",
  "%s — Implesia Mart",
  "%s · Implesia Mart",
] as const;

function same(a: SeoDraft, b: SeoDraft) {
  return a.title === b.title && a.description === b.description && a.template === b.template;
}

function LengthBar({
  length,
  guide,
  max,
}: {
  length: number;
  guide: number;
  max: number;
}) {
  const { tx } = useI18n();
  const overGuide = length > guide;
  const pct = Math.min(100, Math.round((length / guide) * 100));
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span
          className={cn(
            "font-medium tabular-nums",
            length === 0
              ? "text-neutral-500"
              : overGuide
                ? "text-amber-700"
                : "text-emerald-700",
          )}
        >
          {length === 0
            ? tx("Using built-in default")
            : overGuide
              ? `Over ${guide} chars (may truncate in Google)`
              : tx("Optimal length for search")}
        </span>
        <span
          className={cn(
            "tabular-nums",
            overGuide ? "font-semibold text-amber-700" : "text-neutral-500",
          )}
        >
          {length} / {guide}
          <span className="font-normal text-neutral-400"> {tx("(max")} {max})</span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200/80">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-200",
            length === 0
              ? "bg-neutral-300"
              : overGuide
                ? "bg-amber-500"
                : "bg-emerald-500",
          )}
          style={{ width: `${length === 0 ? 0 : Math.max(4, pct)}%` }}
        />
      </div>
    </div>
  );
}

export function SeoSettingsEditor() {
  const { tx } = useI18n();
  const id = useId();
  const [saved, setSaved] = useState<SeoDraft | null>(null);
  const [draft, setDraft] = useState<SeoDraft | null>(null);
  const [mocked, setMocked] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");

  useEffect(() => {
    let cancelled = false;
    getAdminSiteSettings()
      .then((next) => {
        if (cancelled) return;
        const form = draftFromSettings(next.settings);
        setSaved(form);
        setDraft(form);
        setMocked(next.mocked);
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setLoadError(cause instanceof MartApiError ? cause.message : "Could not load SEO settings.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const header = (
    <AdminPageHeader
      title="SEO"
      description={tx("Control how your homepage appears in Google search results and how inner pages format their browser & search titles.")}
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

  const preview = previewStorefrontSeo(draft);
  const titleLength = collapseSeoText(draft.title).length;
  const descriptionLength = collapseSeoText(draft.description).length;
  const templateLength = collapseSeoText(draft.template).length;
  const templateText = collapseSeoText(draft.template);
  const templateError =
    templateText && !isTitleTemplate(templateText)
      ? "The title template must contain %s exactly once."
      : "";
  const update = siteSettingsUpdate(draft);
  const dirty = !same(saved, draft);
  const blank = same(draft, EMPTY);
  const host = SITE_URL.replace(/^https?:\/\//, "");

  function change(patch: Partial<SeoDraft>) {
    setDraft((current) => (current ? { ...current, ...patch } : current));
    setError("");
    setNotice("");
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !dirty || !draft || !update.ok) return;
    setBusy(true);
    setError("");
    try {
      const next = await saveAdminSiteSettings(draft);
      const form = draftFromSettings(next.settings);
      setSaved(form);
      setDraft(form);
      setMocked(next.mocked);
      setNotice(
        next.mocked
          ? "Saved in this browser only. The storefront still uses the built-in text until the SEO settings API is available."
          : "Saved. The home page picks this up within about a minute.",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save SEO settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      {header}

      {/* Quick SEO health strip */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-neutral-200/90">
          <span
            className={cn(
              "inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
              titleLength > SEO_TITLE_GUIDE
                ? "bg-amber-50 text-amber-700"
                : "bg-primary/10 text-primary",
            )}
          >
            <MaterialIcon name="title" className="text-[20px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Homepage title")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950 tabular-nums">
              {titleLength === 0
                ? tx("Built-in default")
                : titleLength > SEO_TITLE_GUIDE
                  ? `${titleLength} chars (Long)`
                  : `${titleLength} chars (Optimal)`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-neutral-200/90">
          <span
            className={cn(
              "inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
              descriptionLength > SEO_DESCRIPTION_GUIDE
                ? "bg-amber-50 text-amber-700"
                : "bg-emerald-50 text-emerald-700",
            )}
          >
            <MaterialIcon name="notes" className="text-[20px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Meta description")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950 tabular-nums">
              {descriptionLength === 0
                ? tx("Built-in default")
                : descriptionLength > SEO_DESCRIPTION_GUIDE
                  ? `${descriptionLength} chars (Long)`
                  : `${descriptionLength} chars (Optimal)`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-neutral-200/90">
          <span
            className={cn(
              "inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
              templateError ? "bg-red-50 text-red-700" : "bg-sky-50 text-sky-700",
            )}
          >
            <MaterialIcon name="pattern" className="text-[20px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Title template")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950">
              {templateError ? tx("Invalid format") : templateText ? tx("Custom template") : tx("Built-in default")}
            </p>
          </div>
        </div>
      </div>

      {mocked ? (
        <AdminNotice tone="warning">
          {tx("The SEO settings API is not available, so this form is kept in this browser only. The storefront keeps its built-in title and description.")}
        </AdminNotice>
      ) : null}

      {/* Live Google SERP Preview */}
      <section
        aria-label={tx("Google search preview")}
        className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0b2628] via-[#0d3133] to-[#081718] p-4 text-white shadow-sm ring-1 ring-white/10 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-emerald-300 ring-1 ring-white/15">
              <MaterialIcon name="travel_explore" className="text-[18px]" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold tracking-tight text-white sm:text-base">
                  {tx("Google search preview")}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-200 uppercase ring-1 ring-emerald-300/25">
                  <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden />
                  {tx("Live SERP")}
                </span>
              </div>
              <p className="text-xs text-white/65">
                {tx("Approximate snippet shown when shoppers search for Implesia Mart.")}
              </p>
            </div>
          </div>

          <div
            className="inline-flex w-full rounded-full bg-white/10 p-1 ring-1 ring-white/15 sm:w-auto"
            role="group"
            aria-label={tx("Search preview device")}
          >
            <button
              type="button"
              onClick={() => setPreviewDevice("desktop")}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-initial",
                previewDevice === "desktop"
                  ? "bg-white text-neutral-950 shadow-xs"
                  : "text-white/80 hover:text-white",
              )}
            >
              <MaterialIcon name="desktop_windows" className="text-[16px]" />
              {tx("Desktop")}
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice("mobile")}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-initial",
                previewDevice === "mobile"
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
            className={cn(
              "rounded-xl bg-white p-4 text-neutral-900 shadow-lg transition-all",
              previewDevice === "mobile" ? "mx-auto max-w-[360px]" : "w-full",
            )}
          >
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                {tx("IM")}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-neutral-900">{tx("Implesia Mart")}</p>
                <p className="truncate text-[11px] text-neutral-500">https://{host}</p>
              </div>
            </div>
            <p className="mt-2 line-clamp-1 text-base font-medium leading-snug text-[#1a0dab] sm:text-lg">
              {preview.title}
            </p>
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-neutral-600 sm:text-sm">
              {preview.description}
            </p>
          </div>
        </div>

        {/* Subpage template preview strip */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
          <span className="text-[11px] font-medium text-white/60">{tx("Inner page tabs:")}</span>
          {["Products", "About Us", "Contact"].map((sample) => (
            <span
              key={sample}
              className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/90"
            >
              <MaterialIcon name="tab" className="shrink-0 text-[13px] text-emerald-300" />
              <span className="truncate">{applyTitleTemplate(sample, preview.titleTemplate)}</span>
            </span>
          ))}
        </div>
      </section>

      <form onSubmit={onSubmit} className="grid min-w-0 gap-4 sm:gap-5" aria-busy={busy} noValidate>
        <Card
          title={tx("Homepage metadata")}
          icon="search"
          hint={tx("Leave any field blank to fall back to the built-in Implesia Mart copy.")}
        >
          <div className="space-y-5">
            <div className="space-y-2 rounded-2xl bg-neutral-50/70 p-3.5 ring-1 ring-neutral-200/80 sm:p-4">
              <FieldLabel htmlFor={`${id}-title`}>{tx("SEO title")}</FieldLabel>
              <input
                id={`${id}-title`}
                name="seo_title"
                value={draft.title}
                maxLength={SEO_TITLE_MAX}
                onChange={(event) => change({ title: event.target.value })}
                placeholder={DEFAULT_TITLE}
                aria-describedby={`${id}-title-hint`}
                className={adminFieldClass}
              />
              <LengthBar length={titleLength} guide={SEO_TITLE_GUIDE} max={SEO_TITLE_MAX} />
              <p id={`${id}-title-hint`} className="text-xs text-neutral-500">
                {tx("Shown as the homepage browser tab and primary Google search headline.")}
              </p>
            </div>

            <div className="space-y-2 rounded-2xl bg-neutral-50/70 p-3.5 ring-1 ring-neutral-200/80 sm:p-4">
              <FieldLabel htmlFor={`${id}-description`}>{tx("Meta description")}</FieldLabel>
              <textarea
                id={`${id}-description`}
                name="seo_description"
                value={draft.description}
                maxLength={SEO_DESCRIPTION_MAX}
                rows={3}
                onChange={(event) => change({ description: event.target.value })}
                placeholder={DEFAULT_DESCRIPTION}
                aria-describedby={`${id}-description-hint`}
                className={cn(adminFieldClass, "h-auto py-2.5")}
              />
              <LengthBar
                length={descriptionLength}
                guide={SEO_DESCRIPTION_GUIDE}
                max={SEO_DESCRIPTION_MAX}
              />
              <p id={`${id}-description-hint`} className="text-xs text-neutral-500">
                {tx("Short summary shown below the title in search results and link previews.")}
              </p>
            </div>
          </div>
        </Card>

        <Card
          title={tx("Inner page title template")}
          icon="pattern"
          hint={tx("Applied to all non-home pages (products, blogs, about, contact, policies). Include %s once where the page title should appear.")}
          badge={
            <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-neutral-700 tabular-nums">
              {templateLength} / {SEO_TEMPLATE_MAX}
            </span>
          }
        >
          <div className="space-y-3">
            <div>
              <FieldLabel htmlFor={`${id}-template`}>{tx("Title template")}</FieldLabel>
              <input
                id={`${id}-template`}
                name="seo_title_template"
                value={draft.template}
                maxLength={SEO_TEMPLATE_MAX}
                spellCheck={false}
                onChange={(event) => change({ template: event.target.value })}
                placeholder={tx("%s | Implesia Mart")}
                aria-invalid={templateError ? true : undefined}
                aria-describedby={templateError ? `${id}-template-error` : `${id}-template-hint`}
                className={cn(
                  adminFieldClass,
                  "font-mono text-sm",
                  templateError &&
                    "border-red-400 focus-visible:border-red-500 focus-visible:ring-red-200",
                )}
              />
              {templateError ? (
                <p id={`${id}-template-error`} className="mt-1.5 flex items-center gap-1 text-sm font-medium text-red-700">
                  <MaterialIcon name="error" className="text-[16px]" />
                  {templateError}
                </p>
              ) : (
                <p id={`${id}-template-hint`} className="mt-1.5 text-xs text-neutral-500">
                  {tx("Example for “About”:")}{" "}
                  <span className="font-medium text-neutral-800">
                    {applyTitleTemplate("About", preview.titleTemplate)}
                  </span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-neutral-500">{tx("Quick presets:")}</span>
              {TEMPLATE_PRESETS.map((preset) => {
                const active = draft.template.trim() === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => change({ template: preset })}
                    className={cn(
                      "rounded-full px-2.5 py-1 font-mono text-xs transition-colors ring-1",
                      active
                        ? "bg-primary/10 font-semibold text-primary ring-primary/30"
                        : "bg-white text-neutral-700 ring-neutral-200 hover:bg-neutral-50",
                    )}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>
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
            ) : !update.ok ? (
              <p className="flex items-center gap-1.5 font-medium text-amber-800">
                <MaterialIcon name="warning" className="shrink-0 text-[18px]" />
                <span>{update.message}</span>
              </p>
            ) : dirty ? (
              <p className="flex items-center gap-2 text-neutral-700">
                <span className="size-2 shrink-0 rounded-full bg-amber-500" aria-hidden />
                <span>{tx("You have unsaved changes.")}</span>
              </p>
            ) : (
              <p className="flex items-center gap-2 text-neutral-500">
                <span className="size-2 shrink-0 rounded-full bg-emerald-500" aria-hidden />
                <span>{tx("All SEO settings are saved.")}</span>
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:flex sm:shrink-0 sm:items-center">
            <button
              type="button"
              className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
              disabled={blank || busy}
              onClick={() => change(EMPTY)}
            >
              {tx("Clear")}
            </button>
            <button
              type="submit"
              className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
              disabled={!dirty || busy || !update.ok}
            >
              {busy ? tx("Saving…") : tx("Save SEO")}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
