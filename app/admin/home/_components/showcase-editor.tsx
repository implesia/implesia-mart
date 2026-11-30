"use client";

import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { featuredImage } from "@/lib/mart-api/featured";
import type { FeaturedProduct } from "@/lib/mart-api/featured";
import { MartApiError } from "@/lib/mart-api/products";
import {
  createShowcaseItem,
  createShowcaseRow,
  deleteShowcaseItem,
  deleteShowcaseRow,
  getShowcaseSection,
  reorderShowcaseItems,
  reorderShowcaseRows,
  updateShowcaseItem,
  updateShowcaseRow,
  type ShowcaseItem,
  type ShowcaseRow,
  type ShowcaseSection,
} from "@/lib/mart-api/showcase";
import { TRENDING_ROW_KEY } from "@/lib/mart-api/showcase-trending";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { AdminFormModal } from "../../_components/admin-form-modal";
import { FormCloseGuard } from "../../_components/form-close-guard";
import { adminButtonClass, adminFieldClass, FieldError, FieldLabel } from "../../_components/admin-ui";
import { useAdminNotify, useConfirmDelete } from "../../_components/confirm-delete";
import { HomeCmsHeader } from "./home-cms-header";
import { SectionCopyForm } from "./section-copy-form";
import { useI18n } from "@/lib/i18n/provider";

type RowDraft = {
  /** Single selected product id when editing an existing slot. */
  single: string | null;
  /** Multiple selected product ids when adding new products to a row. */
  multi: string[];
};

const EMPTY_DRAFT: RowDraft = { single: null, multi: [] };

