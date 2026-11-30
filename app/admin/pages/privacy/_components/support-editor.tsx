"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";

import {
  getPrivacySupport,
  savePrivacySupport,
  type PrivacySupport,
} from "@/lib/mart-api/privacy-support";

import { ActiveStatusField } from "../../../_components/admin-ui";
import { FormCloseGuard } from "../../../_components/form-close-guard";
import {
  FormError,
  Labeled,
  PrivacyHeader,
  PrivacyIconPicker,
  PrivacyModal,
  PrivacyPanel,
  setPrivacyQuery,
  usePrivacyNav,
  useReturnFocus,
} from "./privacy-shared";
import { useI18n } from "@/lib/i18n/provider";

type Draft = {
  isActive: boolean;
  icon: string;
  navLabel: string;
  title: string;
  subtitle: string;
  email: string;
  phone: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
};

function draftFrom(support: PrivacySupport): Draft {
  return {
    isActive: support.isActive !== false,
    icon: support.icon || "support_agent",
    navLabel: support.navLabel,
    title: support.title,
    subtitle: support.subtitle,
    email: support.email,
    phone: support.phone,
    primaryLabel: support.primaryLabel,
    primaryHref: support.primaryHref,
    secondaryLabel: support.secondaryLabel,
    secondaryHref: support.secondaryHref,
  };
}

