"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";

import {
  getPrivacyUsage,
  savePrivacyUsage,
  type PrivacyBadge,
  type PrivacyUsage,
  type PrivacyUseItem,
} from "@/lib/mart-api/privacy-usage";
import { blankBadge, blankUseItem, moveList } from "@/lib/mart-mock/privacy-sections";
import { cn } from "@/lib/utils";

import { ActiveStatusField } from "../../../_components/admin-ui";
import { FormCloseGuard } from "../../../_components/form-close-guard";
import {
  AddButton,
  FormError,
  ItemToolbar,
  Labeled,
  PrivacyHeader,
  PrivacyIconPicker,
  PrivacyModal,
  PrivacyPanel,
  setPrivacyQuery,
  usePrivacyNav,
  useReturnFocus,
  VisibilitySwitch,
} from "./privacy-shared";
import { useI18n } from "@/lib/i18n/provider";

type Draft = {
  isActive: boolean;
  icon: string;
  navLabel: string;
  heading: string;
  intro: string;
  items: PrivacyUseItem[];
  protectionActive: boolean;
  protectionIcon: string;
  protectionTitle: string;
  protectionBody: string;
  badges: PrivacyBadge[];
};

function draftFrom(block: PrivacyUsage): Draft {
  return {
    isActive: block.isActive !== false,
    icon: block.icon || "query_stats",
    navLabel: block.navLabel,
    heading: block.heading,
    intro: block.intro,
    items: block.items.map((item) => ({
      ...item,
      isActive: item.isActive !== false,
    })),
    protectionActive: block.protection.isActive !== false,
    protectionIcon: block.protection.icon || "verified_user",
    protectionTitle: block.protection.title,
    protectionBody: block.protection.body,
    badges: block.protection.badges.map((item) => ({
      ...item,
      isActive: item.isActive !== false,
    })),
  };
}

export function PrivacyUsageEditor() {
  const { tx } = useI18n();
  const [usage, setUsage] = useState<PrivacyUsage | null>(null);
  const [loadError, setLoadError] = useState("");
  const params = useSearchParams();
  const { pathname, router } = usePrivacyNav();
  const editing = params.get("edit") === "usage";
  const [notice, setNotice] = useState("");
  const { focusEdit, markReturn } = useReturnFocus(editing);

  useEffect(() => {
    let active = true;
    getPrivacyUsage()
      .then((next) => {
        if (active) setUsage(next);
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : "Could not load the use section.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function setEditing(open: boolean) {
    if (!open) markReturn();
    setPrivacyQuery(router, pathname, open, "usage");
  }

  async function save(draft: Draft) {
    const saved = await savePrivacyUsage({
      isActive: draft.isActive,
      icon: draft.icon,
      navLabel: draft.navLabel.trim(),
      heading: draft.heading.trim(),
      intro: draft.intro.trim(),
      items: draft.items.map((item) => ({
        id: item.id,
        title: item.title.trim(),
        description: item.description.trim(),
        isActive: item.isActive !== false,
      })),
      protection: {
        isActive: draft.protectionActive,
        icon: draft.protectionIcon,
        title: draft.protectionTitle.trim(),
        body: draft.protectionBody.trim(),
        badges: draft.badges.map((item) => ({
          id: item.id,
          icon: item.icon,
          label: item.label.trim(),
          isActive: item.isActive !== false,
        })),
      },
    });
    setUsage(saved);
    setNotice("Saved.");
    window.setTimeout(() => setNotice(""), 1600);
    setEditing(false);
  }

  if (!usage) {
    return (
      <div className="min-w-0 space-y-4">
        <PrivacyHeader
          sectionId="usage"
          title={tx("Use")}
          description={tx("How data is used and protected.")}
          editLabel="Edit use"
          onEdit={() => setEditing(true)}
          editRef={focusEdit}
        />
        <p className="text-sm text-neutral-600">{loadError || tx("Loading the use section…")}</p>
      </div>
    );
  }

  const empty =
    !usage.heading.trim() &&
    !usage.intro.trim() &&
    usage.items.length === 0 &&
    !usage.protection.title.trim() &&
    !usage.protection.body.trim() &&
    usage.protection.badges.length === 0;

  return (
    <div className="min-w-0 space-y-4">
      <PrivacyHeader
        sectionId="usage"
        title={tx("Use")}
        description={tx("How data is used and protected.")}
        editLabel="Edit use"
        onEdit={() => setEditing(true)}
        editRef={focusEdit}
      />
      {notice ? (
        <p role="status" className="text-sm font-medium text-emerald-800">
          {notice} {tx("This section is up to date.")}
        </p>
      ) : null}
      <PrivacyPanel
        headingId="privacy-usage-card"
        title={tx("Use")}
        description={
          usage.isActive === false ? "Hidden on the privacy page." : "Uses, then the protection note."
        }
        active={usage.isActive !== false}
      >
        {empty ? (
          <div className="rounded-2xl bg-white px-4 py-12 text-center ring-1 ring-neutral-200/90">
            <p className="text-sm font-semibold text-neutral-950">{tx("No use copy yet")}</p>
            <p className="mt-1 text-sm text-neutral-600">{tx("Add a heading, uses, and a protection note.")}</p>
          </div>
        ) : (
          <>
            <p className="text-sm font-semibold text-neutral-950">
              {usage.heading.trim() || tx("Heading")}
            </p>
            <ul className="mt-3 space-y-2">
              {usage.items.map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    "rounded-xl bg-white px-3 py-2.5 text-sm ring-1 ring-neutral-200",
                    item.isActive === false && "opacity-50",
                  )}
                >
                  {item.title || tx("Use")}
                  {item.isActive === false ? " · Hidden" : ""}
                </li>
              ))}
            </ul>
          </>
        )}
      </PrivacyPanel>
      {editing ? <UsageForm block={usage} onClose={() => setEditing(false)} onSave={save} /> : null}
    </div>
  );
}

