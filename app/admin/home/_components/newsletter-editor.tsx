"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  blankNewsletterDraft,
  createNewsletterPerk,
  deleteNewsletterPerk,
  getNewsletterSection,
  reorderNewsletterPerks,
  updateNewsletterCopy,
  updateNewsletterPerk,
  type NewsletterDraft,
  type NewsletterPerk,
  type NewsletterSection,
} from "@/lib/mart-api/newsletter";
import { MartApiError } from "@/lib/mart-api/products";
import { isContentActive } from "@/lib/mart-mock/visibility";
import { cn } from "@/lib/utils";

import { AdminFormModal } from "../../_components/admin-form-modal";
import {
  ActiveStatusField,
  adminButtonClass,
  adminFieldClass,
  FieldError,
  FieldLabel,
} from "../../_components/admin-ui";
import { useAdminNotify, useConfirmDelete } from "../../_components/confirm-delete";
import { FormCloseGuard } from "../../_components/form-close-guard";
import { HomeCmsHeader } from "./home-cms-header";
import { SectionCopyForm } from "./section-copy-form";
import { useI18n } from "@/lib/i18n/provider";

const ICONS: { name: string; label: string }[] = [
  { name: "payments", label: "Payments" },
  { name: "local_shipping", label: "Delivery" },
  { name: "assignment_return", label: "Returns" },
  { name: "verified", label: "Verified" },
  { name: "local_offer", label: "Offer" },
  { name: "campaign", label: "Campaign" },
  { name: "shield", label: "Shield" },
  { name: "support_agent", label: "Support" },
  { name: "schedule", label: "Schedule" },
];

type Draft = NewsletterDraft;

function draftFromPerk(perk: NewsletterPerk): Draft {
  return { icon: perk.icon, label: perk.label, isActive: perk.isActive };
}

function iconChoices(current: string) {
  if (ICONS.some((icon) => icon.name === current)) return ICONS;
  return [{ name: current, label: current }, ...ICONS];
}

