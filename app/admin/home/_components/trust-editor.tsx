"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  blankTrustDraft,
  createTrustBenefit,
  deleteTrustBenefit,
  listTrustBenefits,
  reorderTrustBenefits,
  updateTrustBenefit,
  type TrustBenefit,
  type TrustDraft,
  type TrustIcon,
} from "@/lib/mart-api/trust";
import { MartApiError } from "@/lib/mart-api/products";
import { cn } from "@/lib/utils";
import { isContentActive } from "@/lib/mart-mock/visibility";

import { AdminFormModal } from "../../_components/admin-form-modal";
import {
  ActiveStatusField,
  adminButtonClass,
  adminFieldClass,
  FieldError,
  FieldLabel,
  VisibilityBadge,
} from "../../_components/admin-ui";
import { FormCloseGuard } from "../../_components/form-close-guard";
import { HomeCmsHeader } from "./home-cms-header";
import { useAdminNotify, useConfirmDelete } from "../../_components/confirm-delete";
import { useI18n } from "@/lib/i18n/provider";

const ICONS: { name: TrustIcon; label: string }[] = [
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

export function TrustBenefits() {
  const { tx } = useI18n();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const selected = params.get("edit");
  const creating = selected === "new";
  const [items, setItems] = useState<TrustBenefit[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [draft, setDraft] = useState<TrustDraft | null>(null);
  const [baseline, setBaseline] = useState<TrustDraft | null>(null);
  const [labelError, setLabelError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const confirmDelete = useConfirmDelete();
  const notify = useAdminNotify();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [resolved, setResolved] = useState<string | null>(null);
  const focusId = useRef<string | null>(null);
  const labelId = useId();

  useEffect(() => {
    let cancelled = false;
    listTrustBenefits()
      .then((next) => {
        if (!cancelled) setItems(next);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(error instanceof MartApiError ? error.message : "Could not load trust benefits.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if ((selected === null || selected === "new" || items) && selected !== openKey) {
    setOpenKey(selected);
    setResolved(selected);
    setLabelError("");
    setFormError("");
    if (!selected) {
      setDraft(null);
      setBaseline(null);
    } else if (selected === "new") {
      const next = blankTrustDraft();
      setDraft(next);
      setBaseline(next);
    } else {
      const item = items?.find((entry) => entry.id === selected);
      const next = item
        ? { icon: item.icon, label: item.label, href: item.href, isActive: item.isActive }
        : null;
      setDraft(next);
      setBaseline(next);
    }
  }

  useEffect(() => {
    if (draft || !focusId.current) return;
    const id = focusId.current;
    focusId.current = null;
    document.getElementById(`trust-${id}`)?.focus();
  }, [draft]);

  function setEdit(id: string | null) {
    const next = new URLSearchParams(window.location.search);
    if (id) next.set("edit", id);
    else next.delete("edit");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }

  async function save() {
    if (!draft || saving || !items) return;
    const label = draft.label.trim();
    if (!label) {
      setLabelError("Label is required.");
      return;
    }
    setSaving(true);
    setFormError("");
    const nextDraft = { ...draft, label, href: draft.href.trim() };
    try {
      if (creating) {
        const created = await createTrustBenefit(nextDraft);
        setItems([...items, created]);
        setSavedId(created.id);
        focusId.current = created.id;
      } else if (selected) {
        const updated = await updateTrustBenefit(selected, nextDraft);
        setItems(items.map((entry) => (entry.id === selected ? updated : entry)));
        setSavedId(selected);
        focusId.current = selected;
      }
      setSaving(false);
      notify(creating ? "Benefit added" : "Benefit updated", "ok");
      window.setTimeout(() => setSavedId(null), 1600);
      setEdit(null);
    } catch (error) {
      setSaving(false);
      setFormError(error instanceof MartApiError ? error.message : "Could not save the benefit.");
    }
  }

  async function toggleActive(item: TrustBenefit) {
    if (!items || busyId) return;
    setLoadError("");
    setBusyId(item.id);
    const nextActive = !item.isActive;
    try {
      const updated = await updateTrustBenefit(item.id, {
        icon: item.icon,
        label: item.label,
        href: item.href,
        isActive: nextActive,
      });
      setItems(items.map((entry) => (entry.id === item.id ? updated : entry)));
      notify(nextActive ? "Benefit is now live" : "Benefit hidden", "ok");
    } catch (error) {
      setLoadError(error instanceof MartApiError ? error.message : "Could not update the benefit.");
    } finally {
      setBusyId(null);
    }
  }

  function remove(id: string) {
    if (!items) return;
    setFormError("");
    void confirmDelete({
      title: "Delete this benefit?",
      description: "It will be removed from the home page. This cannot be undone.",
      successMessage: "Benefit deleted",
      errorMessage: "Could not remove the benefit.",
      onConfirm: async () => {
        await deleteTrustBenefit(id);
        setItems(items.filter((item) => item.id !== id));
        if (selected === id) setEdit(null);
      },
    });
  }

  async function move(id: string, direction: -1 | 1) {
    if (!items || busyId) return;
    setLoadError("");
    const index = items.findIndex((item) => item.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= items.length) return;
    const next = [...items];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(target, 0, item);
    setBusyId(id);
    try {
      setItems(await reorderTrustBenefits(next.map((entry) => entry.id)));
    } catch (error) {
      setLoadError(error instanceof MartApiError ? error.message : "Could not reorder the benefits.");
    } finally {
      setBusyId(null);
    }
  }

  async function dropOn(targetId: string) {
    if (!dragId || dragId === targetId || !items) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const next = [...items];
    const from = next.findIndex((item) => item.id === dragId);
    const to = next.findIndex((item) => item.id === targetId);
    setDragId(null);
    setOverId(null);
    setLoadError("");
    if (from < 0 || to < 0) return;
    const [item] = next.splice(from, 1);
    if (!item) return;
    next.splice(to, 0, item);
    try {
      setItems(await reorderTrustBenefits(next.map((entry) => entry.id)));
    } catch (error) {
      setLoadError(error instanceof MartApiError ? error.message : "Could not reorder the benefits.");
    }
  }

  if (!items && !loadError) {
    return <div className="h-40 animate-pulse rounded-2xl bg-white ring-1 ring-neutral-200/90" />;
  }
  if (!items) {
    return (
      <p className="rounded-2xl bg-white px-4 py-10 text-center text-sm text-red-700 ring-1 ring-red-100">
        {loadError}
      </p>
    );
  }

  const missing = Boolean(
    selected && selected !== "new" && resolved === selected && !draft,
  );
  const visible = items.filter((item) => item.isActive);
  const hiddenCount = items.length - visible.length;

  return (
    <div className="min-w-0 space-y-4">
      <HomeCmsHeader
        title={tx("Trust & Benefits")}
        description={tx("Manage the trust signals and customer benefits displayed on your storefront.")}
        sectionId="trust"
        extra={
          <button
            type="button"
            onClick={() => setEdit("new")}
            className={cn(adminButtonClass.primary, "flex-1 justify-center sm:flex-none")}
          >
            <MaterialIcon name="add" className="text-[18px]" />
            {tx("Add benefit")}
          </button>
        }
      />

      {loadError ? (
        <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700 ring-1 ring-red-100">
          {loadError}
        </p>
      ) : null}
      {missing ? (
        <p className="rounded-2xl bg-white px-4 py-3 text-sm text-neutral-600 ring-1 ring-neutral-200/90">
          {tx("This benefit is no longer here.")}{" "}
          <button
            type="button"
            onClick={() => setEdit(null)}
            className="font-medium text-primary hover:underline"
          >
            {tx("Close")}
          </button>
        </p>
      ) : null}

      {/* Storefront Strip Live Preview */}
      <section
        className="overflow-hidden rounded-2xl bg-[#f5f6f8] ring-1 ring-neutral-200/90"
        aria-labelledby="trust-preview-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 sm:px-5">
          <div>
            <h2
              id="trust-preview-heading"
              className="text-sm font-semibold text-neutral-950"
            >
              {tx("Storefront strip preview")}
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              {tx("Shown under the hero in this order. Tap any benefit to edit it.")}
            </p>
          </div>
          {items.length > 0 ? (
            <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-neutral-600 ring-1 ring-neutral-200/80">
              {visible.length} {tx("live")}{hiddenCount > 0 ? ` · ${hiddenCount} hidden` : ""}
            </span>
          ) : null}
        </div>

        {items.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-white text-neutral-400 ring-1 ring-neutral-200/80">
              <MaterialIcon name="verified" className="text-[22px]" />
            </span>
            <p className="mt-3 text-sm font-semibold text-neutral-950">
              {tx("No benefits yet")}
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-neutral-500">
              {tx("Add benefits such as Cash on Delivery, Nationwide Delivery, or Easy Returns to build customer trust right under your hero banner.")}
            </p>
            <button
              type="button"
              onClick={() => setEdit("new")}
              className={cn(adminButtonClass.primary, "mt-4")}
            >
              <MaterialIcon name="add" className="text-[18px]" />
              {tx("Add benefit")}
            </button>
          </div>
        ) : visible.length === 0 ? (
          <p className="px-5 py-8 text-center text-xs text-neutral-500">
            {tx("All benefits are currently hidden. Turn on at least one below to show the strip on your home page.")}
          </p>
        ) : (
          <div className="p-3.5 sm:p-5">
            <ul
              className={cn(
                "grid gap-2",
                visible.length === 1
                  ? "grid-cols-1"
                  : visible.length === 2
                    ? "grid-cols-1 sm:grid-cols-2"
                    : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
              )}
            >
              {visible.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setEdit(item.id)}
                    className={cn(
                      "flex h-full w-full items-center gap-2.5 rounded-xl border border-neutral-200/90 bg-white px-3.5 py-3 text-left text-xs font-medium text-neutral-800 shadow-2xs transition-all hover:border-primary/40 hover:bg-primary/[0.03] sm:text-sm",
                      selected === item.id && "border-primary bg-primary/[0.05] ring-1 ring-primary/20",
                    )}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                      <MaterialIcon
                        name={item.icon || "verified"}
                        className="text-[19px]"
                      />
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {item.label || tx("Untitled benefit")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Benefits Management List */}
      {items.length > 0 ? (
        <section
          className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-neutral-200/90"
          aria-labelledby="trust-list-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3 sm:px-5">
            <h2
              id="trust-list-heading"
              className="text-sm font-semibold text-neutral-950"
            >
              {items.length === 1 ? tx("1 benefit") : `${items.length} benefits`}
            </h2>
            <p className="hidden text-xs text-neutral-500 sm:block">
              {tx("Drag rows or use arrows to reorder")}
            </p>
          </div>

          <ol className="divide-y divide-neutral-100">
            {items.map((item, index) => {
              const active = isContentActive(item);
              const isBusy = busyId === item.id;
              return (
                <li
                  key={item.id}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setOverId(item.id);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    void dropOn(item.id);
                  }}
                  className={cn(
                    "transition-colors hover:bg-neutral-50/70",
                    selected === item.id && "bg-primary/5",
                    savedId === item.id && "bg-emerald-50/70",
                    overId === item.id &&
                      dragId &&
                      dragId !== item.id &&
                      "bg-primary/10",
                    (dragId === item.id || isBusy) && "opacity-60",
                  )}
                >
                  <div className="flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:gap-3 sm:px-4">
                    {/* Left: Drag + Position + Icon + Copy */}
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <button
                        type="button"
                        draggable
                        aria-label={`Reorder ${item.label || "benefit"}`}
                        onDragStart={(event) => {
                          event.dataTransfer.setData("text/plain", item.id);
                          event.dataTransfer.effectAllowed = "move";
                          setDragId(item.id);
                        }}
                        onDragEnd={() => {
                          setDragId(null);
                          setOverId(null);
                        }}
                        className="hidden size-8 shrink-0 cursor-grab place-items-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:grid"
                      >
                        <MaterialIcon
                          name="drag_indicator"
                          className="text-[18px]"
                        />
                      </button>

                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-neutral-100 text-[11px] font-semibold tabular-nums text-neutral-500">
                        {index + 1}
                      </span>

                      <button
                        id={`trust-${item.id}`}
                        type="button"
                        onClick={() => setEdit(item.id)}
                        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                      >
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-admin-subtle text-primary">
                          <MaterialIcon
                            name={item.icon || "verified"}
                            className="text-[20px]"
                          />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-neutral-950">
                              {item.label || tx("Untitled benefit")}
                            </span>
                            <span className="hidden sm:inline-flex">
                              <VisibilityBadge active={active} />
                            </span>
                          </span>
                          <span className="mt-0.5 block truncate font-mono text-[11px] text-neutral-500">
                            {item.href || "/shipping-returns"}
                          </span>
                        </span>
                      </button>
                    </div>

                    {/* Right: Inline Live Switch + Reorder + Edit + Delete */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100/80 pt-2 pl-8 sm:shrink-0 sm:justify-end sm:border-t-0 sm:pt-0 sm:pl-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={active}
                        disabled={isBusy}
                        title={active ? "Live — click to hide" : "Hidden — click to publish"}
                        aria-label={active ? `Hide ${item.label || "benefit"}` : `Publish ${item.label || "benefit"}`}
                        onClick={() => void toggleActive(item)}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-neutral-100/80 py-1 pr-2.5 pl-1.5 text-xs font-medium transition-colors hover:bg-neutral-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50"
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
                        <span className={cn("text-[11px] font-semibold", active ? "text-emerald-700" : "text-neutral-500")}>
                          {active ? tx("Live") : tx("Hidden")}
                        </span>
                      </button>

                      <div className="flex items-center gap-1">
                        <IconButton
                          label={tx("Move up")}
                          icon="arrow_upward"
                          disabled={isBusy || index === 0}
                          onClick={() => void move(item.id, -1)}
                        />
                        <IconButton
                          label={tx("Move down")}
                          icon="arrow_downward"
                          disabled={isBusy || index === items.length - 1}
                          onClick={() => void move(item.id, 1)}
                        />
                        <button
                          type="button"
                          onClick={() => setEdit(item.id)}
                          aria-label={`Edit ${item.label || "benefit"}`}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-semibold text-neutral-700 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                        >
                          <MaterialIcon name="edit" className="text-[15px]" />
                          <span>{tx("Edit")}</span>
                        </button>
                        <IconButton
                          label={tx("Remove benefit")}
                          icon="delete"
                          danger
                          disabled={isBusy}
                          onClick={() => remove(item.id)}
                        />
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      {/* Create / Edit Modal */}
      {draft && baseline ? (
        <FormCloseGuard baseline={baseline} value={draft} onClose={() => setEdit(null)}>
          <AdminFormModal
            key={selected ?? "closed"}
            titleId="trust-drawer-title"
            size="sm"
          >
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-100 px-4 py-3.5 sm:px-5 sm:py-4">
                <div className="min-w-0">
                  <h2
                    id="trust-drawer-title"
                    className="text-base font-semibold text-neutral-950 sm:text-lg"
                  >
                    {creating ? tx("Add benefit") : tx("Edit benefit")}
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-500 sm:text-sm">
                    {creating
                      ? tx("Add a trust signal for your home page.")
                      : tx("Update this benefit's icon, label, or link.")}
                  </p>
                </div>
                <button
                  type="button"
                  data-form-dismiss=""
                  aria-label={tx("Close")}
                  title={tx("Close")}
                  onClick={() => setEdit(null)}
                  className="grid size-8 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  <MaterialIcon name="close" className="text-[20px]" />
                </button>
              </div>

              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
                {/* Live Mini Preview */}
                <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-[#f5f6f8] px-3.5 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-primary ring-1 ring-neutral-200/80">
                    <MaterialIcon
                      name={draft.icon || "verified"}
                      className="text-[20px]"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-neutral-900">
                      {draft.label.trim() || tx("Benefit label preview")}
                    </p>
                    <p className="truncate font-mono text-[11px] text-neutral-500">
                      {draft.href.trim() || "/shipping-returns"}
                    </p>
                  </div>
                </div>

                <ActiveStatusField
                  checked={draft.isActive}
                  onChange={(isActive) => setDraft({ ...draft, isActive })}
                />

                <div>
                  <FieldLabel>{tx("Choose an icon")}</FieldLabel>
                  <div
                    className="grid grid-cols-3 gap-2"
                    role="group"
                    aria-label={tx("Icon")}
                  >
                    {ICONS.map((icon) => {
                      const active = draft.icon === icon.name;
                      return (
                        <button
                          key={icon.name}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setDraft({ ...draft, icon: icon.name })}
                          className={cn(
                            "flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-center ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                            active
                              ? "bg-primary/10 text-primary ring-primary/40"
                              : "bg-white text-neutral-600 ring-neutral-200 hover:bg-neutral-50 hover:text-neutral-900",
                          )}
                        >
                          <MaterialIcon name={icon.name} className="text-[20px]" />
                          <span className="text-[11px] font-medium leading-none">{tx(icon.label)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <FieldLabel htmlFor={labelId}>
                    {tx("Label")} <span className="text-red-700">*</span>
                  </FieldLabel>
                  <input
                    id={labelId}
                    autoFocus
                    value={draft.label}
                    placeholder={tx("e.g. Cash on delivery")}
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
                  <FieldLabel htmlFor={`${labelId}-href`}>{tx("Link (optional)")}</FieldLabel>
                  <input
                    id={`${labelId}-href`}
                    value={draft.href}
                    onChange={(event) =>
                      setDraft({ ...draft, href: event.target.value })
                    }
                    placeholder="/shipping-returns"
                    className={adminFieldClass}
                  />
                  <p className="mt-1 text-xs text-neutral-500">
                    {tx("Destination when tapped. Leave blank to open")} <span className="font-mono">/shipping-returns</span>.
                  </p>
                </div>

                {formError ? <FieldError message={formError} /> : null}
              </div>

              <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-neutral-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-5">
                <button
                  type="button"
                  data-form-dismiss=""
                  onClick={() => setEdit(null)}
                  className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
                >
                  {tx("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
                >
                  {saving ? tx("Saving…") : creating ? tx("Save benefit") : tx("Save changes")}
                </button>
              </div>
            </form>
          </AdminFormModal>
        </FormCloseGuard>
      ) : null}
    </div>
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
