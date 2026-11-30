"use client";

import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  createFeaturedItem,
  deleteFeaturedItem,
  featuredImage,
  getFeaturedSection,
  reorderFeaturedItems,
  updateFeaturedCopy,
  updateFeaturedItem,
  type FeaturedItem,
  type FeaturedProduct,
  type FeaturedSection,
} from "@/lib/mart-api/featured";
import { MartApiError } from "@/lib/mart-api/products";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { AdminFormModal } from "../../_components/admin-form-modal";
import { adminButtonClass, FieldError } from "../../_components/admin-ui";
import { useAdminNotify, useConfirmDelete } from "../../_components/confirm-delete";
import { FormCloseGuard } from "../../_components/form-close-guard";
import { HomeCmsHeader } from "./home-cms-header";
import { SectionCopyForm } from "./section-copy-form";
import { useI18n } from "@/lib/i18n/provider";

type PickerDraft = {
  single: string | null;
  multi: string[];
};

const EMPTY_DRAFT: PickerDraft = { single: null, multi: [] };

export function FeaturedProducts() {
  const { tx } = useI18n();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const selected = params.get("edit");
  const creating = selected === "new";
  const [section, setSection] = useState<FeaturedSection | null>(null);
  const [loadError, setLoadError] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [draft, setDraft] = useState<PickerDraft | null>(null);
  const [baseline, setBaseline] = useState<PickerDraft | null>(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [filterQuery, setFilterQuery] = useState("");
  const confirmDelete = useConfirmDelete();
  const notify = useAdminNotify();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [resolved, setResolved] = useState<string | null>(null);
  const focusId = useRef<string | null>(null);

  const items = section?.items ?? [];
  const choices = section?.choices ?? [];
  const byId = new Map(choices.map((item) => [item.id, item]));
  const used = new Set(items.map((item) => item.productId));
  const unusedCount = choices.filter((item) => !used.has(item.id)).length;
  const hiddenCount = items.filter((item) => {
    const product = item.product ?? byId.get(item.productId);
    return product ? !product.published : true;
  }).length;

  useEffect(() => {
    let cancelled = false;
    getFeaturedSection()
      .then((next) => {
        if (!cancelled) setSection(next);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          error instanceof MartApiError ? error.message : "Could not load featured products.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if ((selected === null || section) && selected !== openKey) {
    setOpenKey(selected);
    setResolved(selected);
    setFormError("");
    if (!selected || !section) {
      setDraft(null);
      setBaseline(null);
    } else if (selected === "new") {
      setDraft(EMPTY_DRAFT);
      setBaseline(EMPTY_DRAFT);
    } else {
      const item = section.items.find((entry) => entry.id === selected);
      const nextDraft = item ? { single: item.productId, multi: [] } : null;
      setDraft(nextDraft);
      setBaseline(nextDraft);
    }
  }

  useEffect(() => {
    if (draft || !focusId.current) return;
    const id = focusId.current;
    focusId.current = null;
    document.getElementById(`featured-${id}`)?.focus();
  }, [draft]);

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

  async function saveCopy(next: Record<string, string>) {
    if (!section) return;
    setSection(
      await updateFeaturedCopy({
        heading: next.heading ?? "",
        viewAllLabel: next.viewAllLabel ?? "",
        viewAllHref: next.viewAllHref ?? "",
      }),
    );
  }

  async function save() {
    if (!draft || saving || !section) return;

    if (creating) {
      if (draft.multi.length === 0) {
        setFormError("Select at least one product to add.");
        return;
      }
      setSaving(true);
      setFormError("");
      const createdItems: FeaturedItem[] = [];
      let failureMessage = "";
      for (const productId of draft.multi) {
        try {
          createdItems.push(await createFeaturedItem(productId));
        } catch (error) {
          failureMessage =
            error instanceof MartApiError ? error.message : "Could not add one of the products.";
          break;
        }
      }
      if (createdItems.length > 0) {
        setSection((current) =>
          current ? { ...current, items: [...current.items, ...createdItems] } : current,
        );
        const last = createdItems[createdItems.length - 1];
        if (last) {
          highlightSaved(last.id);
          focusId.current = last.id;
        }
      }
      setSaving(false);
      if (failureMessage) {
        const addedSet = new Set(createdItems.map((item) => item.productId));
        setDraft({
          single: null,
          multi: draft.multi.filter((id) => !addedSet.has(id)),
        });
        setFormError(failureMessage);
        return;
      }
      notify(
        createdItems.length === 1
          ? "Product added to featured"
          : `${createdItems.length} products added to featured`,
        "ok",
      );
      setEdit(null);
      return;
    }

    if (!draft.single || !selected) return;
    setSaving(true);
    setFormError("");
    try {
      const updated = await updateFeaturedItem(selected, draft.single);
      setSection((current) =>
        current
          ? {
              ...current,
              items: current.items.map((entry) => (entry.id === selected ? updated : entry)),
            }
          : current,
      );
      highlightSaved(selected);
      focusId.current = selected;
      setSaving(false);
      notify("Featured product updated", "ok");
      setEdit(null);
    } catch (error) {
      setSaving(false);
      setFormError(error instanceof MartApiError ? error.message : "Could not save the product.");
    }
  }

  function remove(id: string) {
    if (!section) return;
    void confirmDelete({
      title: "Remove this product from featured?",
      description: "It stays in your catalog. Only this home page spot is removed.",
      successMessage: "Removed from featured",
      errorMessage: "Could not remove the product.",
      onConfirm: async () => {
        await deleteFeaturedItem(id);
        setSection((current) =>
          current ? { ...current, items: current.items.filter((item) => item.id !== id) } : current,
        );
        if (selected === id) setEdit(null);
      },
    });
  }

  async function move(id: string, direction: -1 | 1) {
    if (!section) return;
    setLoadError("");
    const index = section.items.findIndex((item) => item.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= section.items.length) return;
    const next = [...section.items];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(target, 0, item);
    try {
      setSection(await reorderFeaturedItems(next.map((entry) => entry.id)));
    } catch (error) {
      setLoadError(error instanceof MartApiError ? error.message : "Could not reorder the products.");
    }
  }

  async function dropOn(targetId: string) {
    if (!dragId || dragId === targetId || !section) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const next = [...section.items];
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
      setSection(await reorderFeaturedItems(next.map((entry) => entry.id)));
    } catch (error) {
      setLoadError(error instanceof MartApiError ? error.message : "Could not reorder the products.");
    }
  }

  if (!section && !loadError) {
    return <div className="h-44 animate-pulse rounded-2xl bg-white ring-1 ring-neutral-200/90" />;
  }
  if (!section) {
    return (
      <p className="rounded-2xl bg-white px-4 py-10 text-center text-sm text-red-700 ring-1 ring-red-100">
        {loadError}
      </p>
    );
  }

  const missing = Boolean(selected && selected !== "new" && resolved === selected && !draft);
  const needle = filterQuery.trim().toLowerCase();
  const canReorder = !needle;
  const visibleItems = items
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
    <div className="min-w-0 space-y-4">
      <HomeCmsHeader
        title={tx("Featured products")}
        description={tx("Manage which products appear in the featured section on the home page and their display order.")}
        sectionId="featured"
        extra={
          <button
            type="button"
            onClick={() => setEdit("new")}
            disabled={unusedCount === 0}
            title={unusedCount === 0 ? "Every catalog product is already featured." : undefined}
            className={cn(adminButtonClass.primary, "flex-1 justify-center sm:flex-none")}
          >
            <MaterialIcon name="add" className="text-[18px]" />
            {tx("Add products")}
          </button>
        }
      />

      {loadError ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {loadError}
        </p>
      ) : null}

      {missing ? (
        <p className="rounded-2xl bg-white px-4 py-3 text-sm text-neutral-600 ring-1 ring-neutral-200/90">
          {tx("This product is no longer in the featured list.")}{" "}
          <button type="button" onClick={() => setEdit(null)} className="font-medium text-primary">
            {tx("Close")}
          </button>
        </p>
      ) : null}

      <section
        aria-labelledby="featured-list-heading"
        className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-neutral-200/90"
      >
        {/* Clean Card Header */}
        <div className="flex flex-col gap-3 border-b border-neutral-100 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="featured-list-heading" className="truncate text-base font-semibold text-neutral-950">
                {section.heading || tx("Featured products")}
              </h2>
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                {items.length === 1 ? tx("1 product") : `${items.length} products`}
              </span>
              {hiddenCount > 0 ? (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                  {hiddenCount} {tx("hidden")}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-xs text-neutral-500">
              {section.viewAllLabel || tx("View all")}:{" "}
              <span className="font-mono text-neutral-600">{section.viewAllHref || "/products"}</span>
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
              {tx("Heading &amp; link")}
            </span>
            <MaterialIcon
              name={settingsOpen ? "expand_less" : "expand_more"}
              className="text-[17px] text-neutral-500"
            />
          </button>
        </div>

        {/* Collapsible Section Copy Settings */}
        {settingsOpen ? (
          <div className="border-b border-neutral-100 bg-[#fafbfc] px-4 py-4 sm:px-5">
            <SectionCopyForm
              values={{
                heading: section.heading,
                viewAllLabel: section.viewAllLabel,
                viewAllHref: section.viewAllHref,
              }}
              fields={[
                { name: "heading", label: "Section heading", wide: true },
                { name: "viewAllLabel", label: "View all label" },
                { name: "viewAllHref", label: "View all link" },
              ]}
              saveLabel="Save heading"
              onSave={saveCopy}
            />
          </div>
        ) : null}

        {/* Toolbar (Search + List/Grid toggle) */}
        {items.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-neutral-100 bg-neutral-50/60 px-4 py-2.5 sm:px-5">
            {items.length > 5 ? (
              <label className="relative block w-full sm:w-64">
                <MaterialIcon
                  name="search"
                  className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[16px] text-neutral-400"
                />
                <input
                  value={filterQuery}
                  onChange={(event) => setFilterQuery(event.target.value)}
                  placeholder={tx("Filter featured products…")}
                  aria-label={tx("Filter featured products")}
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
                {tx("Drag rows or use arrows to change the display order on the home page.")}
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
        {items.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <span className="mx-auto grid size-10 place-items-center rounded-xl bg-neutral-100 text-neutral-400">
              <MaterialIcon name="star" className="text-[20px]" />
            </span>
            <p className="mt-2.5 text-sm font-semibold text-neutral-950">{tx("No featured products yet")}</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-neutral-500">
              {tx("Add catalog products to highlight them in the featured section on the home page.")}
            </p>
            <button
              type="button"
              onClick={() => setEdit("new")}
              disabled={unusedCount === 0}
              className={cn(adminButtonClass.primary, "mt-4 h-9 px-3.5 text-xs")}
            >
              <MaterialIcon name="add" className="text-[17px]" />
              {tx("Add products")}
            </button>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-xs font-medium text-neutral-600">
              {tx("No featured products match “")}{filterQuery}”.
            </p>
            <button
              type="button"
              onClick={() => setFilterQuery("")}
              className={cn(adminButtonClass.secondary, "mt-3 h-8 px-3 text-xs")}
            >
              {tx("Clear filter")}
            </button>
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
                  void dropOn(item.id);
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
                      onClick={() => void move(item.id, -1)}
                    />
                    <IconButton
                      label={tx("Move down")}
                      icon="arrow_downward"
                      disabled={!canReorder || index === items.length - 1}
                      onClick={() => void move(item.id, 1)}
                    />
                  </div>
                  <div className="flex items-center gap-0.5">
                    <IconButton
                      label={tx("Change product")}
                      icon="swap_horiz"
                      onClick={() => setEdit(item.id)}
                    />
                    <IconButton
                      label={tx("Remove product")}
                      icon="delete"
                      danger
                      onClick={() => remove(item.id)}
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
                  void dropOn(item.id);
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
                      id={`featured-${item.id}`}
                      type="button"
                      onClick={() => setEdit(item.id)}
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
                          {product ? formatTaka(product.price) : tx("Not in the catalog")}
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
                        onClick={() => void move(item.id, -1)}
                      />
                      <IconButton
                        label={tx("Move down")}
                        icon="arrow_downward"
                        disabled={!canReorder || index === items.length - 1}
                        onClick={() => void move(item.id, 1)}
                      />
                    </div>
                    <div className="flex items-center gap-1 sm:gap-0.5">
                      <button
                        type="button"
                        onClick={() => setEdit(item.id)}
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
                        onClick={() => remove(item.id)}
                      />
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {draft && baseline ? (
        <FormCloseGuard baseline={baseline} value={draft} onClose={() => setEdit(null)}>
          <AdminFormModal key={selected ?? "closed"} titleId="featured-drawer-title" size="md">
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-100 px-5 py-4">
              <div className="min-w-0">
                <h2 id="featured-drawer-title" className="text-base font-semibold text-neutral-950">
                  {creating ? tx("Add featured products") : tx("Change featured product")}
                </h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {creating
                    ? tx("Search and select one or more products to feature on the home page.")
                    : tx("Choose a replacement product for this slot.")}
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
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <FeaturedProductPicker
                choices={choices}
                items={items}
                selected={selected}
                draft={draft}
                saving={saving}
                error={formError}
                onDraft={(next) => {
                  setDraft(next);
                  setFormError("");
                }}
                onSave={() => void save()}
                onClose={() => setEdit(null)}
              />
            </div>
          </AdminFormModal>
        </FormCloseGuard>
      ) : null}
    </div>
  );
}

function FeaturedProductPicker({
  choices,
  items,
  selected,
  draft,
  saving,
  error,
  onDraft,
  onSave,
  onClose,
}: {
  choices: FeaturedProduct[];
  items: FeaturedItem[];
  selected: string | null;
  draft: PickerDraft;
  saving: boolean;
  error: string;
  onDraft: (next: PickerDraft) => void;
  onSave: () => void;
  onClose: () => void;
}) {
  const { tx } = useI18n();
  const searchId = useId();
  const [query, setQuery] = useState("");
  const creating = selected === "new";
  const byId = new Map(choices.map((item) => [item.id, item]));
  const used = new Set(items.map((item) => item.productId));
  const kept = creating ? "" : (items.find((item) => item.id === selected)?.productId ?? "");
  const needle = query.trim().toLowerCase();

  const filteredOptions = choices.filter((item) => {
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

      <div className="relative">
        <MaterialIcon
          name="search"
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[18px] text-neutral-400"
        />
        <input
          id={searchId}
          type="search"
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={tx("Search catalog products…")}
          className="h-10 w-full rounded-xl border border-neutral-200 bg-white pr-3 pl-9 text-sm text-neutral-950 outline-none placeholder:text-neutral-400 focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </div>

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

      <div className="max-h-[48vh] divide-y divide-neutral-100 overflow-y-auto rounded-xl border border-neutral-200/90 bg-white sm:max-h-72">
        {filteredOptions.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs text-neutral-500">
            {needle
              ? `No products match “${query}”.`
              : tx("Every catalog product is already featured.")}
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
                    {alreadyUsed ? " · Already featured" : ""}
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
