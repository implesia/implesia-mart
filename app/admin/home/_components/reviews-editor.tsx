"use client";

import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { WhatsAppIcon } from "@/app/(client)/_components/common/brand-icons";
import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  blankReviewDraft,
  createReviewItem,
  deleteReviewItem,
  getReviewSection,
  reorderReviewItems,
  reviewImage,
  updateReviewCopy,
  updateReviewItem,
  type ReviewChannel,
  type ReviewDraft,
  type ReviewItem,
  type ReviewSection,
} from "@/lib/mart-api/reviews";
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
import { ImageField } from "../../_components/image-field";
import { HomeCmsHeader } from "./home-cms-header";
import { SectionCopyForm } from "./section-copy-form";
import { useI18n } from "@/lib/i18n/provider";

const CHANNELS: ReviewChannel[] = ["WhatsApp", "Messenger"];

export function CustomerReviews() {
  const { tx } = useI18n();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const selected = params.get("edit");
  const creating = selected === "new";
  const [section, setSection] = useState<ReviewSection | null>(null);
  const [loadError, setLoadError] = useState("");
  const [savedId, setSavedId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "hidden">("all");
  const [query, setQuery] = useState("");
  const confirmDelete = useConfirmDelete();
  const notify = useAdminNotify();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const focusId = useRef<string | null>(null);

  const items = section?.items ?? [];
  const opened =
    selected && selected !== "new" ? (items.find((item) => item.id === selected) ?? null) : null;

  useEffect(() => {
    let cancelled = false;
    getReviewSection()
      .then((next) => {
        if (!cancelled) setSection(next);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(error instanceof MartApiError ? error.message : "Could not load the reviews.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (selected || !focusId.current) return;
    const id = focusId.current;
    focusId.current = null;
    document.getElementById(`review-${id}`)?.focus();
  }, [selected]);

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

  async function saveCopy(next: { kicker?: string; title?: string; subtitle?: string }) {
    if (!section) return;
    setSection(
      await updateReviewCopy({
        kicker: next.kicker ?? "",
        title: next.title ?? "",
        subtitle: next.subtitle ?? "",
      }),
    );
  }

  async function commit(draft: ReviewDraft) {
    if (!section) return;
    if (creating) {
      const item = await createReviewItem(draft);
      setSection((current) =>
        current ? { ...current, items: [...current.items, item] } : current,
      );
      highlightSaved(item.id);
      focusId.current = item.id;
      notify("Review added", "ok");
    } else if (selected) {
      const item = await updateReviewItem(selected, draft);
      setSection((current) =>
        current
          ? {
              ...current,
              items: current.items.map((entry) => (entry.id === selected ? item : entry)),
            }
          : current,
      );
      highlightSaved(selected);
      focusId.current = selected;
      notify("Review saved", "ok");
    }
    setEdit(null);
  }

  async function toggleActive(item: ReviewItem) {
    if (!section || togglingId) return;
    setTogglingId(item.id);
    setLoadError("");
    const nextActive = !isContentActive(item);
    try {
      const updated = await updateReviewItem(item.id, {
        ...draftFromItem(item),
        isActive: nextActive,
      });
      setSection((current) =>
        current
          ? {
              ...current,
              items: current.items.map((entry) => (entry.id === item.id ? updated : entry)),
            }
          : current,
      );
      notify(nextActive ? "Review visible on storefront" : "Review hidden", "ok");
    } catch (error) {
      const message =
        error instanceof MartApiError ? error.message : "Could not update review visibility.";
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
      title: "Delete this review?",
      description: "It will be removed from the home page. This cannot be undone.",
      successMessage: "Review removed",
      errorMessage: "Could not remove the review.",
      onConfirm: async () => {
        await deleteReviewItem(id);
        setSection((current) =>
          current ? { ...current, items: current.items.filter((item) => item.id !== id) } : current,
        );
        if (selected === id) setEdit(null);
      },
    });
  }

  async function applyOrder(ids: string[]) {
    if (!section) return;
    setLoadError("");
    try {
      setSection(await reorderReviewItems(ids));
    } catch (error) {
      setLoadError(error instanceof MartApiError ? error.message : "Could not reorder the reviews.");
    }
  }

  function move(id: string, direction: -1 | 1) {
    const index = items.findIndex((item) => item.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= items.length) return;
    const next = [...items];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(target, 0, item);
    void applyOrder(next.map((entry) => entry.id));
  }

  function dropOn(targetId: string) {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const next = [...items];
    const from = next.findIndex((item) => item.id === dragId);
    const to = next.findIndex((item) => item.id === targetId);
    setDragId(null);
    setOverId(null);
    if (from < 0 || to < 0) return;
    const [item] = next.splice(from, 1);
    if (!item) return;
    next.splice(to, 0, item);
    void applyOrder(next.map((entry) => entry.id));
  }

  const missing = Boolean(section && selected && selected !== "new" && !opened);

  if (!section && !loadError) {
    return <div className="h-44 animate-pulse rounded-2xl bg-white ring-1 ring-neutral-200/90" />;
  }

  const counts = {
    all: items.length,
    active: items.filter(isContentActive).length,
    hidden: items.filter((item) => !isContentActive(item)).length,
  };
  const needle = query.trim().toLowerCase();
  const filtering = statusFilter !== "all" || needle !== "";
  const shownItems = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => {
      const active = isContentActive(item);
      if (statusFilter === "active" && !active) return false;
      if (statusFilter === "hidden" && active) return false;
      if (needle && !`${item.product} ${item.channel}`.toLowerCase().includes(needle)) return false;
      return true;
    });

  return (
    <div className="min-w-0 space-y-4">
      <HomeCmsHeader
        title={tx("Reviews")}
        description={tx("Manage customer review screenshots shown on the home page and their display order.")}
        sectionId="reviews"
        extra={
          <button
            type="button"
            onClick={() => setEdit("new")}
            className={cn(adminButtonClass.primary, "flex-1 justify-center sm:flex-none")}
          >
            <MaterialIcon name="add" className="text-[18px]" />
            {tx("Add review")}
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
          {tx("This review is no longer here.")}{" "}
          <button type="button" onClick={() => setEdit(null)} className="font-medium text-primary">
            {tx("Close")}
          </button>
        </p>
      ) : null}

      {section ? (
        <section
          aria-labelledby="reviews-list-heading"
          className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-neutral-200/90"
        >
          {/* Clean Header */}
          <div className="flex flex-col gap-3 border-b border-neutral-100 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="reviews-list-heading" className="truncate text-base font-semibold text-neutral-950">
                  {section.title || tx("Customer reviews")}
                </h2>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                  {items.length === 1 ? tx("1 review") : `${items.length} reviews`}
                </span>
                {counts.hidden > 0 ? (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                    {counts.hidden} {tx("hidden")}
                  </span>
                ) : null}
              </div>
              {section.subtitle ? (
                <p className="mt-0.5 truncate text-xs text-neutral-500">{section.subtitle}</p>
              ) : (
                <p className="mt-0.5 text-xs text-neutral-500">
                  {tx("Drag rows or use arrows to set the order on the home page.")}
                </p>
              )}
            </div>

            <button
              type="button"
              aria-expanded={copyOpen}
              onClick={() => setCopyOpen((open) => !open)}
              className={cn(
                adminButtonClass.secondary,
                "h-9 w-full shrink-0 justify-between px-3 text-xs sm:h-8 sm:w-auto sm:justify-center",
                copyOpen && "bg-neutral-100 text-neutral-950",
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                <MaterialIcon name="tune" className="text-[16px]" />
                {tx("Section copy")}
              </span>
              <MaterialIcon
                name={copyOpen ? "expand_less" : "expand_more"}
                className="text-[17px] text-neutral-500"
              />
            </button>
          </div>

          {/* Collapsible Section Copy Form */}
          {copyOpen ? (
            <div className="border-b border-neutral-100 bg-[#fafbfc] px-4 py-4 sm:px-5">
              <SectionCopyForm
                values={{ kicker: section.kicker, title: section.title, subtitle: section.subtitle }}
                fields={[
                  { name: "kicker", label: "Eyebrow" },
                  { name: "title", label: "Title" },
                  { name: "subtitle", label: "Subtitle", multiline: true, rows: 2, wide: true },
                ]}
                saveLabel="Save heading"
                onSave={saveCopy}
              />
            </div>
          ) : null}

          {/* Toolbar (Status pills + Search + List/Grid toggle) */}
          {items.length > 0 ? (
            <div className="flex flex-col gap-2.5 border-b border-neutral-100 bg-neutral-50/60 px-3.5 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <div
                  className="grid w-full grid-cols-3 rounded-xl bg-neutral-200/60 p-0.5 sm:inline-flex sm:w-auto sm:rounded-full"
                  role="tablist"
                  aria-label={tx("Filter reviews")}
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
                          active
                            ? "bg-white text-neutral-950 shadow-2xs"
                            : "text-neutral-600 hover:text-neutral-900",
                        )}
                      >
                        <span>{tx(tab.label)}</span>
                        <span
                          className={cn(
                            "text-[11px] tabular-nums",
                            active ? "text-primary" : "text-neutral-500",
                          )}
                        >
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {items.length > 5 ? (
                  <label className="relative block w-full sm:w-52">
                    <MaterialIcon
                      name="search"
                      className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[16px] text-neutral-400"
                    />
                    <input
                      type="search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder={tx("Search product…")}
                      aria-label={tx("Search reviews")}
                      className="h-9 w-full rounded-xl border border-neutral-200 bg-white pr-8 pl-8 text-xs text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-primary focus:ring-2 focus:ring-primary/20 sm:h-8 sm:rounded-lg"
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
                ) : null}
              </div>

              <div className="flex items-center justify-between gap-2 sm:ml-auto sm:justify-end">
                {filtering ? (
                  <span className="text-[11px] text-neutral-500">{tx("Clear filter to reorder")}</span>
                ) : (
                  <span className="text-[11px] text-neutral-400 sm:hidden">{tx("Layout")}</span>
                )}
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

          {/* Body */}
          {items.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <span className="mx-auto grid size-10 place-items-center rounded-xl bg-neutral-100 text-neutral-400">
                <MaterialIcon name="reviews" className="text-[20px]" />
              </span>
              <p className="mt-2.5 text-sm font-semibold text-neutral-950">{tx("No reviews yet")}</p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-neutral-500">
                {tx("Add customer review screenshots so visitors see real feedback on the home page.")}
              </p>
              <button
                type="button"
                onClick={() => setEdit("new")}
                className={cn(adminButtonClass.primary, "mt-4 h-9 px-3.5 text-xs")}
              >
                <MaterialIcon name="add" className="text-[17px]" />
                {tx("Add review")}
              </button>
            </div>
          ) : shownItems.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-xs font-medium text-neutral-600">{tx("No reviews match this filter.")}</p>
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
          ) : viewMode === "grid" ? (
            <ul className="grid grid-cols-1 gap-2.5 p-3.5 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
              {shownItems.map(({ item, index }) => {
                const active = isContentActive(item);
                return (
                  <li
                    key={item.id}
                    onDragOver={(event) => {
                      if (filtering) return;
                      event.preventDefault();
                      setOverId(item.id);
                    }}
                    onDrop={(event) => {
                      if (filtering) return;
                      event.preventDefault();
                      dropOn(item.id);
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
                      <ReviewThumb item={item} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-neutral-950">
                          {item.product || tx("Untitled review")}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-500">
                          <ChannelMark channel={item.channel} />
                          <span>{item.channel}</span>
                          {!active ? (
                            <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-medium text-neutral-500">
                              {tx("Hidden")}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-1 border-t border-neutral-100 pt-1.5">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={active}
                        disabled={togglingId === item.id}
                        onClick={() => void toggleActive(item)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-100/80 py-0.5 pr-2 pl-1 text-[11px] font-semibold disabled:opacity-40"
                      >
                        <span
                          className={cn(
                            "relative h-4 w-7 shrink-0 rounded-full transition-colors",
                            active ? "bg-emerald-500" : "bg-neutral-300",
                          )}
                        >
                          <span
                            className={cn(
                              "absolute top-0.5 size-3 rounded-full bg-white shadow-xs transition-all",
                              active ? "left-3.5" : "left-0.5",
                            )}
                          />
                        </span>
                        <span className={active ? "text-emerald-700" : "text-neutral-500"}>
                          {active ? tx("Visible") : tx("Hidden")}
                        </span>
                      </button>
                      <div className="flex items-center gap-0.5">
                        <IconButton
                          label={tx("Move up")}
                          icon="arrow_upward"
                          disabled={filtering || index === 0}
                          onClick={() => move(item.id, -1)}
                        />
                        <IconButton
                          label={tx("Move down")}
                          icon="arrow_downward"
                          disabled={filtering || index === items.length - 1}
                          onClick={() => move(item.id, 1)}
                        />
                        <IconButton label={tx("Edit review")} icon="edit" onClick={() => setEdit(item.id)} />
                        <IconButton
                          label={tx("Remove review")}
                          icon="delete"
                          danger
                          onClick={() => remove(item.id)}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <ol className="divide-y divide-neutral-100">
              {shownItems.map(({ item, index }) => {
                const active = isContentActive(item);
                return (
                  <li
                    key={item.id}
                    onDragOver={(event) => {
                      if (filtering) return;
                      event.preventDefault();
                      setOverId(item.id);
                    }}
                    onDrop={(event) => {
                      if (filtering) return;
                      event.preventDefault();
                      dropOn(item.id);
                    }}
                    className={cn(
                      "transition-colors hover:bg-neutral-50/70",
                      selected === item.id && "bg-primary/[0.04]",
                      savedId === item.id && "bg-emerald-50/70",
                      overId === item.id && dragId && dragId !== item.id && "bg-primary/10",
                      dragId === item.id && "opacity-50",
                    )}
                  >
                    <div className="flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:gap-3 sm:px-4 sm:py-2.5">
                      <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                        <button
                          type="button"
                          draggable={!filtering}
                          disabled={filtering}
                          aria-label={`Drag to reorder ${item.product || "review"}`}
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
                          id={`review-${item.id}`}
                          type="button"
                          onClick={() => setEdit(item.id)}
                          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:gap-3"
                        >
                          <ReviewThumb item={item} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-medium text-neutral-950">
                                {item.product || tx("Untitled review")}
                              </span>
                              {!active ? (
                                <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-500">
                                  {tx("Hidden")}
                                </span>
                              ) : null}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-500">
                              <ChannelMark channel={item.channel} />
                              {item.channel}
                            </span>
                          </span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100/80 pt-2 pl-8 sm:shrink-0 sm:justify-end sm:gap-0.5 sm:border-t-0 sm:pt-0 sm:pl-0">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={active}
                          disabled={togglingId === item.id}
                          title={active ? "Visible — click to hide" : "Hidden — click to show"}
                          aria-label={
                            active
                              ? `Hide ${item.product || "review"}`
                              : `Show ${item.product || "review"}`
                          }
                          onClick={() => void toggleActive(item)}
                          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-neutral-100/80 py-1 pr-2.5 pl-1.5 text-xs font-medium transition-colors hover:bg-neutral-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-40 sm:mr-1 sm:bg-transparent sm:p-0 sm:hover:bg-transparent"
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
                              "text-[11px] font-semibold sm:hidden",
                              active ? "text-emerald-700" : "text-neutral-500",
                            )}
                          >
                            {active ? tx("Visible") : tx("Hidden")}
                          </span>
                        </button>

                        <div className="flex items-center gap-0.5">
                          <IconButton
                            label={tx("Move up")}
                            icon="arrow_upward"
                            disabled={filtering || index === 0}
                            onClick={() => move(item.id, -1)}
                          />
                          <IconButton
                            label={tx("Move down")}
                            icon="arrow_downward"
                            disabled={filtering || index === items.length - 1}
                            onClick={() => move(item.id, 1)}
                          />
                          <IconButton
                            label={`Edit ${item.product || "review"}`}
                            icon="edit"
                            onClick={() => setEdit(item.id)}
                          />
                          <IconButton
                            label={tx("Remove review")}
                            icon="delete"
                            danger
                            onClick={() => remove(item.id)}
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
      ) : null}

      {selected === "new" || opened ? (
        <ReviewDrawer
          key={selected}
          creating={creating}
          initial={opened ? draftFromItem(opened) : blankReviewDraft()}
          onClose={() => setEdit(null)}
          onSave={commit}
        />
      ) : null}
    </div>
  );
}

function draftFromItem(item: ReviewItem): ReviewDraft {
  return {
    product: item.product,
    channel: item.channel,
    imageSrc: item.imageSrc,
    imageAlt: item.imageAlt,
    isActive: item.isActive,
  };
}

function ReviewDrawer({
  creating,
  initial,
  onClose,
  onSave,
}: {
  creating: boolean;
  initial: ReviewDraft;
  onClose: () => void;
  onSave: (draft: ReviewDraft) => Promise<void>;
}) {
  const { tx } = useI18n();
  const [draft, setDraft] = useState(initial);
  const [baseline] = useState(draft);
  const [productError, setProductError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const productId = useId();

  async function save() {
    if (saving || uploading) return;
    const product = draft.product.trim();
    if (!product) {
      setProductError("Product is required.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await onSave({ ...draft, product, imageAlt: draft.imageAlt.trim() });
    } catch (error) {
      setSaving(false);
      setFormError(error instanceof MartApiError ? error.message : "Could not save the review.");
    }
  }

  return (
    <FormCloseGuard baseline={baseline} value={draft} onClose={onClose}>
      <AdminFormModal titleId="reviews-drawer-title" size="sm">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-100 px-5 py-4">
          <div className="min-w-0">
            <h2 id="reviews-drawer-title" className="text-base font-semibold text-neutral-950">
              {creating ? tx("Add review") : tx("Edit review")}
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              {creating ? tx("Upload a customer review screenshot.") : tx("Update review details.")}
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
            <FieldLabel htmlFor={productId}>
              {tx("Product")} <span className="text-red-700">*</span>
            </FieldLabel>
            <input
              id={productId}
              autoFocus
              value={draft.product}
              placeholder={tx("Product name")}
              onChange={(event) => {
                setDraft({ ...draft, product: event.target.value });
                setProductError("");
              }}
              aria-invalid={productError ? true : undefined}
              aria-describedby={productError ? `${productId}-error` : undefined}
              className={cn(adminFieldClass, productError && "border-red-400")}
            />
            {productError ? (
              <div id={`${productId}-error`}>
                <FieldError message={productError} />
              </div>
            ) : null}
          </div>

          <div>
            <FieldLabel>{tx("Channel")}</FieldLabel>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={tx("Review channel")}>
              {CHANNELS.map((channel) => {
                const active = draft.channel === channel;
                return (
                  <button
                    key={channel}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setDraft({ ...draft, channel })}
                    className={cn(
                      "flex h-10 items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors",
                      active
                        ? "border-primary bg-primary/[0.06] text-neutral-950"
                        : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50",
                    )}
                  >
                    <ChannelMark channel={channel} />
                    {channel}
                  </button>
                );
              })}
            </div>
          </div>

          <ImageField
            value={reviewImage(draft.imageSrc)}
            onChange={(imageSrc) => setDraft({ ...draft, imageSrc })}
            onBusy={setUploading}
            confirmRemove
          />

          <div>
            <FieldLabel htmlFor={`${productId}-alt`}>{tx("Image description (optional)")}</FieldLabel>
            <input
              id={`${productId}-alt`}
              value={draft.imageAlt}
              placeholder={tx("What the screenshot shows")}
              onChange={(event) => setDraft({ ...draft, imageAlt: event.target.value })}
              className={adminFieldClass}
            />
          </div>

          {formError ? <FieldError message={formError} /> : null}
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
            onClick={() => void save()}
            disabled={saving || uploading}
            className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
          >
            {saving ? tx("Saving…") : uploading ? tx("Uploading…") : creating ? tx("Save review") : tx("Save changes")}
          </button>
        </div>
      </AdminFormModal>
    </FormCloseGuard>
  );
}

function ReviewThumb({ item, size }: { item: ReviewItem; size: "sm" | "md" }) {
  const dim = size === "sm" ? "size-10 rounded-lg" : "size-12 rounded-xl";
  const px = size === "sm" ? "40px" : "48px";
  return (
    <span
      className={cn(
        "relative shrink-0 overflow-hidden bg-neutral-100 ring-1 ring-neutral-200/70",
        dim,
      )}
    >
      {item.imageSrc ? (
        <Image
          src={reviewImage(item.imageSrc)}
          alt=""
          fill
          sizes={px}
          className="object-cover object-top"
        />
      ) : (
        <span className="grid size-full place-items-center text-neutral-400">
          <MaterialIcon name="image" className="text-[18px]" />
        </span>
      )}
    </span>
  );
}

function ChannelMark({ channel }: { channel: ReviewChannel }) {
  if (channel === "WhatsApp") return <WhatsAppIcon className="size-3.5 text-[#25D366]" />;
  return <MaterialIcon name="chat" className="text-[15px] text-[#0084ff]" />;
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
