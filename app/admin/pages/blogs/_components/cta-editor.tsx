"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";

import { getBlogCta, saveBlogCta, type BlogCta } from "@/lib/mart-api/blog-cta";

import { ActiveStatusField } from "../../../_components/admin-ui";
import { FormCloseGuard } from "../../../_components/form-close-guard";
import {
  BlogCard,
  BlogHeader,
  BlogModal,
  FormError,
  Labeled,
  setBlogQuery,
  useBlogNav,
  useReturnFocus,
} from "./blog-shared";
import { useI18n } from "@/lib/i18n/provider";

type Draft = {
  isActive: boolean;
  title: string;
  subtitle: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
};

function draftFrom(cta: BlogCta): Draft {
  return {
    isActive: cta.isActive !== false,
    title: cta.title,
    subtitle: cta.subtitle,
    primaryLabel: cta.primaryLabel,
    primaryHref: cta.primaryHref,
    secondaryLabel: cta.secondaryLabel,
    secondaryHref: cta.secondaryHref,
  };
}

export function BlogCtaEditor() {
  const { tx } = useI18n();
  const [cta, setCta] = useState<BlogCta | null>(null);
  const [loadError, setLoadError] = useState("");
  const params = useSearchParams();
  const { pathname, router } = useBlogNav();
  const editing = params.get("edit") === "cta";
  const [notice, setNotice] = useState("");
  const { focusEdit, markReturn } = useReturnFocus(editing);

  useEffect(() => {
    let active = true;
    getBlogCta()
      .then((next) => {
        if (active) setCta(next);
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : "Could not load the call to action.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function setEditing(open: boolean) {
    if (!open) markReturn();
    setBlogQuery(router, pathname, "edit", open ? "cta" : null);
  }

  async function save(draft: Draft) {
    const saved = await saveBlogCta({
      isActive: draft.isActive,
      title: draft.title.trim(),
      subtitle: draft.subtitle.trim(),
      primaryLabel: draft.primaryLabel.trim(),
      primaryHref: draft.primaryHref.trim(),
      secondaryLabel: draft.secondaryLabel.trim(),
      secondaryHref: draft.secondaryHref.trim(),
    });
    setCta(saved);
    setNotice("Saved.");
    window.setTimeout(() => setNotice(""), 1600);
    setEditing(false);
  }

  if (!cta) {
    return (
      <div className="min-w-0 space-y-4">
        <BlogHeader
          sectionId="cta"
          title="CTA"
          description={tx("Closing banner on each article.")}
          editLabel="Edit CTA"
          onEdit={() => setEditing(true)}
          editRef={focusEdit}
        />
        <p className="text-sm text-neutral-600">{loadError || tx("Loading the call to action…")}</p>
      </div>
    );
  }

  const empty = !cta.title.trim() && !cta.subtitle.trim();

  return (
    <div className="min-w-0 space-y-4">
      <BlogHeader
        sectionId="cta"
        title="CTA"
        description={tx("Closing banner on each article.")}
        editLabel="Edit CTA"
        onEdit={() => setEditing(true)}
        editRef={focusEdit}
      />
      {notice ? (
        <p role="status" className="text-sm font-medium text-emerald-800">
          {notice} {tx("This section is up to date.")}
        </p>
      ) : null}
      <BlogCard
        headingId="blog-cta-card"
        title="CTA"
        description={
          cta.isActive === false
            ? "Hidden at the end of every article."
            : "Shown at the end of every article."
        }
        active={cta.isActive !== false}
        empty={empty}
        emptyTitle="No CTA yet"
        emptyBody="Add the closing banner for the article page."
      >
        <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(125deg,#072422_0%,#061018_52%,#05070c_100%)] px-4 py-8 sm:px-8">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_0%,rgba(43,192,181,0.24),transparent_60%)]"
          />
          <div className="relative z-10">
            <p className="text-lg font-semibold text-white">{cta.title.trim() || tx("Title")}</p>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/75">
              {cta.subtitle.trim() || tx("Subtitle")}
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {cta.primaryLabel.trim() ? (
                <span className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-on-primary">
                  {cta.primaryLabel}
                </span>
              ) : null}
              {cta.secondaryLabel.trim() ? (
                <span className="inline-flex h-10 items-center justify-center rounded-full border border-white/20 px-5 text-sm font-semibold text-white">
                  {cta.secondaryLabel}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </BlogCard>
      {editing ? <CtaForm cta={cta} onClose={() => setEditing(false)} onSave={save} /> : null}
    </div>
  );
}

function CtaForm({
  cta,
  onClose,
  onSave,
}: {
  cta: BlogCta;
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
      setTitleError(caught instanceof Error ? caught.message : "Could not save the call to action.");
    }
  }

  return (
    <FormCloseGuard baseline={baseline} value={draft} onClose={onClose}>
      <BlogModal
        titleId="blog-cta-modal-title"
        title={tx("Edit CTA")}
        description={tx("The same banner closes every article.")}
        saving={saving}
        onClose={onClose}
        onSave={save}
      >
        <ActiveStatusField
          checked={draft.isActive}
          onChange={(isActive) => setDraft({ ...draft, isActive })}
        />
        <div>
          <Labeled
            id={`${formId}-title`}
            label={tx("Title")}
            required
            value={draft.title}
            invalid={Boolean(titleError)}
            onChange={(title) => {
              setDraft({ ...draft, title });
              setTitleError("");
            }}
          />
          <FormError message={titleError} />
        </div>
        <Labeled
          id={`${formId}-subtitle`}
          label={tx("Subtitle")}
          value={draft.subtitle}
          multiline
          onChange={(subtitle) => setDraft({ ...draft, subtitle })}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Labeled
            id={`${formId}-primary-label`}
            label={tx("Primary button label")}
            value={draft.primaryLabel}
            onChange={(primaryLabel) => setDraft({ ...draft, primaryLabel })}
          />
          <Labeled
            id={`${formId}-primary-href`}
            label={tx("Primary button link")}
            value={draft.primaryHref}
            placeholder="/products"
            onChange={(primaryHref) => setDraft({ ...draft, primaryHref })}
          />
          <Labeled
            id={`${formId}-secondary-label`}
            label={tx("Secondary button label")}
            value={draft.secondaryLabel}
            onChange={(secondaryLabel) => setDraft({ ...draft, secondaryLabel })}
          />
          <Labeled
            id={`${formId}-secondary-href`}
            label={tx("Secondary button link")}
            value={draft.secondaryHref}
            placeholder="https://wa.me/..."
            onChange={(secondaryHref) => setDraft({ ...draft, secondaryHref })}
          />
        </div>
        <p className="text-sm text-neutral-500">{tx("Leave a label empty to hide that button.")}</p>
      </BlogModal>
    </FormCloseGuard>
  );
}
