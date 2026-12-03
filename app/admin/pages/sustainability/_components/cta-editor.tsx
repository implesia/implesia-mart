"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  getSustainabilityCta,
  saveSustainabilityCta,
  type SustainabilityCta,
} from "@/lib/mart-api/sustainability-cta";
import { cn } from "@/lib/utils";

import { AdminFormModal } from "../../../_components/admin-form-modal";
import {
  adminButtonClass,
  adminFieldClass,
  FieldError,
  FieldLabel,
} from "../../../_components/admin-ui";
import { FormCloseGuard } from "../../../_components/form-close-guard";
import { replaceSearch, SustainHeader, useSustainNav } from "./sustain-shared";
import { useI18n } from "@/lib/i18n/provider";

type Draft = {
  title: string;
  subtitle: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
};

function draftFrom(cta: SustainabilityCta): Draft {
  return {
    title: cta.title,
    subtitle: cta.subtitle,
    primaryLabel: cta.primaryCta.label,
    primaryHref: cta.primaryCta.href,
    secondaryLabel: cta.secondaryCta.label,
    secondaryHref: cta.secondaryCta.href,
  };
}

export function SustainabilityCtaEditor() {
  const { tx } = useI18n();
  const [cta, setCta] = useState<SustainabilityCta | null>(null);
  const [loadError, setLoadError] = useState("");
  const params = useSearchParams();
  const { pathname, router } = useSustainNav();
  const editing = params.has("edit");
  const [notice, setNotice] = useState("");
  const focusEdit = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const empty =
    !cta ||
    (!cta.title.trim() &&
      !cta.subtitle.trim() &&
      !cta.primaryCta.label.trim() &&
      !cta.secondaryCta.label.trim());

  useEffect(() => {
    let active = true;
    getSustainabilityCta()
      .then((next) => {
        if (active) setCta(next);
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Could not load the call to action.",
          );
        }
      });
    return () => {
      active = false;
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
      if (open) next.set("edit", "cta");
      else next.delete("edit");
    });
  }

  async function save(draft: Draft) {
    const saved = await saveSustainabilityCta({
      title: draft.title.trim(),
      subtitle: draft.subtitle.trim(),
      primaryCta: {
        label: draft.primaryLabel.trim(),
        href: draft.primaryHref.trim(),
      },
      secondaryCta: {
        label: draft.secondaryLabel.trim(),
        href: draft.secondaryHref.trim(),
      },
    });
    setCta(saved);
    setNotice("Saved.");
    window.setTimeout(() => setNotice(""), 1600);
    setEditing(false);
  }

  if (!cta) {
    return (
      <div className="min-w-0 space-y-4">
        <SustainHeader
          sectionId="cta"
          title="CTA"
          description={tx("Closing call to action.")}
        />
        <p className="text-sm text-neutral-600">
          {loadError || tx("Loading the call to action…")}
        </p>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-4">
      <SustainHeader
        sectionId="cta"
        title="CTA"
        description={tx("Closing call to action.")}
        extra={
          <button
            ref={focusEdit}
            type="button"
            onClick={() => setEditing(true)}
            className={cn(adminButtonClass.primary, "flex-1 justify-center sm:flex-none")}
          >
            <MaterialIcon name="edit" className="text-[18px]" />
            {tx("Edit CTA")}
          </button>
        }
      />

      {notice ? (
        <p role="status" className="text-sm font-medium text-emerald-800">
          {notice} {tx("This section is up to date.")}
        </p>
      ) : null}

      <section
        className="overflow-hidden rounded-2xl bg-white ring-1 ring-neutral-200/90"
        aria-labelledby="sustain-cta-card-heading"
      >
        <div className="border-b border-neutral-100 px-4 py-3 sm:px-5">
          <h2
            id="sustain-cta-card-heading"
            className="text-sm font-semibold text-neutral-950"
          >
            {tx("CTA content")}
          </h2>
          <p className="mt-1 text-sm text-neutral-500">
            {tx("Shown at the bottom of the sustainability page.")}
          </p>
        </div>
        {empty ? (
          <div className="px-4 py-12 text-center">
            <p className="text-sm font-semibold text-neutral-950">
              {tx("No CTA content yet")}
            </p>
            <p className="mx-auto mt-1 max-w-md text-sm text-neutral-500">
              {tx("Add the heading and buttons for the closing block.")}
            </p>
          </div>
        ) : (
          <div className="bg-admin-canvas p-4 sm:p-5">
            <CtaPreview cta={cta} />
          </div>
        )}
      </section>

      {editing ? (
        <CtaFormModal
          cta={cta}
          onClose={() => setEditing(false)}
          onSave={save}
        />
      ) : null}
    </div>
  );
}

