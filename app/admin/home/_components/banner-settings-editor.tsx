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
import { sameFormSnapshot } from "../../_components/form-close-guard";
import { UnsavedChangesDialog } from "../../_components/unsaved-changes-dialog";

type TextKey = "brandName" | "trustLine" | "ariaLabel" | "previousLabel" | "nextLabel" | "slideLabel";
type NumberKey = "autoplayDelayMs" | "transitionSpeedMs";
type FlagKey = "pauseOnHover" | "loop" | "keyboardEnabled" | "disableOnInteraction" | "crossFade";

const TEXT_FIELDS: { key: TextKey; label: string; help: string; max: number; wide?: boolean }[] = [
  { key: "brandName", label: "Brand name", help: "Shown below the banner next to the trust line and in the fallback banner.", max: 80 },
  { key: "trustLine", label: "Trust line", help: "One short promise shown under the slides (outside the banner image), e.g. delivery or returns.", max: 200, wide: true },
  { key: "previousLabel", label: "Previous button label", help: "Read by screen readers on the ‹ button.", max: 80 },
  { key: "nextLabel", label: "Next button label", help: "Read by screen readers on the › button.", max: 80 },
  { key: "slideLabel", label: "Dot label", help: "Prefix for each dot, e.g. “Slide” → “Slide 2”.", max: 40 },
  { key: "ariaLabel", label: "Section name (screen readers)", help: "Names the whole banner region.", max: 120 },
];

const NUMBER_FIELDS: { key: NumberKey; label: string; help: string; min: number; max: number }[] = [
  { key: "autoplayDelayMs", label: "Time per slide (ms)", help: "1000–60000. 6500 ≈ 6.5 seconds.", min: 1000, max: 60000 },
  { key: "transitionSpeedMs", label: "Transition speed (ms)", help: "100–5000.", min: 100, max: 5000 },
];

const FLAG_FIELDS: { key: FlagKey; label: string }[] = [
  { key: "crossFade", label: "Fade between slides (instead of sliding)" },
  { key: "loop", label: "Loop back to the first slide" },
  { key: "pauseOnHover", label: "Pause while the pointer is over the banner" },
  { key: "keyboardEnabled", label: "Allow arrow keys to change slides" },
  { key: "disableOnInteraction", label: "Stop autoplay after a visitor changes slide" },
];