export function HomeNewsletter() {
  const { tx } = useI18n();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const selected = params.get("edit");
  const creating = selected === "new";
  const [section, setSection] = useState<NewsletterSection | null>(null);
  const [loadError, setLoadError] = useState("");
  const [savedId, setSavedId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const confirmDelete = useConfirmDelete();
  const notify = useAdminNotify();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const focusId = useRef<string | null>(null);

  const perks = section?.perks ?? [];
  const visible = perks.filter(isContentActive);
  const opened =
    selected && selected !== "new"
      ? (perks.find((perk) => perk.id === selected) ?? null)
      : null;

  useEffect(() => {
    let cancelled = false;
    getNewsletterSection()
      .then((next) => {
        if (!cancelled) setSection(next);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          error instanceof MartApiError ? error.message : "Could not load the newsletter.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (selected || !focusId.current) return;
    const id = focusId.current;
    focusId.current = null;
    document.getElementById(`newsletter-${id}`)?.focus();
  }, [selected]);

  function setEdit(id: string | null) {
    const next = new URLSearchParams(window.location.search);
    if (id) next.set("edit", id);
    else next.delete("edit");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function highlightSaved(id: string) {
    setSavedId(id);
    window.setTimeout(() => setSavedId(null), 1600);
  }

  async function saveCopy(next: {
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    placeholder?: string;
    cta?: string;
    success?: string;
  }) {
    if (!section) return;
    setSection(
      await updateNewsletterCopy({
        eyebrow: next.eyebrow ?? "",
        title: next.title ?? "",
        subtitle: next.subtitle ?? "",
        placeholder: next.placeholder ?? "",
        cta: next.cta ?? "",
        success: next.success ?? "",
      }),
    );
  }

  async function commit(draft: Draft) {
    if (!section) return;
    if (creating) {
      const perk = await createNewsletterPerk(draft);
      setSection((current) =>
        current ? { ...current, perks: [...current.perks, perk] } : current,
      );
      highlightSaved(perk.id);
      focusId.current = perk.id;
      notify("Perk added", "ok");
    } else if (selected) {
      const perk = await updateNewsletterPerk(selected, draft);
      setSection((current) =>
        current
          ? {
              ...current,
              perks: current.perks.map((entry) => (entry.id === selected ? perk : entry)),
            }
          : current,
      );
      highlightSaved(selected);
      focusId.current = selected;
      notify("Perk saved", "ok");
    }
    setEdit(null);
  }

  async function toggleActive(perk: NewsletterPerk) {
    if (!section || togglingId) return;
    setTogglingId(perk.id);
    setLoadError("");
    const nextActive = !isContentActive(perk);
    try {
      const updated = await updateNewsletterPerk(perk.id, {
        ...draftFromPerk(perk),
        isActive: nextActive,
      });
      setSection((current) =>
        current
          ? {
              ...current,
              perks: current.perks.map((entry) => (entry.id === perk.id ? updated : entry)),
            }
          : current,
      );
      notify(nextActive ? "Perk visible on storefront" : "Perk hidden", "ok");
    } catch (error) {
      const message =
        error instanceof MartApiError ? error.message : "Could not update perk visibility.";
      setLoadError(message);
      notify(message, "error");
    } finally {
      setTogglingId(null);
    }
  }

  function remove(id: string) {
    if (!section) return;
    setLoadError("");
    void confirmDelete({
      title: "Delete this perk?",
      description: "It will be removed from the newsletter section. This cannot be undone.",
      successMessage: "Perk removed",
      errorMessage: "Could not remove the perk.",
      onConfirm: async () => {
        await deleteNewsletterPerk(id);
        setSection((current) =>
          current ? { ...current, perks: current.perks.filter((perk) => perk.id !== id) } : current,
        );
        if (selected === id) setEdit(null);
      },
    });
  }

  async function applyOrder(ids: string[]) {
    setLoadError("");
    try {
      setSection(await reorderNewsletterPerks(ids));
    } catch (error) {
      setLoadError(error instanceof MartApiError ? error.message : "Could not reorder the perks.");
    }
  }

  function move(id: string, direction: -1 | 1) {
    const index = perks.findIndex((perk) => perk.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= perks.length) return;
    const next = [...perks];
    const [perk] = next.splice(index, 1);
    if (!perk) return;
    next.splice(target, 0, perk);
    void applyOrder(next.map((entry) => entry.id));
  }

  function dropOn(targetId: string) {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const next = [...perks];
    const from = next.findIndex((perk) => perk.id === dragId);
    const to = next.findIndex((perk) => perk.id === targetId);
    setDragId(null);
    setOverId(null);
    if (from < 0 || to < 0) return;
    const [perk] = next.splice(from, 1);
    if (!perk) return;
    next.splice(to, 0, perk);
    void applyOrder(next.map((entry) => entry.id));
  }

  const missing = Boolean(section && selected && selected !== "new" && !opened);
  const hiddenCount = perks.length - visible.length;

  return (
    <div className="min-w-0 space-y-4">
      <HomeCmsHeader
        title={tx("Newsletter")}
        description={tx("Manage the subscribe banner text and perks shown at the bottom of the home page.")}
        sectionId="newsletter"
        extra={
          <button
            type="button"
            onClick={() => setEdit("new")}
            className={adminButtonClass.primary}
          >
            <MaterialIcon name="add" className="text-[18px]" />
            {tx("Add perk")}
          </button>
        }
      />

      {loadError ? (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {loadError}
        </p>
      ) : null}

      {missing ? (
        <p className="rounded-2xl bg-white px-4 py-3 text-sm text-neutral-600 ring-1 ring-neutral-200/90">
          {tx("This perk is no longer here.")}{" "}
          <button type="button" onClick={() => setEdit(null)} className="font-medium text-primary">
            {tx("Close")}
          </button>
        </p>
      ) : null}

      {!section ? (
        loadError ? null : (
          <div className="h-44 animate-pulse rounded-2xl bg-white ring-1 ring-neutral-200/90" />
        )
      ) : (
        <>
          {/* Compact Subscribe Banner Summary + Collapsible Copy Editor */}
          <section
            aria-labelledby="newsletter-copy-heading"
            className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-neutral-200/90"
          >
            <div className="flex flex-col gap-3 border-b border-neutral-100 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="newsletter-copy-heading" className="truncate text-base font-semibold text-neutral-950">
                    {section.title || tx("Newsletter banner")}
                  </h2>
                  {section.eyebrow ? (
                    <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium text-neutral-600">
                      {section.eyebrow}
                    </span>
                  ) : null}
                </div>
                {section.subtitle ? (
                  <p className="mt-0.5 truncate text-xs text-neutral-500">{section.subtitle}</p>
                ) : null}
              </div>

              <button
                type="button"
                aria-expanded={copyOpen}
                onClick={() => setCopyOpen((open) => !open)}
                className={cn(
                  adminButtonClass.secondary,
                  "h-8 shrink-0 px-3 text-xs",
                  copyOpen && "bg-neutral-100 text-neutral-950",
                )}
              >
                <MaterialIcon name="tune" className="text-[16px]" />
                {tx("Banner copy")}
              </button>
            </div>

            {/* Sleek Compact Preview Strip */}
            <div className="px-4 py-3.5 sm:px-5">
              <div className="flex flex-col gap-3 rounded-xl bg-[#062f2c] px-4 py-4 text-white sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">
                    {section.title || tx("Newsletter title")}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-xs text-white/70">
                    {section.subtitle || tx("Subtitle")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="hidden rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-white/60 md:inline-block">
                    {section.placeholder || tx("Email address")}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-warm-gold px-3 py-1.5 text-xs font-semibold text-on-surface">
                    {section.cta || tx("Subscribe")}
                    <MaterialIcon name="arrow_forward" className="text-[14px]" />
                  </span>
                </div>
              </div>
            </div>

            {/* Collapsible Copy Form */}
            {copyOpen ? (
              <div className="border-t border-neutral-100 bg-[#fafbfc] px-4 py-4 sm:px-5">
                <SectionCopyForm
                  values={{
                    eyebrow: section.eyebrow,
                    title: section.title,
                    subtitle: section.subtitle,
                    placeholder: section.placeholder,
                    cta: section.cta,
                    success: section.success,
                  }}
                  fields={[
                    { name: "eyebrow", label: "Eyebrow" },
                    { name: "title", label: "Title" },
                    { name: "subtitle", label: "Subtitle", multiline: true, rows: 2, wide: true },
                    { name: "placeholder", label: "Email placeholder" },
                    { name: "cta", label: "Button label" },
                    { name: "success", label: "Success message", wide: true },
                  ]}
                  saveLabel="Save copy"
                  onSave={saveCopy}
                />
              </div>
            ) : null}
          </section>

          {/* Compact Perks Card */}
          <section
            className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-neutral-200/90"
            aria-labelledby="newsletter-list-heading"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <h2 id="newsletter-list-heading" className="text-sm font-semibold text-neutral-950">
                  {tx("Perks")}
                </h2>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                  {perks.length === 1 ? tx("1 perk") : `${perks.length} perks`}
                </span>
                {hiddenCount > 0 ? (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                    {hiddenCount} {tx("hidden")}
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-neutral-500">{tx("Shown beneath the subscribe form.")}</p>
            </div>

            {perks.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <span className="mx-auto grid size-10 place-items-center rounded-xl bg-neutral-100 text-neutral-400">
                  <MaterialIcon name="local_offer" className="text-[20px]" />
                </span>
                <p className="mt-2.5 text-sm font-semibold text-neutral-950">{tx("No perks yet")}</p>
                <p className="mx-auto mt-1 max-w-sm text-xs text-neutral-500">
                  {tx("Add short highlights that appear under the newsletter form.")}
                </p>
                <button
                  type="button"
                  onClick={() => setEdit("new")}
                  className={cn(adminButtonClass.primary, "mt-4 h-9 px-3.5 text-xs")}
                >
                  <MaterialIcon name="add" className="text-[17px]" />
                  {tx("Add perk")}
                </button>
              </div>
            ) : (
              <ol className="divide-y divide-neutral-100">
                {perks.map((perk, index) => {
                  const active = isContentActive(perk);
                  return (
                    <li
                      key={perk.id}
                      onDragOver={(event) => {
                        event.preventDefault();
                        setOverId(perk.id);
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        dropOn(perk.id);
                      }}
                      className={cn(
                        "transition-colors hover:bg-neutral-50/70",
                        selected === perk.id && "bg-primary/[0.04]",
                        savedId === perk.id && "bg-emerald-50/70",
                        overId === perk.id && dragId && dragId !== perk.id && "bg-primary/10",
                        dragId === perk.id && "opacity-50",
                      )}
                    >
                      <div className="flex items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-4">
                        <button
                          type="button"
                          draggable
                          aria-label={`Drag to reorder ${perk.label || "perk"}`}
                          onDragStart={(event) => {
                            event.dataTransfer.setData("text/plain", perk.id);
                            event.dataTransfer.effectAllowed = "move";
                            setDragId(perk.id);
                          }}
                          onDragEnd={() => {
                            setDragId(null);
                            setOverId(null);
                          }}
                          className="grid size-7 shrink-0 cursor-grab place-items-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 active:cursor-grabbing"
                        >
                          <MaterialIcon name="drag_indicator" className="text-[18px]" />
                        </button>

                        <span className="w-5 shrink-0 text-right text-xs font-medium tabular-nums text-neutral-400">
                          {index + 1}
                        </span>

                        <button
                          id={`newsletter-${perk.id}`}
                          type="button"
                          onClick={() => setEdit(perk.id)}
                          className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                        >
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#062f2c]/10 text-[#062f2c]">
                            <MaterialIcon name={perk.icon || "notes"} className="text-[19px]" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate text-sm font-medium text-neutral-950">
                                {perk.label || tx("Untitled perk")}
                              </span>
                              {!active ? (
                                <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-500">
                                  {tx("Hidden")}
                                </span>
                              ) : null}
                            </span>
                            <span className="mt-0.5 block text-xs text-neutral-500">
                              {ICONS.find((icon) => icon.name === perk.icon)?.label ?? perk.icon}
                            </span>
                          </span>
                        </button>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={active}
                            disabled={togglingId === perk.id}
                            title={active ? "Visible — click to hide" : "Hidden — click to show"}
                            aria-label={
                              active
                                ? `Hide ${perk.label || "perk"}`
                                : `Show ${perk.label || "perk"}`
                            }
                            onClick={() => void toggleActive(perk)}
                            className="mr-1 inline-flex cursor-pointer items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 disabled:opacity-40"
                          >
                            <span
                              className={cn(
                                "relative h-5 w-9 shrink-0 rounded-full transition-colors",
                                active ? "bg-emerald-500" : "bg-neutral-300",
                              )}
                            >
                              <span
                                className={cn(
                                  "absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-all",
                                  active ? "left-4" : "left-0.5",
                                )}
                              />
                            </span>
                          </button>
                          <IconButton
                            label={tx("Move up")}
                            icon="arrow_upward"
                            disabled={index === 0}
                            onClick={() => move(perk.id, -1)}
                          />
                          <IconButton
                            label={tx("Move down")}
                            icon="arrow_downward"
                            disabled={index === perks.length - 1}
                            onClick={() => move(perk.id, 1)}
                          />
                          <IconButton
                            label={`Edit ${perk.label || "perk"}`}
                            icon="edit"
                            onClick={() => setEdit(perk.id)}
                          />
                          <IconButton
                            label={tx("Remove perk")}
                            icon="delete"
                            danger
                            onClick={() => remove(perk.id)}
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {selected === "new" || opened ? (
            <PerkDrawer
              key={selected}
              creating={creating}
              initial={opened ? draftFromPerk(opened) : blankNewsletterDraft()}
              onClose={() => setEdit(null)}
              onSave={commit}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

function PerkDrawer({
  creating,
  initial,
  onClose,
  onSave,
}: {
  creating: boolean;
  initial: Draft;
  onClose: () => void;
  onSave: (draft: Draft) => Promise<void>;
}) {
  const { tx } = useI18n();
  const [draft, setDraft] = useState(initial);
  const [baseline] = useState(draft);
  const [labelError, setLabelError] = useState("");
  const [saving, setSaving] = useState(false);
  const labelId = useId();

  async function save() {
    if (saving) return;
    if (!draft.label.trim()) {
      setLabelError("Label is required.");
      return;
    }
    setSaving(true);
    setLabelError("");
    try {
      await onSave({ icon: draft.icon, label: draft.label.trim(), isActive: draft.isActive });
    } catch (error) {
      setSaving(false);
      setLabelError(error instanceof MartApiError ? error.message : "Could not save the perk.");
    }
  }

  return (
    <FormCloseGuard baseline={baseline} value={draft} onClose={onClose}>
      <AdminFormModal titleId="newsletter-drawer-title" size="sm">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-100 px-5 py-4">
          <div className="min-w-0">
            <h2 id="newsletter-drawer-title" className="text-base font-semibold text-neutral-950">
              {creating ? tx("Add perk") : tx("Edit perk")}
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              {creating ? tx("Add a short reason to subscribe.") : tx("Update this perk.")}
            </p>
          </div>
          <button
            type="button"
            data-form-dismiss=""
            aria-label={tx("Close")}
            title={tx("Close")}
            onClick={onClose}
            className="grid size-8 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <ActiveStatusField
            checked={draft.isActive !== false}
            onChange={(isActive) => setDraft({ ...draft, isActive })}
          />

          <div>
            <FieldLabel htmlFor={labelId}>
              {tx("Label")} <span className="text-red-700">*</span>
            </FieldLabel>
            <input
              id={labelId}
              autoFocus
              value={draft.label}
              placeholder={tx("New arrivals and exclusive offers")}
              onChange={(event) => {
                setDraft({ ...draft, label: event.target.value });
                setLabelError("");
              }}
              aria-invalid={labelError ? true : undefined}
              aria-describedby={labelError ? `${labelId}-error` : undefined}
              className={cn(adminFieldClass, labelError && "border-red-400")}
            />
            {labelError ? (
              <div id={`${labelId}-error`}>
                <FieldError message={labelError} />
              </div>
            ) : null}
          </div>

          <div>
            <FieldLabel>{tx("Icon")}</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {iconChoices(draft.icon).map((icon) => (
                <button
                  key={icon.name}
                  type="button"
                  aria-pressed={draft.icon === icon.name}
                  aria-label={icon.label}
                  title={icon.label}
                  onClick={() => setDraft({ ...draft, icon: icon.name })}
                  className={cn(
                    "grid size-9 place-items-center rounded-lg ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                    draft.icon === icon.name
                      ? "bg-primary/10 text-primary ring-primary/40"
                      : "bg-white text-neutral-600 ring-neutral-200 hover:bg-neutral-50",
                  )}
                >
                  <MaterialIcon name={icon.name} className="text-[19px]" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-neutral-100 px-5 py-3">
          <button
            type="button"
            data-form-dismiss=""
            onClick={onClose}
            className={adminButtonClass.secondary}
          >
            {tx("Cancel")}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className={adminButtonClass.primary}
          >
            {saving ? tx("Saving…") : creating ? tx("Save perk") : tx("Save changes")}
          </button>
        </div>
      </AdminFormModal>
    </FormCloseGuard>
  );
}

function IconButton({
  label,
  icon,
  onClick,
  danger,
  disabled,
}: {
  label: string;
  icon: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid size-8 place-items-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-30",
        danger && "hover:bg-red-50 hover:text-red-600",
      )}
    >
      <MaterialIcon name={icon} className="text-[18px]" />
    </button>
  );
}
