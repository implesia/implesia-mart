"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  getContactHero,
  saveContactHero,
  type ContactHero,
} from "@/lib/mart-api/contact-hero";
import { cn } from "@/lib/utils";

import {
  ActiveStatusField,
  adminFieldClass,
  FieldError,
  FieldLabel,
} from "../../../_components/admin-ui";
import { FormCloseGuard } from "../../../_components/form-close-guard";
import {
  ContactCard,
  ContactHeader,
  ContactModal,
  setContactQuery,
  useContactNav,
  useReturnFocus,
} from "./contact-shared";
import { useI18n } from "@/lib/i18n/provider";

type Draft = {
  isActive: boolean;
  eyebrow: string;
  title: string;
  subtitle: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
};

function draftFrom(hero: ContactHero): Draft {
  return {
    isActive: hero.isActive !== false,
    eyebrow: hero.eyebrow,
    title: hero.title,
    subtitle: hero.subtitle,
    primaryLabel: hero.primaryCta.label,
    primaryHref: hero.primaryCta.href,
    secondaryLabel: hero.secondaryCta.label,
    secondaryHref: hero.secondaryCta.href,
  };
}

export function ContactHeroEditor() {
  const { tx } = useI18n();
  const [hero, setHero] = useState<ContactHero | null>(null);
  const [loadError, setLoadError] = useState("");
  const params = useSearchParams();
  const { pathname, router } = useContactNav();
  const editing = params.has("edit");
  const [notice, setNotice] = useState("");
  const { focusEdit, markReturn } = useReturnFocus(editing);
  const empty =
    !hero ||
    (!hero.eyebrow.trim() &&
      !hero.title.trim() &&
      !hero.subtitle.trim() &&
      !hero.primaryCta.label.trim() &&
      !hero.secondaryCta.label.trim());

  useEffect(() => {
    let active = true;
    getContactHero()
      .then((next) => {
        if (active) setHero(next);
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : "Could not load the hero.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function setEditing(open: boolean) {
    if (!open) markReturn();
    setContactQuery(router, pathname, open, "hero");
  }

  async function save(draft: Draft) {
    const saved = await saveContactHero({
      isActive: draft.isActive,
      eyebrow: draft.eyebrow.trim(),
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
    setHero(saved);
    setNotice("Saved.");
    window.setTimeout(() => setNotice(""), 1600);
    setEditing(false);
  }

  if (!hero) {
    return (
      <div className="min-w-0 space-y-4">
        <ContactHeader
          sectionId="hero"
          title={tx("Hero")}
          description={tx("Opening copy and buttons.")}
          editLabel="Edit hero"
          onEdit={() => setEditing(true)}
          editRef={focusEdit}
        />
        <p className="text-sm text-neutral-600">
          {loadError || tx("Loading the hero…")}
        </p>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-4">
      <ContactHeader
        sectionId="hero"
        title={tx("Hero")}
        description={tx("Opening copy and buttons.")}
        editLabel="Edit hero"
        onEdit={() => setEditing(true)}
        editRef={focusEdit}
      />
      {notice ? (
        <p role="status" className="text-sm font-medium text-emerald-800">
          {notice} {tx("This section is up to date.")}
        </p>
      ) : null}
      <ContactCard
        headingId="contact-hero-card"
        title={tx("Hero")}
        description={
          hero.isActive === false
            ? "Hidden on the contact page."
            : "Shown at the top of the contact page."
        }
        active={hero.isActive !== false}
        empty={empty}
        emptyTitle="No hero content yet"
        emptyBody="Add the heading and buttons for the top of the contact page."
      >
        <HeroPreview hero={hero} />
      </ContactCard>
      {editing ? (
        <HeroForm hero={hero} onClose={() => setEditing(false)} onSave={save} />
      ) : null}
    </div>
  );
}

function HeroPreview({ hero }: { hero: ContactHero }) {
  const { tx } = useI18n();
  return (
    <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(125deg,#072422_0%,#061018_52%,#05070c_100%)] px-4 py-8 text-center sm:px-8">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(43,192,181,0.24),transparent_60%)]"
      />
      <div className="relative z-10">
        <p className="inline-flex items-center rounded-full bg-primary/15 px-3 py-1 text-xs font-medium tracking-wide text-primary uppercase ring-1 ring-primary/25">
          {hero.eyebrow.trim() || tx("Eyebrow")}
        </p>
        <p className="mt-2.5 text-xl font-semibold text-white">
          {hero.title.trim() || tx("Title")}
        </p>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-white/75">
          {hero.subtitle.trim() || tx("Subtitle")}
        </p>
        <div className="mt-5 flex flex-col items-stretch justify-center gap-2 sm:flex-row sm:items-center">
          {hero.primaryCta.label.trim() ? (
            <span className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-primary px-5 text-sm font-semibold text-on-primary">
              {hero.primaryCta.label}
              <MaterialIcon name="chat" className="text-[18px]" />
            </span>
          ) : null}
          {hero.secondaryCta.label.trim() ? (
            <span className="inline-flex h-10 items-center justify-center rounded-full border border-white/20 px-5 text-sm font-semibold text-white">
              {hero.secondaryCta.label}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function HeroForm({
  hero,
  onClose,
  onSave,
}: {
  hero: ContactHero;
  onClose: () => void;
  onSave: (draft: Draft) => void | Promise<void>;
}) {
  const { tx } = useI18n();
  const initial = draftFrom(hero);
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
        caught instanceof Error ? caught.message : "Could not save the hero.",
      );
    }
  }

  return (
    <FormCloseGuard baseline={baseline} value={draft} onClose={onClose}>
      <ContactModal
        titleId="contact-hero-drawer-title"
        title={tx("Edit hero")}
        description={tx("Update the banner at the top of the contact page.")}
        saving={saving}
        onClose={onClose}
        onSave={save}
      >
        <ActiveStatusField
          checked={draft.isActive}
          onChange={(isActive) => setDraft({ ...draft, isActive })}
        />
        <section aria-labelledby={`${formId}-content`}>
          <h3
            id={`${formId}-content`}
            className="text-sm font-semibold text-neutral-950"
          >
            {tx("Content")}
          </h3>
          <div className="mt-3 grid gap-3">
            <Field
              id={`${formId}-eyebrow`}
              label={tx("Eyebrow")}
              value={draft.eyebrow}
              placeholder={tx("Short line above the title")}
              onChange={(eyebrow) => setDraft({ ...draft, eyebrow })}
            />
            <div>
              <FieldLabel htmlFor={`${formId}-title`}>
                {tx("Title")} <span className="text-red-700">*</span>
              </FieldLabel>
              <input
                id={`${formId}-title`}
                autoFocus
                value={draft.title}
                placeholder={tx("The main line on the contact page")}
                aria-invalid={titleError ? true : undefined}
                onChange={(event) => {
                  setDraft({ ...draft, title: event.target.value });
                  setTitleError("");
                }}
                className={cn(adminFieldClass, titleError && "border-red-400")}
              />
              {titleError ? <FieldError message={titleError} /> : null}
            </div>
            <Area
              id={`${formId}-subtitle`}
              label={tx("Subtitle")}
              value={draft.subtitle}
              rows={3}
              placeholder={tx("A short line under the title")}
              onChange={(subtitle) => setDraft({ ...draft, subtitle })}
            />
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
            <Field
              id={`${formId}-primary-label`}
              label={tx("Primary button label")}
              value={draft.primaryLabel}
              placeholder={tx("WhatsApp")}
              onChange={(primaryLabel) => setDraft({ ...draft, primaryLabel })}
            />
            <Field
              id={`${formId}-primary-link`}
              label={tx("Primary button link")}
              value={draft.primaryHref}
              placeholder="https://wa.me/..."
              onChange={(primaryHref) => setDraft({ ...draft, primaryHref })}
            />
            <Field
              id={`${formId}-secondary-label`}
              label={tx("Secondary button label")}
              value={draft.secondaryLabel}
              placeholder={tx("Call")}
              onChange={(secondaryLabel) =>
                setDraft({ ...draft, secondaryLabel })
              }
            />
            <Field
              id={`${formId}-secondary-link`}
              label={tx("Secondary button link")}
              value={draft.secondaryHref}
              placeholder={tx("tel:+880...")}
              onChange={(secondaryHref) =>
                setDraft({ ...draft, secondaryHref })
              }
            />
          </div>
        </section>
      </ContactModal>
    </FormCloseGuard>
  );
}

function Field({
  id,
  label,
  value,
  placeholder,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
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

function Area({
  id,
  label,
  value,
  rows,
  placeholder,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  rows: number;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <textarea
        id={id}
        value={value}
        rows={rows}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={cn(adminFieldClass, "h-auto py-3")}
      />
    </div>
  );
}