export function ShowcaseRows() {
  const { tx } = useI18n();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [section, setSection] = useState<ShowcaseSection | null>(null);
  const [loadError, setLoadError] = useState("");
  const [openKey, setOpenKey] = useState("");
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});
  const [baselines, setBaselines] = useState<Record<string, RowDraft>>({});
  const [formError, setFormError] = useState<{ key: string; message: string } | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [newSectionOpen, setNewSectionOpen] = useState(false);
  const [newHeading, setNewHeading] = useState("");
  const [newHref, setNewHref] = useState("/products");
  const [newSectionError, setNewSectionError] = useState("");
  const [creatingSection, setCreatingSection] = useState(false);
  const [reorderingRows, setReorderingRows] = useState(false);
  const confirmDelete = useConfirmDelete();
  const notify = useAdminNotify();
  const focusId = useRef<string | null>(null);

  // Trending is shown right under the hero on the website, so it is listed first here too.
  const rows = [...(section?.rows ?? [])].sort(
    (a, b) => Number(b.key === TRENDING_ROW_KEY) - Number(a.key === TRENDING_ROW_KEY),
  );
  const customRows = rows.filter((row) => row.key !== TRENDING_ROW_KEY);
  const selection = rows
    .map((row) => `${row.key}:${params.get(`row-${row.key}`) ?? ""}`)
    .join("|");
  const openRows = rows.filter((row) => params.get(`row-${row.key}`));

  useEffect(() => {
    let cancelled = false;
    getShowcaseSection()
      .then((next) => {
        if (!cancelled) setSection(next);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(error instanceof MartApiError ? error.message : "Could not load the showcase.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (section && selection !== openKey) {
    const next: Record<string, RowDraft> = {};
    for (const row of section.rows) {
      const selected = params.get(`row-${row.key}`);
      if (!selected) {
        next[row.key] = EMPTY_DRAFT;
      } else if (selected === "new") {
        next[row.key] = { single: null, multi: [] };
      } else {
        const currentProductId = row.items.find((item) => item.id === selected)?.productId ?? null;
        next[row.key] = { single: currentProductId, multi: [] };
      }
    }
    setOpenKey(selection);
    setBaselines(next);
    setDrafts(next);
    setFormError(null);
  }

  useEffect(() => {
    if (!focusId.current || openRows.length > 0) return;
    const id = focusId.current;
    focusId.current = null;
    document.getElementById(id)?.focus();
  }, [openRows.length, savedId]);

  function setRowEdit(rowKey: string, id: string | null) {
    const next = new URLSearchParams(window.location.search);
    const key = `row-${rowKey}`;
    if (id) next.set(key, id);
    else next.delete(key);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function highlightSaved(id: string) {
    setSavedId(id);
    window.setTimeout(() => setSavedId(null), 1600);
  }

  function replaceRow(next: ShowcaseSection, key: string) {
    setSection(next);
    return next.rows.find((row) => row.key === key);
  }

  async function saveCopy(row: ShowcaseRow, values: Record<string, string>) {
    setLoadError("");
    const next = await updateShowcaseRow(row.key, {
      heading: values.heading ?? "",
      href: values.href ?? "",
    });
    setSection(next);
  }

  async function handleCreateSection(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const heading = newHeading.trim();
    if (!heading) {
      setNewSectionError("Enter a section heading.");
      return;
    }
    setCreatingSection(true);
    setNewSectionError("");
    try {
      const next = await createShowcaseRow({ heading, href: newHref.trim() });
      setSection(next);
      setNewSectionOpen(false);
      setNewHeading("");
      setNewHref("/products");
      notify(`Section "${heading}" created`, "ok");
    } catch (error) {
      setNewSectionError(
        error instanceof MartApiError ? error.message : "Could not create the section.",
      );
    } finally {
      setCreatingSection(false);
    }
  }

  function handleDeleteSection(row: ShowcaseRow) {
    if (row.key === TRENDING_ROW_KEY) return;
    setLoadError("");
    void confirmDelete({
      title: `Delete "${row.heading || "this section"}"?`,
      description:
        "This removes the section from the home page. Products stay untouched in your catalog.",
      successMessage: "Section deleted",
      errorMessage: "Could not delete the section.",
      onConfirm: async () => {
        const next = await deleteShowcaseRow(row.key);
        setSection(next);
        if (params.get(`row-${row.key}`)) setRowEdit(row.key, null);
      },
    });
  }

  async function moveSection(rowKey: string, direction: -1 | 1) {
    if (reorderingRows || !section) return;
    const orderedCustom = [...customRows];
    const index = orderedCustom.findIndex((entry) => entry.key === rowKey);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= orderedCustom.length) return;
    const [moved] = orderedCustom.splice(index, 1);
    if (!moved) return;
    orderedCustom.splice(target, 0, moved);
    const trending = rows.find((entry) => entry.key === TRENDING_ROW_KEY);
    const nextKeys = [
      ...(trending ? [trending.key] : []),
      ...orderedCustom.map((entry) => entry.key),
    ];
    setReorderingRows(true);
    setLoadError("");
    try {
      setSection(await reorderShowcaseRows(nextKeys));
      notify("Section order updated", "ok");
    } catch (error) {
      setLoadError(
        error instanceof MartApiError ? error.message : "Could not reorder the sections.",
      );
    } finally {
      setReorderingRows(false);
    }
  }

  async function saveItem(row: ShowcaseRow) {
    const draft = drafts[row.key] ?? EMPTY_DRAFT;
    const selected = params.get(`row-${row.key}`);
    if (!selected || savingKey) return;

    if (selected === "new") {
      if (draft.multi.length === 0) {
        setFormError({ key: row.key, message: "Select at least one product to add." });
        return;
      }
      setSavingKey(row.key);
      setFormError(null);
      const createdItems: ShowcaseItem[] = [];
      let failureMessage = "";
      for (const productId of draft.multi) {
        try {
          createdItems.push(await createShowcaseItem(row.key, productId));
        } catch (error) {
          failureMessage =
            error instanceof MartApiError ? error.message : "Could not add one of the products.";
          break;
        }
      }
      if (createdItems.length > 0) {
        setSection((current) =>
          current
            ? {
                ...current,
                rows: current.rows.map((entry) =>
                  entry.key === row.key
                    ? { ...entry, items: [...entry.items, ...createdItems] }
                    : entry,
                ),
              }
            : current,
        );
        const last = createdItems[createdItems.length - 1];
        if (last) {
          highlightSaved(last.id);
          focusId.current = `showcase-${row.key}-${last.id}`;
        }
      }
      setSavingKey(null);
      if (failureMessage) {
        const addedSet = new Set(createdItems.map((item) => item.productId));
        setDrafts((current) => ({
          ...current,
          [row.key]: {
            single: null,
            multi: draft.multi.filter((id) => !addedSet.has(id)),
          },
        }));
        setFormError({ key: row.key, message: failureMessage });
        return;
      }
      notify(
        createdItems.length === 1
          ? "Product added to showcase"
          : `${createdItems.length} products added to showcase`,
        "ok",
      );
      setRowEdit(row.key, null);
      return;
    }

    const productId = draft.single;
    if (!productId) return;
    setSavingKey(row.key);
    setFormError(null);
    try {
      const updated = await updateShowcaseItem(row.key, selected, productId);
      setSection((current) =>
        current
          ? {
              ...current,
              rows: current.rows.map((entry) =>
                entry.key === row.key
                  ? {
                      ...entry,
                      items: entry.items.map((item) => (item.id === selected ? updated : item)),
                    }
                  : entry,
              ),
            }
          : current,
      );
      highlightSaved(selected);
      focusId.current = `showcase-${row.key}-${selected}`;
      setSavingKey(null);
      notify("Showcase product updated", "ok");
      setRowEdit(row.key, null);
    } catch (error) {
      setSavingKey(null);
      setFormError({
        key: row.key,
        message: error instanceof MartApiError ? error.message : "Could not save the product.",
      });
    }
  }

  function remove(row: ShowcaseRow, id: string) {
    setLoadError("");
    void confirmDelete({
      title: "Remove this product from the row?",
      description: "It stays in your catalog. Only this home page spot is removed.",
      successMessage: "Removed from row",
      errorMessage: "Could not remove the product.",
      onConfirm: async () => {
        await deleteShowcaseItem(row.key, id);
        setSection((current) =>
          current
            ? {
                ...current,
                rows: current.rows.map((entry) =>
                  entry.key === row.key
                    ? { ...entry, items: entry.items.filter((item) => item.id !== id) }
                    : entry,
                ),
              }
            : current,
        );
        if (params.get(`row-${row.key}`) === id) setRowEdit(row.key, null);
      },
    });
  }

  async function move(row: ShowcaseRow, id: string, direction: -1 | 1) {
    setLoadError("");
    const index = row.items.findIndex((item) => item.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= row.items.length) return;
    const next = [...row.items];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(target, 0, item);
    try {
      replaceRow(await reorderShowcaseItems(row.key, next.map((entry) => entry.id)), row.key);
    } catch (error) {
      setLoadError(error instanceof MartApiError ? error.message : "Could not reorder the products.");
    }
  }

  async function dropOn(row: ShowcaseRow, targetId: string, dragId: string) {
    if (!dragId || dragId === targetId) return;
    const next = [...row.items];
    const from = next.findIndex((item) => item.id === dragId);
    const to = next.findIndex((item) => item.id === targetId);
    if (from < 0 || to < 0) return;
    const [item] = next.splice(from, 1);
    if (!item) return;
    next.splice(to, 0, item);
    setLoadError("");
    try {
      replaceRow(await reorderShowcaseItems(row.key, next.map((entry) => entry.id)), row.key);
    } catch (error) {
      setLoadError(error instanceof MartApiError ? error.message : "Could not reorder the products.");
    }
  }

  if (!section && !loadError) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-2xl bg-white ring-1 ring-neutral-200/90" />
        <div className="h-36 animate-pulse rounded-2xl bg-white ring-1 ring-neutral-200/90" />
      </div>
    );
  }
  if (!section) {
    return (
      <p className="rounded-2xl bg-white px-4 py-10 text-center text-sm text-red-700 ring-1 ring-red-100">
        {loadError}
      </p>
    );
  }

  return (
    <div className="min-w-0 space-y-5">
      <HomeCmsHeader
        title={tx("Showcase")}
        description={tx("Create and manage dynamic home page product sections (like Hot Deals & Combos) and their display order. Only published products are shown to visitors.")}
        sectionId="showcase"
        extra={
          <button
            type="button"
            onClick={() => {
              setNewHeading("");
              setNewHref("/products");
              setNewSectionError("");
              setNewSectionOpen(true);
            }}
            className={cn(adminButtonClass.primary, "flex-1 justify-center sm:flex-none")}
          >
            <MaterialIcon name="add" className="text-[18px]" />
            {tx("Add section")}
          </button>
        }
      />

      {/* Quick Section Jump Strip (helpful when managing multiple sections) */}
      {rows.length > 2 ? (
        <div
          aria-label={tx("Jump to section")}
          className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
            {tx("Jump:")}
          </span>
          {rows.map((row) => (
            <a
              key={row.key}
              href={`#showcase-section-${row.key}`}
              className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-2.5 text-xs font-medium text-neutral-700 transition-colors hover:border-primary/40 hover:bg-primary/[0.04] hover:text-primary"
            >
              <span className="max-w-[10rem] truncate">{row.heading || tx("Section")}</span>
              <span className="text-[11px] tabular-nums text-neutral-400">{row.items.length}</span>
            </a>
          ))}
        </div>
      ) : null}
      {loadError ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {loadError}
        </p>
      ) : null}

      {rows.map((row) => {
        const isTrending = row.key === TRENDING_ROW_KEY;
        const customIndex = isTrending
          ? -1
          : customRows.findIndex((entry) => entry.key === row.key);
        return (
          <ShowcaseRowCard
            key={row.key}
            row={row}
            savedId={savedId}
            isTrending={isTrending}
            sectionPosition={customIndex >= 0 ? customIndex + 1 : null}
            canMoveUp={!isTrending && customIndex > 0 && !reorderingRows}
            canMoveDown={
              !isTrending &&
              customIndex >= 0 &&
              customIndex < customRows.length - 1 &&
              !reorderingRows
            }
            onMoveSection={(direction) => void moveSection(row.key, direction)}
            onDeleteSection={() => handleDeleteSection(row)}
            onSaveCopy={(values) => saveCopy(row, values)}
            onRemove={(id) => remove(row, id)}
            onMove={(id, direction) => move(row, id, direction)}
            onDrop={(targetId, dragId) => dropOn(row, targetId, dragId)}
            onEdit={(id) => setRowEdit(row.key, id)}
          />
        );
      })}

      {newSectionOpen ? (
        <AdminFormModal titleId="new-showcase-section-title" size="sm">
          <form onSubmit={(event) => void handleCreateSection(event)} className="flex flex-col">
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-100 px-5 py-4">
              <div className="min-w-0">
                <h2
                  id="new-showcase-section-title"
                  className="text-base font-semibold text-neutral-950"
                >
                  {tx("Add home page section")}
                </h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {tx("Appears on the home page right below Trending Products once you add products.")}
                </p>
              </div>
              <button
                type="button"
                aria-label={tx("Close")}
                onClick={() => setNewSectionOpen(false)}
                className="grid size-8 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="space-y-4 px-5 py-4">
              <div>
                <FieldLabel htmlFor="new-section-heading">{tx("Section heading")}</FieldLabel>
                <input
                  id="new-section-heading"
                  type="text"
                  autoFocus
                  required
                  maxLength={120}
                  value={newHeading}
                  onChange={(event) => {
                    setNewHeading(event.target.value);
                    setNewSectionError("");
                  }}
                  placeholder={tx("e.g. Hot Deals & Combos, Eid Special, New Arrivals")}
                  className={adminFieldClass}
                />
              </div>
              <div>
                <FieldLabel htmlFor="new-section-href">{tx("View all link")}</FieldLabel>
                <input
                  id="new-section-href"
                  type="text"
                  maxLength={255}
                  value={newHref}
                  onChange={(event) => {
                    setNewHref(event.target.value);
                    setNewSectionError("");
                  }}
                  placeholder="/products"
                  className={adminFieldClass}
                />
                <p className="mt-1 text-xs text-neutral-500">
                  {tx("Relative path like")} <span className="font-mono">/products?view=new</span> {tx("or")}{" "}
                  <span className="font-mono">/products?category=gadgets</span>.
                </p>
              </div>
              {newSectionError ? <FieldError message={newSectionError} /> : null}
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-neutral-100 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-end sm:px-5">
              <button
                type="button"
                onClick={() => setNewSectionOpen(false)}
                disabled={creatingSection}
                className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={creatingSection}
                className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
              >
                {creatingSection ? tx("Creating…") : tx("Create section")}
              </button>
            </div>
          </form>
        </AdminFormModal>
      ) : null}

      {openRows.length > 0 ? (
        <FormCloseGuard
          baseline={baselines}
          value={drafts}
          onClose={() => {
            for (const row of openRows) setRowEdit(row.key, null);
          }}
        >
          <AdminFormModal titleId="showcase-drawer-title" size="md">
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-100 px-5 py-4">
              <div className="min-w-0">
                <h2 id="showcase-drawer-title" className="text-base font-semibold text-neutral-950">
                  {openRows.length === 1
                    ? params.get(`row-${openRows[0]?.key}`) === "new"
                      ? `Add products to ${openRows[0]?.heading || "row"}`
                      : `Change product in ${openRows[0]?.heading || "row"}`
                    : tx("Edit showcase products")}
                </h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {openRows.length === 1 && params.get(`row-${openRows[0]?.key}`) === "new"
                    ? tx("Search and select one or more published products to pin to this row.")
                    : tx("Choose a published product for this slot.")}
                </p>
              </div>
              <button
                type="button"
                data-form-dismiss=""
                aria-label={tx("Close")}
                title={tx("Close")}
                onClick={() => {
                  for (const row of openRows) setRowEdit(row.key, null);
                }}
                className="grid size-8 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-4">
              {openRows.map((row, index) => (
                <ShowcaseProductPicker
                  key={row.key}
                  row={row}
                  selected={params.get(`row-${row.key}`)}
                  draft={drafts[row.key] ?? EMPTY_DRAFT}
                  autoFocus={index === 0}
                  saving={savingKey === row.key}
                  error={formError?.key === row.key ? formError.message : ""}
                  onDraft={(nextDraft) => {
                    setDrafts((current) => ({ ...current, [row.key]: nextDraft }));
                    setFormError(null);
                  }}
                  onSave={() => void saveItem(row)}
                  onClose={() => setRowEdit(row.key, null)}
                />
              ))}
            </div>
          </AdminFormModal>
        </FormCloseGuard>
      ) : null}
    </div>
  );
}

