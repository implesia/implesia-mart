"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  blankFaqDraft,
  createFaqItem,
  deleteFaqItem,
  getFaqSection,
  reorderFaqItems,
  updateFaqCopy,
  updateFaqItem,
  type FaqDraft,
  type FaqItem,
  type FaqSection,
} from "@/lib/mart-api/faq";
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

const CATEGORY_ICONS: Record<string, string> = {
  "অর্ডার ট্র্যাকিং": "package_2",
  "পেমেন্ট ও ক্যাশ অন ডেলিভারি": "payments",
  "রিটার্ন ও রিপ্লেসমেন্ট": "assignment_return",
  "কাস্টমার সাপোর্ট": "support_agent",
  "প্রোডাক্ট কোয়ালিটি": "verified",
  "ডেলিভারি সময়": "schedule",
};

const SUGGESTED_CATEGORIES = Object.keys(CATEGORY_ICONS);

export function HomeFaq() {
  const { tx } = useI18n();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const selected = params.get("edit");
  const creating = selected === "new";
  const [section, setSection] = useState<FaqSection | null>(null);
  const [loadError, setLoadError] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [draft, setDraft] = useState<FaqDraft | null>(null);
  const [baseline, setBaseline] = useState<FaqDraft | null>(null);
  const [errors, setErrors] = useState<{ question?: string; answer?: string }>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "hidden">("all");
  const [query, setQuery] = useState("");
  const confirmDelete = useConfirmDelete();
  const notify = useAdminNotify();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const focusId = useRef<string | null>(null);
  const questionId = useId();
  const items = section?.items ?? [];

  useEffect(() => {
    let cancelled = false;
    getFaqSection()
      .then((next) => {
        if (!cancelled) setSection(next);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          error instanceof MartApiError ? error.message : "Could not load the questions.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if ((selected === null || selected === "new" || section) && selected !== openKey) {
    setOpenKey(selected);
    setErrors({});
    setFormError("");
    if (!selected) {
      setDraft(null);
      setBaseline(null);
    } else if (selected === "new") {
      const next = blankFaqDraft();
      setDraft(next);
      setBaseline(next);
    } else {
      const item = section?.items.find((entry) => entry.id === selected);
      const next = item ? draftFrom(item) : null;
      setDraft(next);
      setBaseline(next);
    }
  }

  useEffect(() => {
    if (draft || !focusId.current) return;
    const id = focusId.current;
    focusId.current = null;
    document.getElementById(`faq-${id}`)?.focus();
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

  async function saveCopy(next: {
    kicker?: string;
    title?: string;
    subtitle?: string;
    moreLabel?: string;
    moreHref?: string;
  }) {
    if (!section) return;
    setSection(
      await updateFaqCopy({
        kicker: next.kicker ?? "",
        title: next.title ?? "",
        subtitle: next.subtitle ?? "",
        moreLabel: next.moreLabel ?? "",
        moreHref: next.moreHref ?? "",
      }),
    );
  }

  async function save() {
    if (!draft || saving || !section) return;
    const question = draft.question.trim();
    const answer = draft.answer.trim();
    const nextErrors: { question?: string; answer?: string } = {};
    if (!question) nextErrors.question = "Question is required.";
    if (!answer) nextErrors.answer = "Answer is required.";
    if (nextErrors.question || nextErrors.answer) {
      setErrors(nextErrors);
      return;
    }
    setSaving(true);
    setFormError("");
    const nextDraft = {
      ...draft,
      category: draft.category.trim(),
      question,
      answer,
    };
    try {
      if (creating) {
        const item = await createFaqItem(nextDraft);
        setSection((current) =>
          current ? { ...current, items: [...current.items, item] } : current,
        );
        highlightSaved(item.id);
        focusId.current = item.id;
        notify("Question added", "ok");
      } else if (selected) {
        const item = await updateFaqItem(selected, nextDraft);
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
        notify("Question saved", "ok");
      }
      setSaving(false);
      setEdit(null);
    } catch (error) {
      setSaving(false);
      setFormError(
        error instanceof MartApiError ? error.message : "Could not save the question.",
      );
    }
  }

  async function toggleActive(item: FaqItem) {
    if (!section || togglingId) return;
    setTogglingId(item.id);
    setLoadError("");
    const nextActive = !isContentActive(item);
    try {
      const updated = await updateFaqItem(item.id, {
        ...draftFrom(item),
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
      notify(nextActive ? "Question visible on storefront" : "Question hidden", "ok");
    } catch (error) {
      const message =
        error instanceof MartApiError ? error.message : "Could not update question visibility.";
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
      title: "Delete this question?",
      description: "It will be removed from the home page FAQ. This cannot be undone.",
      successMessage: "Question removed",
      errorMessage: "Could not remove the question.",
      onConfirm: async () => {
        await deleteFaqItem(id);
        setSection((current) =>
          current ? { ...current, items: current.items.filter((item) => item.id !== id) } : current,
        );
        if (selected === id) setEdit(null);
      },
    });
  }

  async function applyOrder(ids: string[]) {
    setLoadError("");
    try {
      setSection(await reorderFaqItems(ids));
    } catch (error) {
      setLoadError(
        error instanceof MartApiError ? error.message : "Could not reorder the questions.",
      );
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

  const missing = Boolean(
    section && selected && selected !== "new" && openKey === selected && !draft,
  );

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
      if (
        needle &&
        !`${item.question} ${item.answer} ${item.category}`.toLowerCase().includes(needle)
      ) {
        return false;
      }
      return true;
    });

  return (
    <div className="min-w-0 space-y-4">
      <HomeCmsHeader
        title="FAQ"
        description={tx("Manage the questions and answers shown on the home page and their display order.")}
        sectionId="faq"
        extra={
          <button
            type="button"
            onClick={() => setEdit("new")}
            className={cn(adminButtonClass.primary, "flex-1 justify-center sm:flex-none")}
          >
            <MaterialIcon name="add" className="text-[18px]" />
            {tx("Add question")}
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
          {tx("This question is no longer here.")}{" "}
          <button type="button" onClick={() => setEdit(null)} className="font-medium text-primary">
            {tx("Close")}
          </button>
        </p>
      ) : null}

      {section ? (
        <section
          aria-labelledby="faq-list-heading"
          className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-neutral-200/90"
        >
          {/* Clean Header */}
          <div className="flex flex-col gap-3 border-b border-neutral-100 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="faq-list-heading" className="truncate text-base font-semibold text-neutral-950">
                  {section.title || tx("Frequently asked questions")}
                </h2>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                  {items.length === 1 ? tx("1 question") : `${items.length} questions`}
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
                  {tx("Drag rows or use arrows to set the display order on the home page.")}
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
                values={{
                  kicker: section.kicker,
                  title: section.title,
                  subtitle: section.subtitle,
                  moreLabel: section.moreLabel,
                  moreHref: section.moreHref,
                }}
                fields={[
                  { name: "kicker", label: "Eyebrow" },
                  { name: "title", label: "Title" },
                  { name: "subtitle", label: "Subtitle", multiline: true, rows: 2, wide: true },
                  { name: "moreLabel", label: "More link label" },
                  { name: "moreHref", label: "More link" },
                ]}
                saveLabel="Save heading"
                onSave={saveCopy}
              />
            </div>
          ) : null}

          {/* Filter Pills + Search */}
          {items.length > 0 ? (
            <div className="flex flex-col gap-2.5 border-b border-neutral-100 bg-neutral-50/60 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div
                className="grid w-full grid-cols-3 rounded-xl bg-neutral-200/60 p-0.5 sm:inline-flex sm:w-auto sm:rounded-full"
                role="tablist"
                aria-label={tx("Filter questions")}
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

              <div className="flex items-center gap-2">
                {filtering ? (
                  <span className="hidden text-[11px] text-neutral-500 md:inline">
                    {tx("Clear filter to reorder")}
                  </span>
                ) : null}
                <label className="relative block w-full sm:w-64">
                  <MaterialIcon
                    name="search"
                    className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[16px] text-neutral-400"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={tx("Search questions or categories…")}
                    aria-label={tx("Search questions")}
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
              </div>
            </div>
          ) : null}

          {/* Body */}
          {items.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <span className="mx-auto grid size-10 place-items-center rounded-xl bg-neutral-100 text-neutral-400">
                <MaterialIcon name="help_outline" className="text-[20px]" />
              </span>
              <p className="mt-2.5 text-sm font-semibold text-neutral-950">{tx("No questions yet")}</p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-neutral-500">
                {tx("Add frequently asked questions so shoppers find quick answers on the home page.")}
              </p>
              <button
                type="button"
                onClick={() => setEdit("new")}
                className={cn(adminButtonClass.primary, "mt-4 h-9 px-3.5 text-xs")}
              >
                <MaterialIcon name="add" className="text-[17px]" />
                {tx("Add question")}
              </button>
            </div>
          ) : shownItems.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-xs font-medium text-neutral-600">{tx("No questions match this filter.")}</p>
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
                      <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center sm:gap-3">
                        <button
                          type="button"
                          draggable={!filtering}
                          disabled={filtering}
                          aria-label={`Drag to reorder ${item.question || "question"}`}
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

                        <span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-neutral-100 text-[11px] font-semibold tabular-nums text-neutral-500 sm:mt-0 sm:size-auto sm:w-5 sm:bg-transparent sm:text-right sm:text-xs sm:text-neutral-400">
                          {index + 1}
                        </span>

                        <button
                          id={`faq-${item.id}`}
                          type="button"
                          onClick={() => setEdit(item.id)}
                          className="flex min-w-0 flex-1 items-start gap-2.5 rounded-lg py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:items-center sm:gap-3"
                        >
                          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-neutral-100 text-neutral-600">
                            <MaterialIcon
                              name={CATEGORY_ICONS[item.category] ?? "help_outline"}
                              className="text-[18px]"
                            />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="line-clamp-2 text-sm font-medium text-neutral-950 sm:truncate sm:line-clamp-1">
                                {item.question || tx("Untitled question")}
                              </span>
                              {item.category ? (
                                <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-medium text-neutral-600">
                                  {item.category}
                                </span>
                              ) : null}
                              {!active ? (
                                <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                  {tx("Hidden")}
                                </span>
                              ) : null}
                            </span>
                            <span className="mt-0.5 block line-clamp-2 text-xs text-neutral-500 sm:truncate sm:line-clamp-1">
                              {item.answer || tx("No answer yet")}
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
                              ? `Hide ${item.question || "question"}`
                              : `Show ${item.question || "question"}`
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
                            label={`Edit ${item.question || "question"}`}
                            icon="edit"
                            onClick={() => setEdit(item.id)}
                          />
                          <IconButton
                            label={tx("Remove question")}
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

      {draft && baseline ? (
        <FormCloseGuard baseline={baseline} value={draft} onClose={() => setEdit(null)}>
          <AdminFormModal titleId="faq-drawer-title" size="sm">
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-100 px-5 py-4">
              <div className="min-w-0">
                <h2 id="faq-drawer-title" className="text-base font-semibold text-neutral-950">
                  {creating ? tx("Add question") : tx("Edit question")}
                </h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {creating ? tx("Add a question and answer for the home page.") : tx("Update this question.")}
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
                checked={draft.isActive !== false}
                onChange={(isActive) => setDraft({ ...draft, isActive })}
              />

              <div>
                <FieldLabel htmlFor={questionId}>
                  {tx("Question")} <span className="text-red-700">*</span>
                </FieldLabel>
                <input
                  id={questionId}
                  autoFocus
                  value={draft.question}
                  placeholder={tx("How do I place an order?")}
                  onChange={(event) => {
                    setDraft({ ...draft, question: event.target.value });
                    setErrors((current) => ({ ...current, question: undefined }));
                  }}
                  aria-invalid={errors.question ? true : undefined}
                  aria-describedby={errors.question ? `${questionId}-error` : undefined}
                  className={cn(adminFieldClass, errors.question && "border-red-400")}
                />
                {errors.question ? (
                  <div id={`${questionId}-error`}>
                    <FieldError message={errors.question} />
                  </div>
                ) : null}
              </div>

              <div>
                <FieldLabel htmlFor={`${questionId}-answer`}>
                  {tx("Answer")} <span className="text-red-700">*</span>
                </FieldLabel>
                <textarea
                  id={`${questionId}-answer`}
                  value={draft.answer}
                  rows={4}
                  placeholder={tx("The short answer customers should see")}
                  onChange={(event) => {
                    setDraft({ ...draft, answer: event.target.value });
                    setErrors((current) => ({ ...current, answer: undefined }));
                  }}
                  aria-invalid={errors.answer ? true : undefined}
                  aria-describedby={errors.answer ? `${questionId}-answer-error` : undefined}
                  className={cn(adminFieldClass, "h-auto py-2.5", errors.answer && "border-red-400")}
                />
                {errors.answer ? (
                  <div id={`${questionId}-answer-error`}>
                    <FieldError message={errors.answer} />
                  </div>
                ) : null}
              </div>

              <div>
                <FieldLabel htmlFor={`${questionId}-category`}>{tx("Category (optional)")}</FieldLabel>
                <input
                  id={`${questionId}-category`}
                  list={`${questionId}-category-list`}
                  value={draft.category}
                  placeholder={tx("e.g. ডেলিভারি সময়")}
                  onChange={(event) => setDraft({ ...draft, category: event.target.value })}
                  className={adminFieldClass}
                />
                <datalist id={`${questionId}-category-list`}>
                  {SUGGESTED_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SUGGESTED_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setDraft({ ...draft, category: cat })}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                        draft.category === cat
                          ? "bg-primary text-white"
                          : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200",
                      )}
                    >
                      <MaterialIcon name={CATEGORY_ICONS[cat] ?? "help_outline"} className="text-[13px]" />
                      {cat}
                    </button>
                  ))}
                </div>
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
                type="button"
                onClick={() => void save()}
                disabled={saving}
                className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
              >
                {saving ? tx("Saving…") : creating ? tx("Save question") : tx("Save changes")}
              </button>
            </div>
          </AdminFormModal>
        </FormCloseGuard>
      ) : null}
    </div>
  );
}

function draftFrom(item: FaqItem): FaqDraft {
  return {
    category: item.category,
    question: item.question,
    answer: item.answer,
    isActive: item.isActive,
  };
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