function UsageForm({
  block,
  onClose,
  onSave,
}: {
  block: PrivacyUsage;
  onClose: () => void;
  onSave: (draft: Draft) => Promise<void>;
}) {
  const { tx } = useI18n();
  const initial = draftFrom(block);
  const [draft, setDraft] = useState(initial);
  const [baseline] = useState(initial);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const formId = useId();

  async function save() {
    if (saving) return;
    if (!draft.heading.trim()) {
      setError("Heading is required.");
      return;
    }
    if (draft.items.length > 12) {
      setError("You can add up to 12 uses.");
      return;
    }
    if (draft.badges.length > 12) {
      setError("You can add up to 12 badges.");
      return;
    }
    if (
      draft.items.some((item) => !item.title.trim()) ||
      draft.badges.some((item) => !item.label.trim())
    ) {
      setError("Fill in every use and badge, or remove the empty ones.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave(draft);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the use section.");
      setSaving(false);
    }
  }

  return (
    <FormCloseGuard baseline={baseline} value={draft} onClose={onClose}>
      <PrivacyModal
        titleId="privacy-usage-modal"
        title={tx("Edit use")}
        description={tx("How information is used, and the protection note.")}
        size="lg"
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
          id={`${formId}-heading`}
          label={tx("Heading")}
          required
          value={draft.heading}
          invalid={Boolean(error) && !draft.heading.trim()}
          onChange={(heading) => {
            setDraft({ ...draft, heading });
            setError("");
          }}
        />
        <Labeled
          id={`${formId}-intro`}
          label={tx("Intro")}
          value={draft.intro}
          multiline
          onChange={(intro) => setDraft({ ...draft, intro })}
        />
        <section className="space-y-3 border-t border-neutral-100 pt-5">
          <h3 className="text-sm font-semibold text-neutral-950">{tx("Uses")}</h3>
          {draft.items.map((item, index) => (
            <div key={item.id} className="rounded-2xl bg-admin-canvas p-3">
              <ItemToolbar
                index={index}
                total={draft.items.length}
                noun="Use"
                onMove={(direction) =>
                  setDraft((current) => ({
                    ...current,
                    items: moveList(current.items, index, direction),
                  }))
                }
                onRemove={() =>
                  setDraft((current) => ({
                    ...current,
                    items: current.items.filter((row) => row.id !== item.id),
                  }))
                }
              />
              <div className="space-y-3">
                <Labeled
                  id={`${formId}-title-${item.id}`}
                  label={tx("Title")}
                  required
                  value={item.title}
                  onChange={(title) => {
                    setDraft((current) => ({
                      ...current,
                      items: current.items.map((row) =>
                        row.id === item.id ? { ...row, title } : row,
                      ),
                    }));
                    setError("");
                  }}
                />
                <Labeled
                  id={`${formId}-body-${item.id}`}
                  label={tx("Description")}
                  value={item.description}
                  multiline
                  onChange={(description) =>
                    setDraft((current) => ({
                      ...current,
                      items: current.items.map((row) =>
                        row.id === item.id ? { ...row, description } : row,
                      ),
                    }))
                  }
                />
              </div>
              <VisibilitySwitch
                checked={item.isActive !== false}
                label={
                  item.isActive !== false ? `Hide use ${index + 1}` : `Show use ${index + 1}`
                }
                onChange={(isActive) =>
                  setDraft((current) => ({
                    ...current,
                    items: current.items.map((row) =>
                      row.id === item.id ? { ...row, isActive } : row,
                    ),
                  }))
                }
              />
            </div>
          ))}
          <AddButton
            label={tx("Add use")}
            onClick={() =>
              setDraft((current) => ({
                ...current,
                items: [...current.items, { ...blankUseItem(), isActive: true }],
              }))
            }
          />
        </section>
        <section className="space-y-3 border-t border-neutral-100 pt-5">
          <h3 className="text-sm font-semibold text-neutral-950">{tx("Protection")}</h3>
          <PrivacyIconPicker
            value={draft.protectionIcon}
            onChange={(protectionIcon) => setDraft({ ...draft, protectionIcon })}
          />
          <Labeled
            id={`${formId}-protect-title`}
            label={tx("Title")}
            value={draft.protectionTitle}
            onChange={(protectionTitle) => setDraft({ ...draft, protectionTitle })}
          />
          <Labeled
            id={`${formId}-protect-body`}
            label={tx("Body")}
            value={draft.protectionBody}
            multiline
            onChange={(protectionBody) => setDraft({ ...draft, protectionBody })}
          />
          <VisibilitySwitch
            checked={draft.protectionActive}
            label={draft.protectionActive ? "Hide protection" : "Show protection"}
            onChange={(protectionActive) => setDraft({ ...draft, protectionActive })}
          />
          {draft.badges.map((badge, index) => (
            <div key={badge.id} className="rounded-2xl bg-admin-canvas p-3">
              <ItemToolbar
                index={index}
                total={draft.badges.length}
                noun="Badge"
                onMove={(direction) =>
                  setDraft((current) => ({
                    ...current,
                    badges: moveList(current.badges, index, direction),
                  }))
                }
                onRemove={() =>
                  setDraft((current) => ({
                    ...current,
                    badges: current.badges.filter((row) => row.id !== badge.id),
                  }))
                }
              />
              <div className="space-y-3">
                <PrivacyIconPicker
                  value={badge.icon}
                  onChange={(icon) =>
                    setDraft((current) => ({
                      ...current,
                      badges: current.badges.map((row) =>
                        row.id === badge.id ? { ...row, icon } : row,
                      ),
                    }))
                  }
                />
                <Labeled
                  id={`${formId}-badge-${badge.id}`}
                  label={tx("Label")}
                  required
                  value={badge.label}
                  onChange={(label) => {
                    setDraft((current) => ({
                      ...current,
                      badges: current.badges.map((row) =>
                        row.id === badge.id ? { ...row, label } : row,
                      ),
                    }));
                    setError("");
                  }}
                />
              </div>
              <VisibilitySwitch
                checked={badge.isActive !== false}
                label={
                  badge.isActive !== false
                    ? `Hide badge ${index + 1}`
                    : `Show badge ${index + 1}`
                }
                onChange={(isActive) =>
                  setDraft((current) => ({
                    ...current,
                    badges: current.badges.map((row) =>
                      row.id === badge.id ? { ...row, isActive } : row,
                    ),
                  }))
                }
              />
            </div>
          ))}
          <AddButton
            label={tx("Add badge")}
            onClick={() =>
              setDraft((current) => ({
                ...current,
                badges: [...current.badges, { ...blankBadge(), isActive: true }],
              }))
            }
          />
        </section>
        <FormError message={error} />
      </PrivacyModal>
    </FormCloseGuard>
  );
}
