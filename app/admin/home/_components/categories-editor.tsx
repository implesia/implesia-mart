"use client";

import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  blankCategoryDraft,
  categoryImage,
  createCategory,
  deleteCategory,
  getCategorySection,
  reorderCategories,
  updateCategory,
  updateCategoryHeading,
  type CategoryDraft,
  type CategorySection,
  type CategoryTile,
} from "@/lib/mart-api/categories";
import {
  buildCategoryTree,
  dropOrder,
  filterCategoryRows,
  flattenCategoryTree,
  selfAndDescendantIds,
  siblingOrder,
} from "@/lib/mart-api/category-tree";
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
} from "../../_components/admin-ui";
import { useAdminNotify, useConfirmDelete } from "../../_components/confirm-delete";
import { FormCloseGuard } from "../../_components/form-close-guard";
import { ImageField } from "../../_components/image-field";
import { HomeCmsHeader } from "./home-cms-header";
import { SectionCopyForm } from "./section-copy-form";
import { useI18n } from "@/lib/i18n/provider";

export function CategoryTiles() {
  const { tx } = useI18n();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const selected = params.get("edit");
  const creating = selected === "new";
  const [section, setSection] = useState<CategorySection | null>(null);
  const [loadError, setLoadError] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [draft, setDraft] = useState<CategoryDraft | null>(null);
  const [baseline, setBaseline] = useState<CategoryDraft | null>(null);
  const [labelError, setLabelError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [headingOpen, setHeadingOpen] = useState(false);
  const [seoOpen, setSeoOpen] = useState(false);
  const confirmDelete = useConfirmDelete();
  const notify = useAdminNotify();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [resolved, setResolved] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "hidden">("all");
  const [pendingParent, setPendingParent] = useState<string | null>(null);
  const focusId = useRef<string | null>(null);
  const labelId = useId();
  const tiles = useMemo(() => section?.tiles ?? [], [section]);

  // Admin list and parent picker follow the tree (hidden tiles included), depth-first.
  const treeRows = useMemo(
    () => flattenCategoryTree(buildCategoryTree(tiles, { includeHidden: true })),
    [tiles],
  );

  useEffect(() => {
    let cancelled = false;
    getCategorySection()
      .then((next) => {
        if (!cancelled) setSection(next);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(error instanceof MartApiError ? error.message : "Could not load categories.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if ((selected === null || selected === "new" || section) && selected !== openKey) {
    setOpenKey(selected);
    setResolved(selected);
    setLabelError("");
    setFormError("");
    if (!selected) {
      setDraft(null);
      setBaseline(null);
      setSeoOpen(false);
    } else if (selected === "new") {
      const next = blankCategoryDraft(pendingParent);
      setDraft(next);
      setBaseline(next);
      setSeoOpen(false);
    } else {
      const tile = section?.tiles.find((entry) => entry.id === selected);
      const next = tile ? draftFrom(tile) : null;
      setDraft(next);
      setBaseline(next);
      setSeoOpen(Boolean(next && (next.description || next.metaTitle || next.metaDescription)));
    }
  }

  useEffect(() => {
    if (draft || !focusId.current) return;
    const id = focusId.current;
    focusId.current = null;
    document.getElementById(`category-${id}`)?.focus();
  }, [draft]);

  function setEdit(id: string | null) {
    const next = new URLSearchParams(window.location.search);
    if (id) next.set("edit", id);
    else next.delete("edit");
    const search = next.toString();
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
  }

  function highlightSaved(id: string) {
    setSavedId(id);
    window.setTimeout(() => setSavedId(null), 1600);
  }

  async function refresh() {
    try {
      setSection(await getCategorySection());
    } catch (error) {
      setLoadError(error instanceof MartApiError ? error.message : "Could not load categories.");
    }
  }

  function addUnder(parentId: string | null) {
    setPendingParent(parentId);
    setOpenKey(null);
    setEdit("new");
  }

  async function saveHeading(heading: string) {
    if (!section) return;
    setSection({ ...section, heading: await updateCategoryHeading(heading) });
  }

  async function toggleActive(tile: CategoryTile) {
    if (!section || togglingId) return;
    setTogglingId(tile.id);
    setLoadError("");
    const nextActive = !isContentActive(tile);
    try {
      const updated = await updateCategory(
        tile.id,
        { ...draftFrom(tile), isActive: nextActive },
        tile.parentId ?? null,
      );
      setSection((current) =>
        current
          ? {
              ...current,
              tiles: current.tiles.map((entry) => (entry.id === tile.id ? updated : entry)),
            }
          : current,
      );
      notify(nextActive ? "Category visible on storefront" : "Category hidden", "ok");
      void refresh();
    } catch (error) {
      const message =
        error instanceof MartApiError ? error.message : "Could not update category visibility.";
      setLoadError(message);
      notify(message, "error");
    } finally {
      setTogglingId(null);
    }
  }

  async function save() {
    if (!draft || saving || uploading || !section) return;
    const label = draft.label.trim();
    if (!label) {
      setLabelError("Name is required.");
      return;
    }
    setSaving(true);
    setFormError("");
    const nextDraft = { ...draft, label, slug: draft.slug.trim().toLowerCase() };
    try {
      if (creating) {
        const created = await createCategory(nextDraft);
        setSection({ ...section, tiles: [...section.tiles, created] });
        highlightSaved(created.id);
        focusId.current = created.id;
      } else if (selected) {
        const previousParentId =
          section.tiles.find((entry) => entry.id === selected)?.parentId ?? null;
        const updated = await updateCategory(selected, nextDraft, previousParentId);
        setSection({
          ...section,
          tiles: section.tiles.map((entry) => (entry.id === selected ? updated : entry)),
        });
        highlightSaved(selected);
        focusId.current = selected;
      }
      setSaving(false);
      notify(creating ? "Category created" : "Category saved", "ok");
      setEdit(null);
      void refresh();
    } catch (error) {
      setSaving(false);
      setFormError(error instanceof MartApiError ? error.message : "Could not save the category.");
    }
  }

  function remove(tile: CategoryTile) {
    if (!section) return;
    setLoadError("");
    const id = tile.id;
    const needsTarget = tile.childCount > 0 || tile.productCount > 0;
    const target = { current: "" };
    const excluded = selfAndDescendantIds(tiles, id);
    const options = treeRows
      .filter((row) => !excluded.has(row.item.id))
      .map(({ item, depth }) => ({
        id: item.id,
        label: `${"\u00a0\u00a0".repeat(depth)}${item.label}`,
      }));
    void confirmDelete({
      title: "Delete this category?",
      description: needsTarget ? (
        <ReassignField
          id={`reassign-${id}`}
          tile={tile}
          options={options}
          onChange={(value) => {
            target.current = value;
          }}
        />
      ) : (
        "It will be removed from the store. This cannot be undone."
      ),
      validate: () =>
        needsTarget && !target.current ? "Choose where to move them first." : null,
      successMessage: "Category removed",
      errorMessage: "Could not remove the category.",
      onConfirm: async () => {
        await deleteCategory(id, target.current || null);
        if (selected === id) setEdit(null);
        await refresh();
      },
    });
  }

  async function applyOrder(next: { parentId: string | null; ids: string[] } | null) {
    if (!next) return;
    setLoadError("");
    try {
      setSection(
        section
          ? { ...section, tiles: await reorderCategories(next.parentId, next.ids) }
          : section,
      );
    } catch (error) {
      setLoadError(
        error instanceof MartApiError ? error.message : "Could not reorder the categories.",
      );
    }
  }

  async function move(id: string, direction: -1 | 1) {
    if (!section) return;
    await applyOrder(siblingOrder(section.tiles, id, direction));
  }

  async function dropOn(targetId: string) {
    const dragged = dragId;
    setDragId(null);
    setOverId(null);
    if (!dragged || dragged === targetId || !section) return;
    const next = dropOrder(section.tiles, dragged, targetId);
    if (!next) {
      setLoadError("Drag within the same parent. Change the parent in Edit to move a category.");
      return;
    }
    await applyOrder(next);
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
  const counts = {
    all: tiles.length,
    active: tiles.filter((tile) => tile.visible).length,
    hidden: tiles.filter((tile) => !tile.visible).length,
  };
  const topLevelCount = tiles.filter((tile) => !tile.parentId).length;
  const shownRows = filterCategoryRows(treeRows, query).filter(({ item }) =>
    statusFilter === "all" ? true : statusFilter === "hidden" ? !item.visible : item.visible,
  );
  const filtering = query.trim() !== "" || statusFilter !== "all";
  const parentOptions = treeRows.filter(
    (row) => !(selected && selected !== "new" && selfAndDescendantIds(tiles, selected).has(row.item.id)),
  );
  const maxDepth = 6;
  const labelOf = new Map(tiles.map((tile) => [tile.id, tile.label || "Untitled category"]));

  return (
    <div className="min-w-0 space-y-4">
      <HomeCmsHeader
        title={tx("Categories")}
        description={tx("Manage categories, subcategories, and their order in the storefront menu.")}
        sectionId="categories"
        extra={
          <button
            type="button"
            onClick={() => addUnder(null)}
            className={cn(adminButtonClass.primary, "flex-1 justify-center sm:flex-none")}
          >
            <MaterialIcon name="add" className="text-[18px]" />
            {tx("Add category")}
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
          {tx("This category is no longer here.")}{" "}
          <button type="button" onClick={() => setEdit(null)} className="font-medium text-primary">
            {tx("Close")}
          </button>
        </p>
      ) : null}

      <section
        className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-neutral-200/90"
        aria-labelledby="category-list-heading"
      >
        {/* Clean Header with Stats + Collapsible Heading Editor */}
        <div className="flex flex-col gap-3 border-b border-neutral-100 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="category-list-heading" className="text-base font-semibold text-neutral-950">
                {section.heading || tx("Categories")}
              </h2>
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                {tiles.length === 1 ? tx("1 category") : `${tiles.length} categories`}
              </span>
              <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-neutral-600">
                {topLevelCount} {tx("top-level")}
              </span>
              {counts.hidden > 0 ? (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                  {counts.hidden} {tx("hidden")}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-neutral-500">
              {tx("Drag within the same parent or use arrows to reorder. Hidden categories stay off the home page.")}
            </p>
          </div>

          <button
            type="button"
            aria-expanded={headingOpen}
            onClick={() => setHeadingOpen((open) => !open)}
            className={cn(
              adminButtonClass.secondary,
              "h-9 w-full shrink-0 justify-between px-3 text-xs sm:h-8 sm:w-auto sm:justify-center",
              headingOpen && "bg-neutral-100 text-neutral-950",
            )}
          >
            <span className="inline-flex items-center gap-1.5">
              <MaterialIcon name="tune" className="text-[16px]" />
              {tx("Section heading")}
            </span>
            <MaterialIcon
              name={headingOpen ? "expand_less" : "expand_more"}
              className="text-[17px] text-neutral-500"
            />
          </button>
        </div>

        {/* Collapsible Section Heading Form */}
        {headingOpen ? (
          <div className="border-b border-neutral-100 bg-[#fafbfc] px-4 py-4 sm:px-5">
            <SectionCopyForm
              values={{ heading: section.heading }}
              fields={[{ name: "heading", label: "Storefront menu heading", wide: true }]}
              saveLabel="Save heading"
              onSave={(next) => saveHeading(next.heading ?? "")}
            />
          </div>
        ) : null}

        {/* Filter Pills + Search */}
        {tiles.length > 0 ? (
          <div className="flex flex-col gap-2.5 border-b border-neutral-100 bg-neutral-50/60 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div
              className="grid w-full grid-cols-3 rounded-xl bg-neutral-200/60 p-0.5 sm:inline-flex sm:w-auto sm:rounded-full"
              role="tablist"
              aria-label={tx("Filter by visibility")}
            >
              {(
                [
                  { id: "all", label: "All", count: counts.all },
                  { id: "active", label: "Visible", count: counts.active },
                  { id: "hidden", label: "Hidden", count: counts.hidden },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.id)}
                    className={cn(
                      "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors sm:h-7 sm:rounded-full sm:px-3",
                      active ? "bg-white text-neutral-950 shadow-2xs" : "text-neutral-600 hover:text-neutral-900",
                    )}
                  >
                    <span>{tx(tab.label)}</span>
                    <span className={cn("text-[11px] tabular-nums", active ? "text-primary" : "text-neutral-500")}>
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <label className="relative block w-full sm:w-64 md:w-72">
              <MaterialIcon
                name="search"
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[16px] text-neutral-400"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={tx("Search by name or slug…")}
                aria-label={tx("Search categories")}
                className="h-9 w-full rounded-xl border border-neutral-200 bg-white pr-8 pl-8 text-xs text-neutral-950 outline-none placeholder:text-neutral-400 focus:border-primary focus:ring-2 focus:ring-primary/20 sm:h-8 sm:rounded-lg"
              />
              {query ? (
                <button
                  type="button"
                  aria-label={tx("Clear search")}
                  onClick={() => setQuery("")}
                  className="absolute top-1/2 right-2 grid size-5 -translate-y-1/2 place-items-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                >
                  <MaterialIcon name="close" className="text-[14px]" />
                </button>
              ) : null}
            </label>
          </div>
        ) : null}

        {/* Empty or Compact Tree List */}
        {tiles.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <span className="mx-auto grid size-10 place-items-center rounded-xl bg-neutral-100 text-neutral-400">
              <MaterialIcon name="category" className="text-[20px]" />
            </span>
            <p className="mt-2.5 text-sm font-semibold text-neutral-950">{tx("No categories yet")}</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-neutral-500">
              {tx("Add your first category so customers can browse collections from the home page.")}
            </p>
            <button
              type="button"
              onClick={() => addUnder(null)}
              className={cn(adminButtonClass.primary, "mt-4 h-9 px-3.5 text-xs")}
            >
              <MaterialIcon name="add" className="text-[17px]" />
              {tx("Add category")}
            </button>
          </div>
        ) : shownRows.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-xs font-medium text-neutral-600">{tx("No categories match this filter.")}</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setStatusFilter("all");
              }}
              className={cn(adminButtonClass.secondary, "mt-3 h-8 px-3 text-xs")}
            >
              {tx("Clear filters")}
            </button>
          </div>
        ) : (
          <ol className="divide-y divide-neutral-100">
            {shownRows.map(({ item: tile, depth }) => {
              const siblings = tiles.filter(
                (entry) => (entry.parentId ?? null) === (tile.parentId ?? null),
              );
              const siblingIndex = siblings.findIndex((entry) => entry.id === tile.id);
              const active = isContentActive(tile);
              const clampedDepth = Math.min(depth, 4);
              return (
                <li
                  key={tile.id}
                  onDragOver={(event) => {
                    if (filtering) return;
                    event.preventDefault();
                    setOverId(tile.id);
                  }}
                  onDrop={(event) => {
                    if (filtering) return;
                    event.preventDefault();
                    void dropOn(tile.id);
                  }}
                  className={cn(
                    "transition-colors hover:bg-neutral-50/70",
                    selected === tile.id && "bg-primary/[0.04]",
                    savedId === tile.id && "bg-emerald-50/70",
                    overId === tile.id && dragId && dragId !== tile.id && "bg-primary/10",
                    dragId === tile.id && "opacity-50",
                  )}
                >
                  <div
                    className="flex flex-col gap-2.5 py-3 pr-3.5 md:flex-row md:items-center md:gap-2.5 md:py-2.5 md:pr-4"
                    style={{
                      paddingLeft: `calc(${clampedDepth} * 0.85rem + 0.85rem)`,
                    }}
                  >
                    {/* Top / Left: Drag + Index + Image + Info */}
                    <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
                      <button
                        type="button"
                        draggable={!filtering}
                        disabled={filtering}
                        aria-label={`Drag to reorder ${tile.label || "category"}`}
                        onDragStart={(event) => {
                          event.dataTransfer.setData("text/plain", tile.id);
                          event.dataTransfer.effectAllowed = "move";
                          setDragId(tile.id);
                        }}
                        onDragEnd={() => {
                          setDragId(null);
                          setOverId(null);
                        }}
                        className="hidden size-7 shrink-0 cursor-grab place-items-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-30 md:grid"
                      >
                        <MaterialIcon name="drag_indicator" className="text-[18px]" />
                      </button>

                      {depth > 0 ? (
                        <span aria-hidden className="shrink-0 text-xs text-neutral-300 select-none">
                          └
                        </span>
                      ) : (
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-neutral-100 text-[11px] font-semibold tabular-nums text-neutral-500 md:size-auto md:w-4 md:bg-transparent md:text-right md:text-xs md:text-neutral-400">
                          {siblingIndex + 1}
                        </span>
                      )}

                      <button
                        id={`category-${tile.id}`}
                        type="button"
                        onClick={() => setEdit(tile.id)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:gap-3"
                      >
                        <span className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-neutral-100 ring-1 ring-neutral-200/70">
                          {tile.imageSrc ? (
                            <Image
                              src={categoryImage(tile.imageSrc)}
                              alt=""
                              fill
                              sizes="40px"
                              className="object-cover"
                            />
                          ) : (
                            <span className="grid size-full place-items-center text-neutral-400">
                              <MaterialIcon name="image" className="text-[18px]" />
                            </span>
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-neutral-950 md:font-medium">
                              {tile.label || tx("Untitled category")}
                            </span>
                            {!active ? (
                              <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-500">
                                {tx("Hidden")}
                              </span>
                            ) : !tile.visible ? (
                              <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                {tx("Hidden by parent")}
                              </span>
                            ) : null}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-neutral-500">
                            {depth > 0 && tile.parentId ? `${labelOf.get(tile.parentId)} › ` : ""}
                            <span className="font-mono text-[11px] text-neutral-400">/{tile.slug}</span>
                            {" · "}
                            {tile.subtreeProductCount === 1
                              ? tx("1 product")
                              : `${tile.subtreeProductCount} products`}
                          </span>
                        </span>
                      </button>
                    </div>

                    {/* Bottom / Right: Visibility Switch + Subcat + Reorder + Edit + Delete */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100/80 pt-2 md:shrink-0 md:justify-end md:gap-0.5 md:border-t-0 md:pt-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={active}
                        disabled={togglingId === tile.id}
                        title={active ? "Visible — click to hide" : "Hidden — click to show"}
                        aria-label={
                          active
                            ? `Hide ${tile.label || "category"}`
                            : `Show ${tile.label || "category"}`
                        }
                        onClick={() => void toggleActive(tile)}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-neutral-100/80 py-1 pr-2.5 pl-1.5 text-xs font-medium transition-colors hover:bg-neutral-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-40 md:mr-1 md:bg-transparent md:p-0 md:hover:bg-transparent"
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
                        <span
                          className={cn(
                            "text-[11px] font-semibold md:hidden",
                            active ? "text-emerald-700" : "text-neutral-500",
                          )}
                        >
                          {active ? tx("Visible") : tx("Hidden")}
                        </span>
                      </button>

                      <div className="flex items-center gap-0.5">
                        <IconButton
                          label={`Add subcategory under ${tile.label || "category"}`}
                          icon="create_new_folder"
                          disabled={tile.depth >= maxDepth}
                          onClick={() => addUnder(tile.id)}
                        />
                        <IconButton
                          label={tx("Move up")}
                          icon="arrow_upward"
                          disabled={filtering || siblingIndex <= 0}
                          onClick={() => void move(tile.id, -1)}
                        />
                        <IconButton
                          label={tx("Move down")}
                          icon="arrow_downward"
                          disabled={filtering || siblingIndex === siblings.length - 1}
                          onClick={() => void move(tile.id, 1)}
                        />
                        <IconButton
                          label={`Edit ${tile.label || "category"}`}
                          icon="edit"
                          onClick={() => setEdit(tile.id)}
                        />
                        <IconButton
                          label={tx("Remove category")}
                          icon="delete"
                          danger
                          onClick={() => remove(tile)}
                        />
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {draft && baseline ? (
        <FormCloseGuard baseline={baseline} value={draft} onClose={() => setEdit(null)}>
          <AdminFormModal key={selected ?? "closed"} titleId="category-drawer-title" size="sm">
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-100 px-5 py-4">
              <div className="min-w-0">
                <h2 id="category-drawer-title" className="text-base font-semibold text-neutral-950">
                  {creating ? tx("Add category") : tx("Edit category")}
                </h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {creating ? tx("Create a category or subcategory.") : tx("Update category details.")}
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
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <ActiveStatusField
                checked={draft.isActive}
                onChange={(isActive) => setDraft({ ...draft, isActive })}
              />

              <div>
                <FieldLabel htmlFor={labelId}>
                  {tx("Name")} <span className="text-red-700">*</span>
                </FieldLabel>
                <input
                  id={labelId}
                  autoFocus
                  value={draft.label}
                  placeholder={tx("Electronics & Gadgets")}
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
                <FieldLabel htmlFor={`${labelId}-parent`}>{tx("Parent category")}</FieldLabel>
                <select
                  id={`${labelId}-parent`}
                  value={draft.parentId ?? ""}
                  onChange={(event) => setDraft({ ...draft, parentId: event.target.value || null })}
                  className={adminFieldClass}
                >
                  <option value="">{tx("None (top level)")}</option>
                  {parentOptions.map(({ item, depth }) => (
                    <option key={item.id} value={item.id} disabled={item.depth >= maxDepth}>
                      {`${"\u00a0\u00a0".repeat(depth)}${depth > 0 ? "└ " : ""}${item.label || "Untitled category"}${isContentActive(item) ? "" : " (hidden)"}`}
                    </option>
                  ))}
                </select>
              </div>

              <ImageField
                value={categoryImage(draft.imageSrc)}
                onChange={(imageSrc) => setDraft({ ...draft, imageSrc })}
                onBusy={setUploading}
                confirmRemove
              />

              <div>
                <FieldLabel htmlFor={`${labelId}-slug`}>{tx("Slug")}</FieldLabel>
                <input
                  id={`${labelId}-slug`}
                  value={draft.slug}
                  onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
                  placeholder={tx("Auto-generated from name")}
                  className={adminFieldClass}
                />
                <p className="mt-1 text-[11px] text-neutral-500">
                  {tx("Used in /products?category=slug. Leave blank to generate automatically.")}
                </p>
              </div>

              <div className="border-t border-neutral-100 pt-3">
                <button
                  type="button"
                  aria-expanded={seoOpen}
                  onClick={() => setSeoOpen((open) => !open)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600 hover:text-neutral-950"
                >
                  <MaterialIcon
                    name={seoOpen ? "expand_less" : "expand_more"}
                    className="text-[16px]"
                  />
                  {tx("Description &amp; SEO (optional)")}
                </button>
                {seoOpen ? (
                  <div className="mt-3 space-y-3">
                    <div>
                      <FieldLabel htmlFor={`${labelId}-description`}>{tx("Description")}</FieldLabel>
                      <textarea
                        id={`${labelId}-description`}
                        value={draft.description}
                        rows={2}
                        onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                        className={cn(adminFieldClass, "h-auto py-2.5")}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor={`${labelId}-meta-title`}>{tx("SEO title")}</FieldLabel>
                      <input
                        id={`${labelId}-meta-title`}
                        value={draft.metaTitle}
                        maxLength={160}
                        onChange={(event) => setDraft({ ...draft, metaTitle: event.target.value })}
                        className={adminFieldClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor={`${labelId}-meta-description`}>{tx("SEO description")}</FieldLabel>
                      <textarea
                        id={`${labelId}-meta-description`}
                        value={draft.metaDescription}
                        maxLength={320}
                        rows={2}
                        onChange={(event) =>
                          setDraft({ ...draft, metaDescription: event.target.value })
                        }
                        className={cn(adminFieldClass, "h-auto py-2.5")}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-neutral-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-5">
              {formError ? <p className="text-xs text-red-700 sm:mr-auto">{formError}</p> : null}
              <button
                type="button"
                data-form-dismiss=""
                onClick={() => setEdit(null)}
                className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
              >
                {tx("Cancel")}
              </button>
              <button
                type="button"
                onClick={() => void save()}
                disabled={saving || uploading}
                className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
              >
                {saving
                  ? tx("Saving…")
                  : uploading
                    ? tx("Uploading…")
                    : creating
                      ? tx("Save category")
                      : tx("Save changes")}
              </button>
            </div>
          </AdminFormModal>
        </FormCloseGuard>
      ) : null}
    </div>
  );
}

function draftFrom(tile: CategoryTile): CategoryDraft {
  return {
    parentId: tile.parentId ?? null,
    label: tile.label,
    slug: tile.slug,
    description: tile.description,
    imageSrc: tile.imageSrc,
    isActive: tile.isActive,
    metaTitle: tile.metaTitle,
    metaDescription: tile.metaDescription,
  };
}

function ReassignField({
  id,
  tile,
  options,
  onChange,
}: {
  id: string;
  tile: CategoryTile;
  options: { id: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const { tx } = useI18n();
  const [value, setValue] = useState("");
  return (
    <span className="flex flex-col gap-2">
      <label htmlFor={id}>
        {tx("This category has")} {tile.childCount} subcategor{tile.childCount === 1 ? "y" : "ies"} {tx("and")}{" "}
        {tile.productCount} {tx("product")}{tile.productCount === 1 ? "" : "s"}{tx(". Move them to:")}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          onChange(event.target.value);
        }}
        className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-primary focus:ring-3 focus:ring-primary/25"
      >
        <option value="">{tx("Choose a category")}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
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
