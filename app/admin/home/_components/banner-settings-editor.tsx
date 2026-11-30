"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  getBannerSettings,
  HERO_BANNER_TEMPLATES,
  updateBannerSettings,
  type BannerSettingsInput,
  type HeroBannerTemplate,
} from "@/lib/mart-api/hero";
import { cn } from "@/lib/utils";

import { adminButtonClass, adminFieldClass, AdminLoading, FieldError, FieldLabel } from "../../_components/admin-ui";
import { useAdminNotify } from "../../_components/confirm-delete";
import { sameFormSnapshot } from "../../_components/form-close-guard";
import { UnsavedChangesDialog } from "../../_components/unsaved-changes-dialog";
import { useI18n } from "@/lib/i18n/provider";

type TextKey = "brandName" | "trustLine" | "ariaLabel" | "previousLabel" | "nextLabel" | "slideLabel";
type NumberKey = "autoplayDelayMs" | "transitionSpeedMs";
type FlagKey = "pauseOnHover" | "loop" | "keyboardEnabled" | "disableOnInteraction" | "crossFade";

const PRIMARY_TEXT_FIELDS: { key: TextKey; label: string; help: string; max: number }[] = [
  { key: "brandName", label: "Brand name", help: "Shown below the banner next to the trust line.", max: 80 },
  { key: "trustLine", label: "Trust line", help: "Short promise under the banner (outside the image).", max: 200 },
];

const A11Y_TEXT_FIELDS: { key: TextKey; label: string; max: number }[] = [
  { key: "previousLabel", label: "Previous button label", max: 80 },
  { key: "nextLabel", label: "Next button label", max: 80 },
  { key: "slideLabel", label: "Dot prefix label", max: 40 },
  { key: "ariaLabel", label: "Section name", max: 120 },
];

const ALL_TEXT_FIELDS: { key: TextKey; max: number }[] = [
  ...PRIMARY_TEXT_FIELDS,
  ...A11Y_TEXT_FIELDS,
];

const NUMBER_FIELDS: { key: NumberKey; label: string; help: string; min: number; max: number }[] = [
  { key: "autoplayDelayMs", label: "Autoplay delay (ms)", help: "1000–60000 (6500 = 6.5 s)", min: 1000, max: 60000 },
  { key: "transitionSpeedMs", label: "Transition speed (ms)", help: "100–5000", min: 100, max: 5000 },
];

const FLAG_FIELDS: { key: FlagKey; label: string }[] = [
  { key: "crossFade", label: "Fade between slides" },
  { key: "loop", label: "Loop continuously" },
  { key: "pauseOnHover", label: "Pause on hover" },
  { key: "keyboardEnabled", label: "Arrow key navigation" },
  { key: "disableOnInteraction", label: "Stop autoplay after click" },
];

export function validateBannerSettings(draft: BannerSettingsInput): Partial<Record<TextKey | NumberKey, string>> {
  const errors: Partial<Record<TextKey | NumberKey, string>> = {};
  for (const field of ALL_TEXT_FIELDS) {
    const value = draft[field.key].trim();
    if (!value) errors[field.key] = "Required.";
    else if (value.length > field.max) errors[field.key] = `Keep it under ${field.max} characters.`;
  }
  for (const field of NUMBER_FIELDS) {
    const value = draft[field.key];
    if (!Number.isInteger(value) || value < field.min || value > field.max) {
      errors[field.key] = `Use a whole number from ${field.min} to ${field.max}.`;
    }
  }
  return errors;
}