export function PrivacySupportEditor() {
  const { tx } = useI18n();
  const [support, setSupport] = useState<PrivacySupport | null>(null);
  const [loadError, setLoadError] = useState("");
  const params = useSearchParams();
  const { pathname, router } = usePrivacyNav();
  const editing = params.get("edit") === "support";
  const [notice, setNotice] = useState("");
  const { focusEdit, markReturn } = useReturnFocus(editing);

  useEffect(() => {
    let active = true;
    getPrivacySupport()
      .then((next) => {
        if (active) setSupport(next);
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : "Could not load the contact section.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function setEditing(open: boolean) {
    if (!open) markReturn();
    setPrivacyQuery(router, pathname, open, "support");
  }

  async function save(draft: Draft) {
    const saved = await savePrivacySupport({
      isActive: draft.isActive,
      icon: draft.icon,
      navLabel: draft.navLabel.trim(),
      title: draft.title.trim(),
      subtitle: draft.subtitle.trim(),
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      primaryLabel: draft.primaryLabel.trim(),
      primaryHref: draft.primaryHref.trim(),
      secondaryLabel: draft.secondaryLabel.trim(),
      secondaryHref: draft.secondaryHref.trim(),
    });
    setSupport(saved);
    setNotice("Saved.");
    window.setTimeout(() => setNotice(""), 1600);
    setEditing(false);
  }

  if (!support) {
    return (
      <div className="min-w-0 space-y-4">
        <PrivacyHeader
          sectionId="support"
          title={tx("Contact")}
          description={tx("Closing contact banner.")}
          editLabel="Edit contact"
          onEdit={() => setEditing(true)}
          editRef={focusEdit}
        />
        <p className="text-sm text-neutral-600">{loadError || tx("Loading the contact section…")}</p>
      </div>
    );
  }

  const empty =
    !support.title.trim() &&
    !support.subtitle.trim() &&
    !support.email.trim() &&
    !support.phone.trim() &&
    !support.primaryLabel.trim() &&
    !support.secondaryLabel.trim();

  return (
    <div className="min-w-0 space-y-4">
      <PrivacyHeader
        sectionId="support"
        title={tx("Contact")}
        description={tx("Closing contact banner.")}
        editLabel="Edit contact"
        onEdit={() => setEditing(true)}
        editRef={focusEdit}
      />
      {notice ? (
        <p role="status" className="text-sm font-medium text-emerald-800">
          {notice} {tx("This section is up to date.")}
        </p>
      ) : null}
      <PrivacyPanel
        headingId="privacy-support-card"
        title={tx("Contact")}
        description={
          support.isActive === false
            ? "Hidden on the privacy page."
            : "Shown at the bottom of the page."
        }
        active={support.isActive !== false}
      >
        {empty ? (
          <div className="rounded-2xl bg-white px-4 py-12 text-center ring-1 ring-neutral-200/90">
            <p className="text-sm font-semibold text-neutral-950">{tx("No contact copy yet")}</p>
            <p className="mt-1 text-sm text-neutral-600">{tx("Add a title for the closing banner.")}</p>
          </div>
        ) : (
          <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(125deg,#072422_0%,#061018_52%,#05070c_100%)] px-4 py-8 sm:px-8">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_0%,rgba(43,192,181,0.24),transparent_60%)]"
            />
            <div className="relative z-10">
              <p className="text-lg font-semibold text-white">{support.title.trim() || tx("Title")}</p>
              <p className="mt-2 text-sm text-white/75">{support.subtitle}</p>
              <p className="mt-3 text-sm text-white/65">
                {[support.email, support.phone].filter(Boolean).join(" · ")}
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {support.primaryLabel.trim() ? (
                  <span className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-on-primary">
                    {support.primaryLabel}
                  </span>
                ) : null}
                {support.secondaryLabel.trim() ? (
                  <span className="inline-flex h-10 items-center justify-center rounded-full border border-white/20 px-5 text-sm font-semibold text-white">
                    {support.secondaryLabel}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </PrivacyPanel>
      {editing ? (
        <SupportForm support={support} onClose={() => setEditing(false)} onSave={save} />
      ) : null}
    </div>
  );
}

function SupportForm({
  support,
  onClose,
  onSave,
}: {
  support: PrivacySupport;
  onClose: () => void;
  onSave: (draft: Draft) => Promise<void>;
}) {
  const { tx } = useI18n();
  const initial = draftFrom(support);
  const [draft, setDraft] = useState(initial);
  const [baseline] = useState(initial);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const formId = useId();

  async function save() {
    if (saving) return;
    if (!draft.title.trim()) {
      setError("Title is required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave(draft);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the contact section.");
      setSaving(false);
    }
  }

  return (
    <FormCloseGuard baseline={baseline} value={draft} onClose={onClose}>
      <PrivacyModal
        titleId="privacy-support-modal"
        title={tx("Edit contact")}
        description={tx("Leave a button label empty to hide that button.")}
        saving={saving}
        onClose={onClose}
        onSave={save}
      >
        <ActiveStatusField
          checked={draft.isActive}
          onChange={(isActive) => setDraft({ ...draft, isActive })}
        />
        <Labeled
          id={`${formId}-nav`}
          label={tx("Sidebar label")}
          value={draft.navLabel}
          onChange={(navLabel) => setDraft({ ...draft, navLabel })}
        />
        <PrivacyIconPicker value={draft.icon} onChange={(icon) => setDraft({ ...draft, icon })} />
        <Labeled
          id={`${formId}-title`}
          label={tx("Title")}
          required
          value={draft.title}
          invalid={Boolean(error) && !draft.title.trim()}
          onChange={(title) => {
            setDraft({ ...draft, title });
            setError("");
          }}
        />
        <Labeled
          id={`${formId}-subtitle`}
          label={tx("Subtitle")}
          value={draft.subtitle}
          multiline
          onChange={(subtitle) => setDraft({ ...draft, subtitle })}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Labeled
            id={`${formId}-email`}
            label={tx("Email")}
            value={draft.email}
            onChange={(email) => setDraft({ ...draft, email })}
          />
          <Labeled
            id={`${formId}-phone`}
            label={tx("Phone")}
            value={draft.phone}
            onChange={(phone) => setDraft({ ...draft, phone })}
          />
          <Labeled
            id={`${formId}-primary`}
            label={tx("Primary button label")}
            value={draft.primaryLabel}
            onChange={(primaryLabel) => setDraft({ ...draft, primaryLabel })}
          />
          <Labeled
            id={`${formId}-primary-href`}
            label={tx("Primary button link")}
            value={draft.primaryHref}
            onChange={(primaryHref) => setDraft({ ...draft, primaryHref })}
          />
          <Labeled
            id={`${formId}-secondary`}
            label={tx("WhatsApp label")}
            value={draft.secondaryLabel}
            onChange={(secondaryLabel) => setDraft({ ...draft, secondaryLabel })}
          />
          <Labeled
            id={`${formId}-secondary-href`}
            label={tx("WhatsApp link")}
            value={draft.secondaryHref}
            onChange={(secondaryHref) => setDraft({ ...draft, secondaryHref })}
          />
        </div>
        <FormError message={error} />
      </PrivacyModal>
    </FormCloseGuard>
  );
}