function ShowcaseRowCard({
  row,
  savedId,
  isTrending,
  sectionPosition,
  canMoveUp,
  canMoveDown,
  onMoveSection,
  onDeleteSection,
  onSaveCopy,
  onRemove,
  onMove,
  onDrop,
  onEdit,
}: {
  row: ShowcaseRow;
  savedId: string | null;
  isTrending: boolean;
  sectionPosition: number | null;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveSection: (direction: -1 | 1) => void;
  onDeleteSection: () => void;
  onSaveCopy: (values: Record<string, string>) => Promise<void>;
  onRemove: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => Promise<void>;
  onDrop: (targetId: string, dragId: string) => Promise<void>;
  onEdit: (id: string | null) => void;
}) {
  const { tx } = useI18n();
  const params = useSearchParams();
  const selected = params.get(`row-${row.key}`);
  const byId = new Map(row.choices.map((item) => [item.id, item]));
  const used = new Set(row.items.map((item) => item.productId));
  const unusedCount = row.choices.filter((item) => !used.has(item.id)).length;
  const hiddenCount = row.items.filter((item) => {
    const product = item.product ?? byId.get(item.productId);
    return product ? !product.published : true;
  }).length;

  const [collapsed, setCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [filterQuery, setFilterQuery] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const needle = filterQuery.trim().toLowerCase();
  const canReorder = !needle;
  const visibleItems = row.items
    .map((item, index) => ({
      item,
      index,
      product: item.product ?? byId.get(item.productId),
    }))
    .filter(({ product }) => {
      if (!needle) return true;
      return (product?.title ?? "").toLowerCase().includes(needle);
    });

  return (
    <section
      id={`showcase-section-${row.key}`}
      aria-labelledby={`showcase-row-${row.key}`}
      className="scroll-mt-4 overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-neutral-200/90"
    >
      {/* Responsive Card Header */}
      <div className="flex flex-col gap-3 border-b border-neutral-100 px-3.5 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-2">
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-label={collapsed ? `Expand ${row.heading || "section"}` : `Collapse ${row.heading || "section"}`}
            title={collapsed ? "Expand section" : "Collapse section"}
            onClick={() => setCollapsed((c) => !c)}
            className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
          >
            <MaterialIcon
              name={collapsed ? "chevron_right" : "expand_more"}
              className="text-[20px]"
            />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h2
                id={`showcase-row-${row.key}`}
                className="truncate text-sm font-semibold text-neutral-950 sm:text-base"
              >
                {row.heading || tx("Category row")}
              </h2>
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-600">
                {isTrending
                  ? tx("Under hero")
                  : sectionPosition != null
                    ? `Section #${sectionPosition}`
                    : tx("Home section")}
              </span>
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                {row.items.length === 1 ? tx("1 product") : `${row.items.length} products`}
              </span>
              {hiddenCount > 0 ? (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                  {hiddenCount} {tx("hidden")}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-xs text-neutral-500">
              {tx("Link:")} <span className="font-mono text-neutral-600">{row.href || "/products"}</span>
            </p>
          </div>
        </div>

        {/* Responsive Actions: Clean 2-row wrap on phone, single row on lg+ */}
        <div className="flex flex-wrap items-center gap-2 pl-9 lg:shrink-0 lg:pl-0">
          <button
            type="button"
            onClick={() => onEdit("new")}
            disabled={unusedCount === 0}
            title={unusedCount === 0 ? "Every published product is already in this row." : undefined}
            className={cn(
              adminButtonClass.primary,
              "h-9 flex-1 justify-center px-3 text-xs sm:flex-none sm:px-3.5",
            )}
          >
            <MaterialIcon name="add" className="text-[17px]" />
            {tx("Add products")}
          </button>
          <button
            type="button"
            aria-expanded={settingsOpen}
            onClick={() => {
              setSettingsOpen((open) => !open);
              if (collapsed) setCollapsed(false);
            }}
            className={cn(
              adminButtonClass.secondary,
              "h-9 flex-1 justify-center px-3 text-xs sm:flex-none",
              settingsOpen && "bg-neutral-100 text-neutral-950",
            )}
          >
            <MaterialIcon name="tune" className="text-[16px]" />
            {tx("Heading &amp; link")}
          </button>

          {!isTrending ? (
            <div className="flex items-center gap-1.5">
              <div className="inline-flex items-center rounded-xl border border-neutral-200 bg-white p-0.5">
                <button
                  type="button"
                  aria-label={`Move ${row.heading || "section"} up`}
                  title={tx("Move section up")}
                  disabled={!canMoveUp}
                  onClick={() => onMoveSection(-1)}
                  className="grid size-8 place-items-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950 disabled:pointer-events-none disabled:opacity-35"
                >
                  <MaterialIcon name="arrow_upward" className="text-[16px]" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${row.heading || "section"} down`}
                  title={tx("Move section down")}
                  disabled={!canMoveDown}
                  onClick={() => onMoveSection(1)}
                  className="grid size-8 place-items-center rounded-lg text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950 disabled:pointer-events-none disabled:opacity-35"
                >
                  <MaterialIcon name="arrow_downward" className="text-[16px]" />
                </button>
              </div>
              <button
                type="button"
                aria-label={`Delete ${row.heading || "section"}`}
                title={tx("Delete section")}
                onClick={onDeleteSection}
                className="grid size-9 place-items-center rounded-xl border border-neutral-200 bg-white text-neutral-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
              >
                <MaterialIcon name="delete_outline" className="text-[18px]" />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {collapsed ? null : (
        <>

      {/* Collapsible Row Heading & Link Settings */}
      {settingsOpen ? (
        <div className="border-b border-neutral-100 bg-[#fafbfc] px-4 py-4 sm:px-5">
          <SectionCopyForm
            values={{ heading: row.heading, href: row.href }}
            fields={[
              { name: "heading", label: "Row heading" },
              { name: "href", label: "View all link" },
            ]}
            saveLabel="Save heading"
            onSave={onSaveCopy}
          />
        </div>
      ) : null}

      {/* Compact Toolbar (Search + List/Grid toggle) */}
      {row.items.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-neutral-100 bg-neutral-50/60 px-4 py-2.5 sm:px-5">
          {row.items.length > 5 ? (
            <label className="relative block w-full sm:w-64">
              <MaterialIcon
                name="search"
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[16px] text-neutral-400"
              />
              <input
                value={filterQuery}
                onChange={(event) => setFilterQuery(event.target.value)}
                placeholder={tx("Filter products in this row…")}
                aria-label={`Filter products in ${row.heading || "this row"}`}
                className="h-8 w-full rounded-lg border border-neutral-200 bg-white pr-7 pl-8 text-xs text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              {filterQuery ? (
                <button
                  type="button"
                  aria-label={tx("Clear filter")}
                  onClick={() => setFilterQuery("")}
                  className="absolute top-1/2 right-1.5 grid size-5 -translate-y-1/2 place-items-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                >
                  <MaterialIcon name="close" className="text-[14px]" />
                </button>
              ) : null}
            </label>
          ) : (
            <p className="text-xs text-neutral-500">
              {tx("Drag rows or use arrows to set the order on the home page.")}
            </p>
          )}

          <div className="ml-auto flex items-center gap-2">
            {!canReorder ? (
              <span className="text-[11px] text-neutral-500">{tx("Clear filter to reorder")}</span>
            ) : null}
            <div
              className="inline-flex rounded-lg bg-neutral-200/70 p-0.5"
              role="group"
              aria-label={tx("Layout view")}
            >
              <button
                type="button"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
                title={tx("Compact list view")}
                className={cn(
                  "inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors",
                  viewMode === "list"
                    ? "bg-white text-neutral-950 shadow-2xs"
                    : "text-neutral-600 hover:text-neutral-900",
                )}
              >
                <MaterialIcon name="view_list" className="text-[16px]" />
                <span className="hidden sm:inline">{tx("List")}</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                title={tx("Compact grid view")}
                className={cn(
                  "inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors",
                  viewMode === "grid"
                    ? "bg-white text-neutral-950 shadow-2xs"
                    : "text-neutral-600 hover:text-neutral-900",
                )}
              >
                <MaterialIcon name="grid_view" className="text-[16px]" />
                <span className="hidden sm:inline">{tx("Grid")}</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Products Body */}
      {row.items.length === 0 ? (
        <div className="px-4 py-10 text-center">
          <span className="mx-auto grid size-10 place-items-center rounded-xl bg-neutral-100 text-neutral-400">
            <MaterialIcon name="inventory_2" className="text-[20px]" />
          </span>
          <p className="mt-2.5 text-sm font-semibold text-neutral-950">{tx("No products in this row yet")}</p>
          <p className="mx-auto mt-1 max-w-sm text-xs text-neutral-500">
            {tx("Add published products to display them in this section on the home page.")}
          </p>
          <button
            type="button"
            onClick={() => onEdit("new")}
            disabled={unusedCount === 0}
            className={cn(adminButtonClass.primary, "mt-4 h-9 px-3.5 text-xs")}
          >
            <MaterialIcon name="add" className="text-[17px]" />
            {tx("Add products")}
          </button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-neutral-500">
          {tx("No products in this row match “")}{filterQuery}”.
        </div>
      ) : viewMode === "grid" ? (
        <ul className="grid grid-cols-1 gap-2.5 p-3.5 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
          {visibleItems.map(({ item, index, product }) => (
            <li
              key={item.id}
              onDragOver={(event) => {
                if (!canReorder) return;
                event.preventDefault();
                setOverId(item.id);
              }}
              onDrop={(event) => {
                if (!canReorder) return;
                event.preventDefault();
                const from = dragId;
                setDragId(null);
                setOverId(null);
                if (from) void onDrop(item.id, from);
              }}
              className={cn(
                "flex flex-col gap-2 rounded-xl border border-neutral-200/80 bg-white p-2.5 transition-colors",
                selected === item.id && "border-primary bg-primary/[0.03]",
                savedId === item.id && "border-emerald-300 bg-emerald-50/70",
                overId === item.id && dragId && dragId !== item.id && "border-primary bg-primary/10",
                dragId === item.id && "opacity-60",
              )}
            >
              <div className="flex items-center gap-2.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-neutral-100 text-[11px] font-semibold tabular-nums text-neutral-500">
                  {index + 1}
                </span>
                <CompactThumb product={product} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-neutral-950">
                    {product?.title || tx("Product unavailable")}
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-500">
                    {product ? <span className="tabular-nums">{formatTaka(product.price)}</span> : null}
                    {product && !product.published ? (
                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                        {tx("Hidden")}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-1 border-t border-neutral-100 pt-1.5">
                <div className="flex items-center gap-0.5">
                  <IconButton
                    label={tx("Move up")}
                    icon="arrow_upward"
                    disabled={!canReorder || index === 0}
                    onClick={() => void onMove(item.id, -1)}
                  />
                  <IconButton
                    label={tx("Move down")}
                    icon="arrow_downward"
                    disabled={!canReorder || index === row.items.length - 1}
                    onClick={() => void onMove(item.id, 1)}
                  />
                </div>
                <div className="flex items-center gap-0.5">
                  <IconButton
                    label={tx("Change product")}
                    icon="swap_horiz"
                    onClick={() => onEdit(item.id)}
                  />
                  <IconButton
                    label={tx("Remove product")}
                    icon="delete"
                    danger
                    onClick={() => onRemove(item.id)}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <ol className="divide-y divide-neutral-100">
          {visibleItems.map(({ item, index, product }) => (
            <li
              key={item.id}
              onDragOver={(event) => {
                if (!canReorder) return;
                event.preventDefault();
                setOverId(item.id);
              }}
              onDrop={(event) => {
                if (!canReorder) return;
                event.preventDefault();
                const from = dragId;
                setDragId(null);
                setOverId(null);
                if (from) void onDrop(item.id, from);
              }}
              className={cn(
                "transition-colors hover:bg-neutral-50/70",
                selected === item.id && "bg-primary/[0.04]",
                savedId === item.id && "bg-emerald-50/70",
                overId === item.id && dragId && dragId !== item.id && "bg-primary/10",
                dragId === item.id && "opacity-50",
              )}
            >
              <div className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:gap-3 sm:px-4">
                <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    draggable={canReorder}
                    disabled={!canReorder}
                    aria-label={`Drag to reorder ${product?.title || "product"}`}
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", item.id);
                      event.dataTransfer.effectAllowed = "move";
                      setDragId(item.id);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverId(null);
                    }}
                    className="hidden size-7 shrink-0 cursor-grab place-items-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-30 sm:grid"
                  >
                    <MaterialIcon name="drag_indicator" className="text-[18px]" />
                  </button>

                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-neutral-100 text-[11px] font-semibold tabular-nums text-neutral-500 sm:size-auto sm:w-5 sm:bg-transparent sm:text-right sm:text-xs sm:text-neutral-400">
                    {index + 1}
                  </span>

                  <button
                    id={`showcase-${row.key}-${item.id}`}
                    type="button"
                    onClick={() => onEdit(item.id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:gap-3"
                  >
                    <CompactThumb product={product} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium text-neutral-950">
                          {product?.title || tx("Product unavailable")}
                        </span>
                        {product && !product.published ? (
                          <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            {tx("Hidden")}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-xs tabular-nums text-neutral-500">
                        {product ? formatTaka(product.price) : tx("Product no longer in catalog")}
                      </span>
                    </span>
                  </button>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-1 border-t border-neutral-100/80 pt-1.5 pl-8 sm:justify-end sm:gap-0.5 sm:border-t-0 sm:pt-0 sm:pl-0">
                  <div className="flex items-center gap-0.5">
                    <IconButton
                      label={tx("Move up")}
                      icon="arrow_upward"
                      disabled={!canReorder || index === 0}
                      onClick={() => void onMove(item.id, -1)}
                    />
                    <IconButton
                      label={tx("Move down")}
                      icon="arrow_downward"
                      disabled={!canReorder || index === row.items.length - 1}
                      onClick={() => void onMove(item.id, 1)}
                    />
                  </div>
                  <div className="flex items-center gap-1 sm:gap-0.5">
                    <button
                      type="button"
                      onClick={() => onEdit(item.id)}
                      aria-label={tx("Change product")}
                      title={tx("Change product")}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-950 sm:size-8 sm:justify-center sm:border-0 sm:bg-transparent sm:px-0 sm:text-neutral-500"
                    >
                      <MaterialIcon name="swap_horiz" className="text-[17px]" />
                      <span className="sm:hidden">{tx("Swap")}</span>
                    </button>
                    <IconButton
                      label={tx("Remove product")}
                      icon="delete"
                      danger
                      onClick={() => onRemove(item.id)}
                    />
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
        </>
      )}
    </section>
  );
}

function ShowcaseProductPicker({
  row,
  selected,
  draft,
  autoFocus,
  saving,
  error,
  onDraft,
  onSave,
  onClose,
}: {
  row: ShowcaseRow;
  selected: string | null;
  draft: RowDraft;
  autoFocus: boolean;
  saving: boolean;
  error: string;
  onDraft: (next: RowDraft) => void;
  onSave: () => void;
  onClose: () => void;
}) {
  const { tx } = useI18n();
  const searchId = useId();
  const [query, setQuery] = useState("");
  const creating = selected === "new";
  const byId = new Map(row.choices.map((item) => [item.id, item]));
  const used = new Set(row.items.map((item) => item.productId));
  const kept = creating ? "" : (row.items.find((item) => item.id === selected)?.productId ?? "");
  const keptItem = creating ? undefined : row.items.find((item) => item.id === selected);
  // A pinned product that was hidden later is not in `choices` (published only); keep it
  // selectable in its own slot so the picker shows the real current product.
  const keptHidden =
    keptItem?.product && !byId.has(keptItem.productId) ? keptItem.product : undefined;
  if (keptHidden) byId.set(keptHidden.id, keptHidden);

  const missing = Boolean(selected && selected !== "new" && draft.single === null);
  const heading = row.heading || "Category row";

  if (missing) {
    return (
      <p className="text-sm text-neutral-600">
        {tx("This product is no longer in")} {heading}.{" "}
        <button type="button" data-form-dismiss="" onClick={onClose} className="font-medium text-primary">
          {tx("Close")}
        </button>
      </p>
    );
  }

  const needle = query.trim().toLowerCase();
  const allOptions = keptHidden ? [keptHidden, ...row.choices] : row.choices;
  const filteredOptions = allOptions.filter((item) => {
    if (creating && used.has(item.id)) return false;
    if (!needle) return true;
    return item.title.toLowerCase().includes(needle);
  });

  const selectedSet = new Set(draft.multi);
  const currentSingle = draft.single ? byId.get(draft.single) : undefined;

  function toggleMulti(productId: string) {
    const next = selectedSet.has(productId)
      ? draft.multi.filter((id) => id !== productId)
      : [...draft.multi, productId];
    onDraft({ single: null, multi: next });
  }

  function selectAllVisible() {
    const merged = new Set(draft.multi);
    for (const option of filteredOptions) merged.add(option.id);
    onDraft({ single: null, multi: Array.from(merged) });
  }

  return (
    <div className="space-y-3.5">
      {!creating && currentSingle ? (
        <div className="flex items-center gap-3 rounded-xl bg-neutral-50 p-2.5 ring-1 ring-neutral-200/80">
          <CompactThumb product={currentSingle} size="md" />
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Selected product")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950">{currentSingle.title}</p>
            <p className="text-xs tabular-nums text-neutral-500">
              {formatTaka(currentSingle.price)}
              {currentSingle.published ? "" : " · Hidden"}
            </p>
          </div>
        </div>
      ) : null}

      {/* Search input */}
      <div className="relative">
        <MaterialIcon
          name="search"
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[18px] text-neutral-400"
        />
        <input
          id={searchId}
          type="search"
          autoFocus={autoFocus}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={tx("Search published products…")}
          className="h-10 w-full rounded-xl border border-neutral-200 bg-white pr-3 pl-9 text-sm text-neutral-950 outline-none placeholder:text-neutral-400 focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </div>

      {/* Multi-select toolbar */}
      {creating ? (
        <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
          <span>
            {draft.multi.length > 0 ? (
              <strong className="font-semibold text-neutral-900">
                {draft.multi.length} {tx("selected")}
              </strong>
            ) : (
              `${filteredOptions.length} available to add`
            )}
          </span>
          <div className="flex items-center gap-3">
            {filteredOptions.length > 0 ? (
              <button
                type="button"
                onClick={selectAllVisible}
                className="font-medium text-primary hover:underline"
              >
                {tx("Select all (")}{filteredOptions.length})
              </button>
            ) : null}
            {draft.multi.length > 0 ? (
              <button
                type="button"
                onClick={() => onDraft({ single: null, multi: [] })}
                className="font-medium text-neutral-500 hover:text-neutral-900"
              >
                {tx("Clear")}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Compact searchable product list */}
      <div className="max-h-[48vh] divide-y divide-neutral-100 overflow-y-auto rounded-xl border border-neutral-200/90 bg-white sm:max-h-72">
        {filteredOptions.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs text-neutral-500">
            {needle
              ? `No published products match “${query}”.`
              : tx("Every published product is already in this row.")}
          </p>
        ) : (
          filteredOptions.map((item) => {
            const alreadyUsed = !creating && used.has(item.id) && item.id !== kept;
            const checked = creating ? selectedSet.has(item.id) : draft.single === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={alreadyUsed}
                onClick={() => {
                  if (creating) toggleMulti(item.id);
                  else onDraft({ single: item.id, multi: [] });
                }}
                className={cn(
                  "flex w-full items-center gap-3 px-3 py-2 text-left transition-colors",
                  checked ? "bg-primary/[0.06]" : "hover:bg-neutral-50",
                  alreadyUsed && "cursor-not-allowed opacity-45 hover:bg-white",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-4.5 shrink-0 place-items-center border transition-colors",
                    creating ? "rounded-md" : "rounded-full",
                    checked
                      ? "border-primary bg-primary text-white"
                      : "border-neutral-300 bg-white text-transparent",
                  )}
                >
                  <MaterialIcon name="check" className="text-[13px]" />
                </span>
                <CompactThumb product={item} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-neutral-950">
                    {item.title}
                  </span>
                  <span className="block text-xs tabular-nums text-neutral-500">
                    {formatTaka(item.price)}
                    {!item.published ? " · Hidden" : ""}
                    {alreadyUsed ? " · Already in row" : ""}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>

      {error ? <FieldError message={error} /> : null}

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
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
          onClick={onSave}
          disabled={saving || (creating ? draft.multi.length === 0 : !draft.single)}
          className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
        >
          {saving
            ? tx("Saving…")
            : creating
              ? draft.multi.length > 1
                ? `Add ${draft.multi.length} products`
                : tx("Add product")
              : tx("Save changes")}
        </button>
      </div>
    </div>
  );
}

function CompactThumb({
  product,
  size,
}: {
  product: FeaturedProduct | undefined;
  size: "sm" | "md";
}) {
  const dim = size === "sm" ? "size-10 rounded-lg" : "size-12 rounded-xl";
  const px = size === "sm" ? "40px" : "48px";
  return (
    <span
      className={cn(
        "relative shrink-0 overflow-hidden bg-neutral-100 ring-1 ring-neutral-200/70",
        dim,
      )}
    >
      {product?.imageSrc ? (
        <Image src={featuredImage(product.imageSrc)} alt="" fill sizes={px} className="object-cover" />
      ) : (
        <span className="grid size-full place-items-center text-neutral-400">
          <MaterialIcon name="image" className="text-[18px]" />
        </span>
      )}
    </span>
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