function CtaPreview({ cta }: { cta: SustainabilityCta }) {
  const { tx } = useI18n();
  return (
    <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(125deg,#072422_0%,#061018_52%,#05070c_100%)] px-4 py-8 text-center sm:px-8">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(43,192,181,0.28),transparent_60%)]"
      />
      <div className="relative z-10 mx-auto max-w-lg">
        <span className="mx-auto mb-3 flex size-10 items-center justify-center rounded-xl bg-primary/15 text-[#7de0cf] ring-1 ring-primary/30">
          <MaterialIcon name="eco" className="text-[22px]" />
        </span>
        <p className="text-xl font-semibold tracking-tight text-white">
          {cta.title.trim() || tx("Title")}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-white/75">
          {cta.subtitle.trim() || tx("Subtitle")}
        </p>
        <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row sm:justify-center sm:gap-3">
          {cta.primaryCta.label.trim() ? (
            <span className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary">
              {cta.primaryCta.label}
              <MaterialIcon name="arrow_forward" className="text-[18px]" />
            </span>
          ) : null}
          {cta.secondaryCta.label.trim() ? (
            <span className="inline-flex h-10 items-center justify-center rounded-full border border-white/20 px-5 text-sm font-semibold text-white">
              {cta.secondaryCta.label}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function CtaFormModal({
  cta,
  onClose,
  onSave,
}: {
  cta: SustainabilityCta;
  onClose: () => void;
  onSave: (draft: Draft) => void | Promise<void>;
}) {
  const { tx } = useI18n();
  const initial = draftFrom(cta);
  const [draft, setDraft] = useState(initial);
  const [baseline] = useState(initial);
  const [titleError, setTitleError] = useState("");
  const [saving, setSaving] = useState(false);
  const formId = useId();

  async function save() {
    if (saving) return;
    if (!draft.title.trim()) {
      setTitleError("Title is required.");
      return;
    }
    setSaving(true);
    setTitleError("");
    try {
      await onSave(draft);
    } catch (caught) {
      setSaving(false);
      setTitleError(
        caught instanceof Error
          ? caught.message
          : "Could not save the call to action.",
      );
    }
  }

  return (
    <FormCloseGuard baseline={baseline} value={draft} onClose={onClose}>
      <AdminFormModal titleId="sustain-cta-drawer-title" size="md">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-100 px-5 py-4">
          <div className="min-w-0">
            <h2
              id="sustain-cta-drawer-title"
              className="text-lg font-semibold text-neutral-950"
            >
              {tx("Edit CTA")}
            </h2>
            <p className="mt-1 text-sm text-neutral-500">
              {tx("Update the closing block displayed on the sustainability page.")}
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
              {tx("The heading and short line inside the dark block.")}
            </p>
            <div className="mt-3 grid gap-3">
              <div>
                <FieldLabel htmlFor={`${formId}-title`}>
                  {tx("Title")} <span className="text-red-700">*</span>
                </FieldLabel>
                <input
                  id={`${formId}-title`}
                  autoFocus
                  value={draft.title}
                  placeholder={tx("The line customers should read first")}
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
                  rows={3}
                  placeholder={tx("A short line under the title")}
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
              {tx("The filled button is first. The outline button is second. Leave a label empty to hide that button.")}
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
                    setDraft({
                      ...draft,
                      secondaryHref: event.target.value,
                    })
                  }
                  className={adminFieldClass}
                />
              </div>
            </div>
          </section>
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
            disabled={saving}
            className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
          >
            {saving ? tx("Saving…") : tx("Save changes")}
          </button>
        </div>
      </AdminFormModal>
    </FormCloseGuard>
  );
}