export function BannerSettingsEditor({
  onTemplateChange,
}: {
  onTemplateChange?: (template: HeroBannerTemplate) => void;
}) {
  const [saved, setSaved] = useState<BannerSettingsInput | null>(null);
  const [loadError, setLoadError] = useState("");
  const onTemplateChangeRef = useRef(onTemplateChange);

  useEffect(() => {
    onTemplateChangeRef.current = onTemplateChange;
  }, [onTemplateChange]);

  useEffect(() => {
    let live = true;
    getBannerSettings()
      .then((value) => {
        if (!live) return;
        setSaved(value);
        onTemplateChangeRef.current?.(value.template);
      })
      .catch((error: unknown) => {
        if (!live) return;
        setLoadError(error instanceof Error ? error.message : "Could not load banner settings.");
      });
    return () => {
      live = false;
    };
  }, []);

  if (loadError) {
    return (
      <p className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
        {loadError}
      </p>
    );
  }
  if (!saved) return <div className="mb-4"><AdminLoading /></div>;
  return (
    <BannerSettingsForm
      saved={saved}
      onSaved={(next) => {
        setSaved(next);
        onTemplateChangeRef.current?.(next.template);
      }}
    />
  );
}

function BannerSettingsForm({
  saved,
  onSaved,
}: {
  saved: BannerSettingsInput;
  onSaved: (next: BannerSettingsInput) => void;
}) {
  const { tx } = useI18n();
  const [draft, setDraft] = useState(saved);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorBanner, setErrorBanner] = useState("");
  const [touched, setTouched] = useState(false);
  const [leaveHref, setLeaveHref] = useState<string | null>(null);
  const bypassLeave = useRef(false);
  const router = useRouter();
  const notify = useAdminNotify();
  const baseId = useId();

  const dirty = !sameFormSnapshot(saved, draft);
  const errors = validateBannerSettings(draft);
  const invalid = Object.keys(errors).length > 0;
  const hasA11yError = touched && A11Y_TEXT_FIELDS.some((f) => Boolean(errors[f.key]));

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    const onClick = (event: MouseEvent) => {
      if (bypassLeave.current) return;
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor = (event.target as Element | null)?.closest("a[href]");
      if (!anchor || anchor.getAttribute("target") === "_blank") return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#")) return;
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault();
      event.stopPropagation();
      setLeaveHref(`${url.pathname}${url.search}${url.hash}`);
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  function confirmLeave() {
    const href = leaveHref;
    bypassLeave.current = true;
    setLeaveHref(null);
    if (href) router.push(href);
  }

  function set<K extends keyof BannerSettingsInput>(key: K, value: BannerSettingsInput[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrorBanner("");
  }

  async function save(nextDraft: BannerSettingsInput = draft, toastText = "Banner settings saved") {
    setTouched(true);
    const nextErrors = validateBannerSettings(nextDraft);
    if (Object.keys(nextErrors).length > 0) {
      setSettingsOpen(true);
      if (A11Y_TEXT_FIELDS.some((f) => Boolean(nextErrors[f.key]))) setA11yOpen(true);
      return;
    }
    if (sameFormSnapshot(saved, nextDraft)) return;
    setSaving(true);
    setErrorBanner("");
    try {
      const updated = await updateBannerSettings(nextDraft);
      onSaved(updated);
      setDraft(updated);
      notify(toastText, "ok");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save banner settings.";
      setErrorBanner(message);
      notify(message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function pickTemplate(template: HeroBannerTemplate) {
    if (saving || draft.template === template) return;
    const next = { ...draft, template };
    setDraft(next);
    // If no other settings are dirty, apply the template right away in 1 click.
    const onlyTemplateChanged = sameFormSnapshot({ ...saved, template }, next);
    if (onlyTemplateChanged) {
      const label = HERO_BANNER_TEMPLATES.find((t) => t.id === template)?.name ?? "Hero template";
      await save(next, `Switched to ${label}`);
    }
  }

  return (
    <section
      aria-labelledby={`${baseId}-title`}
      className="mb-4 overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-neutral-200/90"
    >
      {/* Compact Top Header + Template Switcher */}
      <div className="flex flex-col gap-3 border-b border-neutral-100 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="min-w-0">
          <h2 id={`${baseId}-title`} className="text-sm font-semibold text-neutral-950">
            {tx("Hero template")}
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            {tx("Click a layout to switch immediately. Slide text and images stay preserved.")}
          </p>
        </div>

        <button
          type="button"
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen((open) => !open)}
          className={cn(
            adminButtonClass.secondary,
            "h-9 w-full shrink-0 justify-between px-3 text-xs sm:h-8 sm:w-auto sm:justify-center",
            settingsOpen && "bg-neutral-100 text-neutral-950",
          )}
        >
          <span className="inline-flex items-center gap-1.5">
            <MaterialIcon name="tune" className="text-[16px]" />
            {tx("Carousel settings")}
          </span>
          <MaterialIcon
            name={settingsOpen ? "expand_less" : "expand_more"}
            className="text-[17px] text-neutral-500"
          />
        </button>
      </div>

      {/* Compact 2-Card Template Picker */}
      <div className="px-4 py-3.5 sm:px-5">
        <div
          role="radiogroup"
          aria-label={tx("Hero banner template")}
          className="grid grid-cols-1 gap-2.5 md:grid-cols-2"
        >
          {HERO_BANNER_TEMPLATES.map((option) => {
            const selected = draft.template === option.id;
            const isLive = saved.template === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={saving}
                onClick={() => void pickTemplate(option.id)}
                className={cn(
                  "group flex items-center gap-3 rounded-xl border p-3 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60",
                  selected
                    ? "border-primary bg-primary/[0.04] ring-1 ring-primary/25"
                    : "border-neutral-200 bg-white hover:border-neutral-300 hover:bg-neutral-50/70",
                )}
              >
                <TemplateIcon template={option.id} selected={selected} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold text-neutral-950">{option.name}</span>
                    {isLive ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                        {tx("Active")}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-xs leading-snug text-neutral-500">
                    {option.id === "image_only"
                      ? tx("Pure image only, zero text · 1600×640 px")
                      : tx("Text, price & button on left + product photo")}
                  </p>
                </div>
                <span
                  aria-hidden
                  className={cn(
                    "grid size-5 shrink-0 place-items-center rounded-full border transition-colors",
                    selected
                      ? "border-primary bg-primary text-white"
                      : "border-neutral-300 bg-white text-transparent group-hover:border-neutral-400",
                  )}
                >
                  <MaterialIcon name="check" className="text-[13px]" />
                </span>
              </button>
            );
          })}
        </div>

        {errorBanner ? (
          <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
            {errorBanner}
          </p>
        ) : null}
      </div>

      {/* Collapsible Carousel & Copy Settings */}
      {settingsOpen ? (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
          className="space-y-5 border-t border-neutral-100 bg-[#fafbfc] px-4 py-4 sm:px-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {PRIMARY_TEXT_FIELDS.map((field) => {
              const id = `${baseId}-${field.key}`;
              const error = touched ? errors[field.key] : undefined;
              return (
                <div key={field.key}>
                  <FieldLabel htmlFor={id}>{tx(field.label)}</FieldLabel>
                  <input
                    id={id}
                    value={draft[field.key]}
                    maxLength={field.max}
                    aria-invalid={error ? true : undefined}
                    onChange={(event) => set(field.key, event.target.value)}
                    className={cn(adminFieldClass, "bg-white", error && "border-red-400")}
                  />
                  <p className="mt-1 text-[11px] text-neutral-500">{field.help}</p>
                  <FieldError message={error} />
                </div>
              );
            })}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {NUMBER_FIELDS.map((field) => {
              const id = `${baseId}-${field.key}`;
              const error = touched ? errors[field.key] : undefined;
              return (
                <div key={field.key}>
                  <FieldLabel htmlFor={id}>{tx(field.label)}</FieldLabel>
                  <input
                    id={id}
                    type="number"
                    inputMode="numeric"
                    min={field.min}
                    max={field.max}
                    step={100}
                    value={Number.isNaN(draft[field.key]) ? "" : draft[field.key]}
                    aria-invalid={error ? true : undefined}
                    onChange={(event) => set(field.key, event.target.valueAsNumber)}
                    className={cn(adminFieldClass, "bg-white", error && "border-red-400")}
                  />
                  <p className="mt-1 text-[11px] text-neutral-500">{field.help}</p>
                  <FieldError message={error} />
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {FLAG_FIELDS.map((field) => (
              <label
                key={field.key}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-neutral-200/80 bg-white px-3 py-2.5 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-300"
              >
                <input
                  type="checkbox"
                  checked={draft[field.key]}
                  onChange={(event) => set(field.key, event.target.checked)}
                  className="size-4 shrink-0 rounded accent-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                />
                <span>{tx(field.label)}</span>
              </label>
            ))}
          </div>

          {/* Screen-reader labels tucked cleanly away unless opened */}
          <div className="border-t border-neutral-200/70 pt-3">
            <button
              type="button"
              aria-expanded={a11yOpen || hasA11yError}
              onClick={() => setA11yOpen((open) => !open)}
              className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600 hover:text-neutral-950"
            >
              <MaterialIcon
                name={a11yOpen || hasA11yError ? "expand_less" : "expand_more"}
                className="text-[16px]"
              />
              {tx("Accessibility labels (screen readers)")}
            </button>
            {a11yOpen || hasA11yError ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {A11Y_TEXT_FIELDS.map((field) => {
                  const id = `${baseId}-${field.key}`;
                  const error = touched ? errors[field.key] : undefined;
                  return (
                    <div key={field.key}>
                      <FieldLabel htmlFor={id}>{tx(field.label)}</FieldLabel>
                      <input
                        id={id}
                        value={draft[field.key]}
                        maxLength={field.max}
                        aria-invalid={error ? true : undefined}
                        onChange={(event) => set(field.key, event.target.value)}
                        className={cn(adminFieldClass, "h-9 bg-white text-xs", error && "border-red-400")}
                      />
                      <FieldError message={error} />
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="flex flex-col gap-2 border-t border-neutral-200/70 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
            <button
              type="submit"
              disabled={!dirty || saving || invalid}
              className={cn(adminButtonClass.primary, "h-9 w-full justify-center px-4 text-xs sm:w-auto")}
            >
              {saving ? tx("Saving…") : tx("Save settings")}
            </button>
            {dirty && !saving ? (
              <button
                type="button"
                onClick={() => {
                  setDraft(saved);
                  setTouched(false);
                }}
                className={cn(adminButtonClass.secondary, "h-9 w-full justify-center px-3 text-xs sm:w-auto")}
              >
                {tx("Discard")}
              </button>
            ) : null}
            {dirty && !saving ? (
              <span className="text-center text-xs text-neutral-500 sm:text-left">{tx("Unsaved changes")}</span>
            ) : null}
          </div>
        </form>
      ) : null}

      {leaveHref ? (
        <UnsavedChangesDialog onStay={() => setLeaveHref(null)} onDiscard={confirmLeave} />
      ) : null}
    </section>
  );
}

function TemplateIcon({
  template,
  selected,
}: {
  template: HeroBannerTemplate;
  selected: boolean;
}) {
  if (template === "image_only") {
    return (
      <span
        aria-hidden
        className={cn(
          "relative grid h-11 w-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-[linear-gradient(125deg,#0f2d38_0%,#1c6b6d_50%,#2bc0b5_100%)] text-white",
          selected && "ring-1 ring-primary/40",
        )}
      >
        <MaterialIcon name="panorama" className="text-[20px]" />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "grid h-11 w-16 shrink-0 grid-cols-[1.15fr_0.85fr] items-center gap-1 overflow-hidden rounded-lg bg-[#071820] p-1.5",
        selected && "ring-1 ring-primary/40",
      )}
    >
      <span className="flex flex-col gap-1">
        <span className="h-1 w-full rounded-full bg-white/85" />
        <span className="h-1 w-4/5 rounded-full bg-white/40" />
        <span className="h-1.5 w-3/5 rounded-full bg-[#2bc0b5]" />
      </span>
      <span className="h-full rounded bg-white/95" />
    </span>
  );
}