export function validateBannerSettings(draft: BannerSettingsInput): Partial<Record<TextKey | NumberKey, string>> {
  const errors: Partial<Record<TextKey | NumberKey, string>> = {};
  for (const field of TEXT_FIELDS) {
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
    return <p className="mb-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{loadError}</p>;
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
  const [draft, setDraft] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [touched, setTouched] = useState(false);
  const [leaveHref, setLeaveHref] = useState<string | null>(null);
  const bypassLeave = useRef(false);
  const router = useRouter();
  const baseId = useId();
  const dirty = !sameFormSnapshot(saved, draft);
  const errors = validateBannerSettings(draft);
  const invalid = Object.keys(errors).length > 0;

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    // Same in-app link guard as the product form: the sidebar and breadcrumbs would drop the draft.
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
    setNotice(null);
  }

  async function save() {
    setTouched(true);
    if (invalid || !dirty) return;
    setSaving(true);
    try {
      const next = await updateBannerSettings(draft);
      onSaved(next);
      setDraft(next);
      setNotice({ ok: true, text: "Saved. Refresh the home page to see your updated hero immediately." });
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "Could not save banner settings." });
    } finally {
      setSaving(false);
    }
  }

  const activeTemplateOption =
    HERO_BANNER_TEMPLATES.find((option) => option.id === draft.template) ?? HERO_BANNER_TEMPLATES[0];

  return (
    <section
      aria-labelledby={`${baseId}-title`}
      className="mb-4 overflow-hidden rounded-2xl bg-white ring-1 ring-neutral-200/90"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3 sm:px-5">
        <div>
          <h2 id={`${baseId}-title`} className="text-base font-semibold text-neutral-950">
            Banner settings &amp; template
          </h2>
          <p className="mt-0.5 text-sm text-neutral-600">
            Choose your hero layout template, shared copy, and carousel behaviour.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden />
          Live: {HERO_BANNER_TEMPLATES.find((item) => item.id === saved.template)?.name ?? "Classic Split Banner"}
        </span>
      </div>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
        className="grid gap-5 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_21rem]"
      >
        <div className="min-w-0 space-y-6">
          <fieldset>
            <legend className="mb-1 text-sm font-semibold text-neutral-950">Hero template</legend>
            <p className="mb-3 text-xs text-neutral-600">
              Switch templates anytime without losing slide text or images. All slides automatically adapt to the selected layout.
            </p>
            <div
              role="radiogroup"
              aria-label="Hero banner template"
              className="grid gap-3 sm:grid-cols-2"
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
                    onClick={() => set("template", option.id)}
                    className={cn(
                      "group flex flex-col rounded-2xl border p-3.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                      selected
                        ? "border-primary bg-primary/[0.04] ring-2 ring-primary/20"
                        : "border-neutral-200 bg-white hover:border-neutral-300 hover:bg-neutral-50/60",
                    )}
                  >
                    <TemplateWireframe template={option.id} selected={selected} />

                    <div className="mt-3 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-neutral-950">{option.name}</span>
                          {isLive ? (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                              Live
                            </span>
                          ) : null}
                        </div>
                        <span className="mt-0.5 inline-block text-[11px] font-medium text-primary">
                          {option.badge}
                        </span>
                      </div>
                      <span
                        aria-hidden
                        className={cn(
                          "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border transition-colors",
                          selected
                            ? "border-primary bg-primary text-white"
                            : "border-neutral-300 bg-white text-transparent group-hover:border-neutral-400",
                        )}
                      >
                        <MaterialIcon name="check" className="text-[14px]" />
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                      {option.description}
                    </p>
                    <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500">
                      <MaterialIcon name="aspect_ratio" className="text-[14px]" />
                      Recommended: {option.recommendedSize}
                    </p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-1 text-sm font-semibold text-neutral-950">Shared text &amp; accessibility</legend>
            {draft.template === "image_only" ? (
              <p className="mb-3 text-xs text-neutral-600">
                No text renders inside the banner image. Brand name and trust line stay below the banner; button and dot labels are used by screen readers.
              </p>
            ) : (
              <p className="mb-3 text-xs text-neutral-600">
                Brand line, trust bar below the banner, and screen-reader labels shared across slides.
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {TEXT_FIELDS.map((field) => {
                const id = `${baseId}-${field.key}`;
                const error = touched ? errors[field.key] : undefined;
                return (
                  <div key={field.key} className={field.wide ? "sm:col-span-2" : undefined}>
                    <FieldLabel htmlFor={id}>{field.label}</FieldLabel>
                    <input
                      id={id}
                      value={draft[field.key]}
                      maxLength={field.max}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={`${id}-help`}
                      onChange={(event) => set(field.key, event.target.value)}
                      className={cn(adminFieldClass, error && "border-red-400")}
                    />
                    <p id={`${id}-help`} className="mt-1 text-xs text-neutral-600">{field.help}</p>
                    <FieldError message={error} />
                  </div>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-3 text-sm font-semibold text-neutral-950">Autoplay &amp; navigation</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {NUMBER_FIELDS.map((field) => {
                const id = `${baseId}-${field.key}`;
                const error = touched ? errors[field.key] : undefined;
                return (
                  <div key={field.key}>
                    <FieldLabel htmlFor={id}>{field.label}</FieldLabel>
                    <input
                      id={id}
                      type="number"
                      inputMode="numeric"
                      min={field.min}
                      max={field.max}
                      step={100}
                      value={Number.isNaN(draft[field.key]) ? "" : draft[field.key]}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={`${id}-help`}
                      onChange={(event) => set(field.key, event.target.valueAsNumber)}
                      className={cn(adminFieldClass, error && "border-red-400")}
                    />
                    <p id={`${id}-help`} className="mt-1 text-xs text-neutral-600">{field.help}</p>
                    <FieldError message={error} />
                  </div>
                );
              })}
            </div>
            <div className="mt-4 grid gap-2">
              {FLAG_FIELDS.map((field) => (
                <label key={field.key} className="flex items-center gap-2.5 text-sm text-neutral-800">
                  <input
                    type="checkbox"
                    checked={draft[field.key]}
                    onChange={(event) => set(field.key, event.target.checked)}
                    className="size-4 rounded accent-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  />
                  {field.label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <BannerPreview draft={draft} templateName={activeTemplateOption.name} />

        <div className="flex flex-wrap items-center gap-3 border-t border-neutral-100 pt-4 lg:col-span-2">
          <button type="submit" disabled={!dirty || saving} className={adminButtonClass.primary}>
            {saving ? "Saving…" : "Save banner settings"}
          </button>
          {dirty && !saving ? (
            <button type="button" onClick={() => { setDraft(saved); setTouched(false); }} className={adminButtonClass.secondary}>
              Discard changes
            </button>
          ) : null}
          {dirty && !saving ? <p className="text-xs text-neutral-600">Not saved yet.</p> : null}
          {notice ? (
            <p role={notice.ok ? "status" : "alert"} className={notice.ok ? "text-sm font-medium text-emerald-800" : "text-sm text-red-700"}>
              {notice.text}
            </p>
          ) : null}
        </div>
      </form>
      {leaveHref ? (
        <UnsavedChangesDialog onStay={() => setLeaveHref(null)} onDiscard={confirmLeave} />
      ) : null}
    </section>
  );
}

function TemplateWireframe({
  template,
  selected,
}: {
  template: HeroBannerTemplate;
  selected: boolean;
}) {
  if (template === "image_only") {
    return (
      <div
        aria-hidden
        className={cn(
          "relative flex h-24 w-full items-center justify-center overflow-hidden rounded-xl bg-[linear-gradient(125deg,#0f2d38_0%,#1c6b6d_48%,#2bc0b5_100%)]",
          selected && "ring-1 ring-primary/40",
        )}
      >
        {/* Subtle decorative landscape shapes representing a full-bleed banner graphic */}
        <div className="pointer-events-none absolute -top-5 -right-5 size-20 rounded-full bg-white/15 blur-md" />
        <div className="pointer-events-none absolute -bottom-6 -left-4 size-24 rounded-full bg-black/20" />
        <div className="relative flex flex-col items-center gap-1 text-white/90">
          <MaterialIcon name="panorama" className="text-[28px]" />
        </div>
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/45 to-transparent px-2.5 py-2">
          <span className="flex gap-1">
            <span className="h-1 w-4 rounded-full bg-white" />
            <span className="size-1 rounded-full bg-white/50" />
            <span className="size-1 rounded-full bg-white/50" />
          </span>
          <span className="flex gap-1">
            <span className="size-3.5 rounded-full bg-black/40 ring-1 ring-white/30" />
            <span className="size-3.5 rounded-full bg-black/40 ring-1 ring-white/30" />
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden
      className={cn(
        "relative grid h-24 w-full grid-cols-[1.15fr_0.85fr] items-center gap-2 overflow-hidden rounded-xl bg-[linear-gradient(100deg,#071820_0%,#070c14_55%,#05060a_100%)] p-2.5",
        selected && "ring-1 ring-primary/40",
      )}
    >
      <div className="flex flex-col gap-1.5">
        <span className="h-1.5 w-10 rounded-full bg-[#2bc0b5]/50" />
        <span className="h-2.5 w-24 rounded-sm bg-white/90" />
        <span className="h-1.5 w-20 rounded-sm bg-white/40" />
        <span className="mt-1 h-4 w-12 rounded-full bg-[#2bc0b5]" />
      </div>
      <div className="flex h-full items-center justify-center rounded-lg bg-white/95 p-1.5 shadow-sm">
        <MaterialIcon name="image" className="text-[22px] text-neutral-400" />
      </div>
    </div>
  );
}

function BannerPreview({
  draft,
  templateName,
}: {
  draft: BannerSettingsInput;
  templateName: string;
}) {
  const isImageOnly = draft.template === "image_only";

  return (
    <div aria-label="Preview" role="group" className="min-w-0 lg:sticky lg:top-4 lg:self-start">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-neutral-950">Preview</p>
        <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium text-neutral-700">
          {templateName}
        </span>
      </div>

      {isImageOnly ? (
        <div className="relative h-40 overflow-hidden rounded-2xl bg-[linear-gradient(125deg,#0f2d38_0%,#1c6b6d_48%,#2bc0b5_100%)] text-white shadow-sm ring-1 ring-black/10">
          <div className="pointer-events-none absolute -top-8 -right-6 size-28 rounded-full bg-white/15 blur-xl" />
          <div className="pointer-events-none absolute -bottom-10 left-8 size-32 rounded-full bg-black/20 blur-lg" />
          <div className="grid h-full place-items-center text-white/85">
            <MaterialIcon name="panorama" className="text-[40px]" />
          </div>
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/45 via-black/15 to-transparent px-3.5 pt-5 pb-3">
            <span className="flex gap-1.5" aria-hidden>
              <span className="h-1.5 w-5 rounded-full bg-white shadow-xs" />
              <span className="size-1.5 rounded-full bg-white/55" />
              <span className="size-1.5 rounded-full bg-white/55" />
            </span>
            <span className="flex gap-1.5">
              <span title={draft.previousLabel} className="grid size-7 place-items-center rounded-full bg-black/45 backdrop-blur-xs ring-1 ring-white/25">
                <MaterialIcon name="chevron_left" className="text-[18px]" />
              </span>
              <span title={draft.nextLabel} className="grid size-7 place-items-center rounded-full bg-black/45 backdrop-blur-xs ring-1 ring-white/25">
                <MaterialIcon name="chevron_right" className="text-[18px]" />
              </span>
            </span>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-[linear-gradient(100deg,#071820_0%,#070c14_55%,#05060a_100%)] p-4 text-white shadow-sm">
          <div className="grid grid-cols-[1.15fr_0.85fr] items-center gap-3">
            <div className="min-w-0">
              <p className="truncate text-[10px] font-semibold tracking-[0.16em] text-[#8ed4c1] uppercase">
                {draft.brandName.trim() || "Implesia Mart"}
              </p>
              <p className="mt-1.5 text-base font-semibold leading-snug">Slide title</p>
              <span className="mt-2.5 inline-flex h-6 items-center rounded-full bg-primary px-2.5 text-[11px] font-semibold text-on-primary">
                Order now
              </span>
            </div>
            <div className="grid h-20 place-items-center rounded-xl bg-white/95 text-neutral-400">
              <MaterialIcon name="image" className="text-[24px]" />
            </div>
          </div>
          <div className="mt-3.5 flex items-center justify-between gap-2">
            <span className="flex gap-1.5" aria-hidden>
              <span className="h-1.5 w-5 rounded-full bg-white" />
              <span className="size-1.5 rounded-full bg-white/45" />
            </span>
            <span className="flex gap-1.5">
              <span title={draft.previousLabel} className="grid size-7 place-items-center rounded-full bg-white/15">
                <MaterialIcon name="chevron_left" className="text-[18px]" />
              </span>
              <span title={draft.nextLabel} className="grid size-7 place-items-center rounded-full bg-white/15">
                <MaterialIcon name="chevron_right" className="text-[18px]" />
              </span>
            </span>
          </div>
        </div>
      )}

      <p className="mt-2.5 text-xs text-neutral-700">
        <span className="font-semibold text-neutral-950">{draft.brandName.trim() || "Implesia Mart"}</span>
        {" · "}
        {draft.trustLine.trim() || "—"}
      </p>
      <p className="mt-1.5 text-xs text-neutral-600">
        {draft.crossFade ? "Fades" : "Slides"} every {(draft.autoplayDelayMs / 1000 || 0).toFixed(1)} s ·
        buttons: “{draft.previousLabel}” / “{draft.nextLabel}”
      </p>
      {isImageOnly ? (
        <p className="mt-2 rounded-xl bg-primary/[0.06] px-3 py-2 text-xs text-neutral-700 ring-1 ring-primary/15">
          Zero text is rendered inside the banner. Visitors clicking the banner image go to the slide&apos;s Link URL.
        </p>
      ) : null}
    </div>
  );
}
