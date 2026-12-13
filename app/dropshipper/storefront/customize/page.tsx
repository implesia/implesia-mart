"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import {
  applyBuilderTemplate,
  createDraftPreviewToken,
  getBuilderDraft,
  listBuilderTemplates,
  listBuilderVersions,
  publishBuilderDraft,
  resetBuilderDefaults,
  restoreBuilderVersion,
  saveBuilderDraft,
  type BuilderTemplateItem,
  type BuilderVersionDetail,
  type BuilderVersionSummary,
} from "@/lib/storefront-engine/builder-api";
import { DEFAULT_STYLE_TOKENS, SECTION_REGISTRY } from "@/lib/storefront-engine/registry";
import type { SectionInstance, SectionType, StyleTokens } from "@/lib/storefront-engine/types";
import { cn } from "@/lib/utils";

import { useDropshipperPortal } from "../../_components/dropshipper-shell";
import {
  BusinessUpgradeModal,
  PremiumGraceBanner,
} from "../_components/premium-gating-ui";

type LeftMode = "sections" | "theme" | "templates" | "versions";

export default function StorefrontCustomizeEditorPage() {
  const { locale, tx } = useI18n();
  const { storeSlug, storePublished } = useDropshipperPortal();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [draft, setDraft] = useState<BuilderVersionDetail | null>(null);
  const [undoStack, setUndoStack] = useState<BuilderVersionDetail[]>([]);
  const [redoStack, setRedoStack] = useState<BuilderVersionDetail[]>([]);
  const [templates, setTemplates] = useState<BuilderTemplateItem[]>([]);
  const [versions, setVersions] = useState<BuilderVersionSummary[]>([]);

  const [loading, setLoading] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [leftMode, setLeftMode] = useState<LeftMode>("sections");
  const [mobileTab, setMobileTab] = useState<"editor" | "preview">("editor");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [activePageKey, setActivePageKey] = useState<string>("home");
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [addPickerOpen, setAddPickerOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [d, tpls, vers] = await Promise.all([
          getBuilderDraft(),
          listBuilderTemplates(),
          listBuilderVersions(),
        ]);
        if (!active) return;
        setDraft(d);
        setTemplates(tpls);
        setVersions(vers);
        if (d.pages.length > 0) {
          setActivePageKey(d.pages[0].page_key);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load editor.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  // Warn before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // Push live draft updates to preview iframe via postMessage (zero save round-trip)
  useEffect(() => {
    if (!draft || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      {
        type: "IMPLESIA_DRAFT_PREVIEW_UPDATE",
        pageKey: activePageKey,
        version: {
          version_number: draft.version_number,
          template_key: draft.template_key,
          style_tokens: draft.style_tokens,
          header_config: draft.header_config,
          footer_config: draft.footer_config,
          menus_config: draft.menus_config,
          pages: draft.pages.filter((p) => p.enabled),
        },
      },
      window.location.origin,
    );
  }, [draft, activePageKey]);

  const currentPage = useMemo(
    () => draft?.pages.find((p) => p.page_key === activePageKey) ?? draft?.pages[0] ?? null,
    [draft, activePageKey],
  );

  const selectedSection = useMemo(
    () => currentPage?.sections.find((s) => s.id === selectedSectionId) ?? null,
    [currentPage, selectedSectionId],
  );

  function mutateDraft(updater: (prev: BuilderVersionDetail) => BuilderVersionDetail) {
    setDraft((prev) => {
      if (!prev) return prev;
      setUndoStack((u) => [...u.slice(-19), prev]);
      setRedoStack([]);
      setDirty(true);
      return updater(prev);
    });
  }

  function handleUndo() {
    if (!draft || undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, draft]);
    setDraft(previous);
    setDirty(true);
  }

  function handleRedo() {
    if (!draft || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, draft]);
    setDraft(next);
    setDirty(true);
  }

  function updateCurrentPageSections(
    updater: (sections: SectionInstance[]) => SectionInstance[],
  ) {
    if (!currentPage) return;
    mutateDraft((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.page_key === currentPage.page_key ? { ...p, sections: updater(p.sections) } : p,
      ),
    }));
  }

  function moveSection(index: number, delta: -1 | 1) {
    updateCurrentPageSections((secs) => {
      const target = index + delta;
      if (target < 0 || target >= secs.length) return secs;
      const next = [...secs];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }

  function toggleSection(id: string) {
    updateCurrentPageSections((secs) =>
      secs.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
    );
  }

  function duplicateSection(sec: SectionInstance) {
    const seq = (currentPage?.sections.length ?? 0) + 1;
    const newId = `${sec.type}_copy_${seq}`;
    updateCurrentPageSections((secs) => [
      ...secs,
      { ...sec, id: newId, settings: { ...sec.settings }, blocks: [...sec.blocks] },
    ]);
    setSelectedSectionId(newId);
  }

  function removeSection(id: string) {
    updateCurrentPageSections((secs) => secs.filter((s) => s.id !== id));
    if (selectedSectionId === id) setSelectedSectionId(null);
  }

  function addSection(type: SectionType) {
    const spec = SECTION_REGISTRY[type];
    const defaults: Record<string, unknown> = {};
    for (const f of spec.fields) {
      if (f.default !== undefined) defaults[f.name] = f.default;
    }
    const seq = (currentPage?.sections.length ?? 0) + 1;
    const newId = `${type}_${seq}`;
    updateCurrentPageSections((secs) => [
      ...secs,
      {
        id: newId,
        type,
        variant: spec.variants[0] ?? "default",
        enabled: true,
        settings: defaults,
        blocks: [],
      },
    ]);
    setSelectedSectionId(newId);
    setAddPickerOpen(false);
  }

  function updateStyleToken<K extends keyof StyleTokens>(key: K, value: StyleTokens[K]) {
    mutateDraft((prev) => ({
      ...prev,
      style_tokens: { ...DEFAULT_STYLE_TOKENS, ...prev.style_tokens, [key]: value },
    }));
  }

  async function handleSaveDraft() {
    if (!draft) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await saveBuilderDraft({
        template_key: draft.template_key,
        style_tokens: draft.style_tokens,
        header_config: draft.header_config,
        footer_config: draft.footer_config,
        menus_config: draft.menus_config,
        pages: draft.pages.map((p, idx) => ({
          page_key: p.page_key,
          page_type: p.page_type,
          path: p.path,
          title: p.title,
          enabled: p.enabled,
          sort_order: idx,
          seo_config: p.seo_config,
          sections: p.sections,
        })),
        expected_updated_at: draft.updated_at,
      });
      setDraft(saved);
      setDirty(false);
      setNotice(tx("Draft saved."));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save draft.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish() {
    if (!draft) return;
    setPublishing(true);
    setError("");
    setNotice("");
    try {
      if (dirty) {
        await handleSaveDraft();
      }
      const published = await publishBuilderDraft("Published from Customize Editor");
      setDraft(published);
      setDirty(false);
      setConfirmPublish(false);
      const vers = await listBuilderVersions();
      setVersions(vers);
      setNotice(tx("Storefront published live!"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish storefront.");
    } finally {
      setPublishing(false);
    }
  }

  async function handleOpenSignedPreview() {
    try {
      const res = await createDraftPreviewToken();
      window.open(res.preview_path, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create preview link.");
    }
  }

  async function handleApplyTemplate(key: string) {
    setSaving(true);
    setError("");
    try {
      const next = await applyBuilderTemplate(key);
      setDraft(next);
      setDirty(false);
      setNotice(tx("Template applied (your content & products were preserved)."));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not apply template.");
    } finally {
      setSaving(false);
    }
  }

  async function handleResetDefaults() {
    if (!draft) return;
    if (!window.confirm(tx("Reset colors and homepage sections to template defaults?"))) return;
    setSaving(true);
    setError("");
    try {
      const next = await resetBuilderDefaults(draft.template_key);
      setDraft(next);
      setDirty(false);
      setNotice(tx("Reset to template defaults."));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset defaults.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRestoreVersion(versionId: string) {
    setSaving(true);
    setError("");
    try {
      const next = await restoreBuilderVersion(versionId);
      setDraft(next);
      setDirty(false);
      setNotice(tx("Version restored as a new draft."));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not restore version.");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !draft) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500">
        {error || tx("Loading Storefront Customize Editor...")}
      </div>
    );
  }

  const tokens = { ...DEFAULT_STYLE_TOKENS, ...draft.style_tokens };

  return (
    <div className="flex flex-col gap-3">
      <PremiumGraceBanner />
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-extrabold text-slate-900">
            {tx("Customize Store")}
          </span>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
              storePublished
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800",
            )}
          >
            {storePublished ? tx("Live") : tx("Draft")}
          </span>
          <span className="text-[11px] font-medium text-slate-500">
            {dirty ? tx("Unsaved changes") : tx("All changes saved")}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title={tx("Undo")}
            className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <MaterialIcon name="undo" className="text-[16px]" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title={tx("Redo")}
            className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <MaterialIcon name="redo" className="text-[16px]" />
          </button>
          <button
            type="button"
            onClick={() => setViewport(viewport === "desktop" ? "mobile" : "desktop")}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MaterialIcon
              name={viewport === "desktop" ? "mobile" : "desktop_windows"}
              className="text-[15px]"
            />
            {viewport === "desktop" ? tx("Mobile") : tx("Desktop")}
          </button>
          <button
            type="button"
            onClick={() => void handleOpenSignedPreview()}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {tx("Preview")}
          </button>
          <button
            type="button"
            disabled={saving || !dirty}
            onClick={() => void handleSaveDraft()}
            className="rounded-lg border border-[#0b5e56] bg-white px-3 py-1.5 text-xs font-bold text-[#0b5e56] hover:bg-[#d6f7f5]/40 disabled:opacity-50"
          >
            {saving ? tx("Saving...") : tx("Save Draft")}
          </button>
          <button
            type="button"
            disabled={publishing}
            onClick={() => setConfirmPublish(true)}
            className="rounded-lg bg-[#0b5e56] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#094c45] disabled:opacity-50"
          >
            {publishing ? tx("Publishing...") : tx("Publish")}
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-xl bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700">
          {notice}
        </div>
      ) : null}

      {/* Mobile Panel/Preview Tabs */}
      <div className="flex gap-1 rounded-xl bg-slate-100 p-1 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("editor")}
          className={cn(
            "flex-1 rounded-lg py-1.5 text-xs font-bold",
            mobileTab === "editor" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600",
          )}
        >
          {tx("Editor")}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("preview")}
          className={cn(
            "flex-1 rounded-lg py-1.5 text-xs font-bold",
            mobileTab === "preview" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600",
          )}
        >
          {tx("Live Preview")}
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        {/* Left Editor Panel */}
        <div
          className={cn(
            "space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs",
            mobileTab === "preview" ? "hidden lg:block" : "block",
          )}
        >
          {/* Left Mode Tabs */}
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-bold">
            {(
              [
                ["sections", "Sections"],
                ["theme", "Theme"],
                ["templates", "Templates"],
                ["versions", "History"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setLeftMode(id)}
                className={cn(
                  "rounded-lg py-1.5 transition",
                  leftMode === id ? "bg-white text-slate-900 shadow-2xs" : "text-slate-600",
                )}
              >
                {tx(label)}
              </button>
            ))}
          </div>

          {leftMode === "sections" && currentPage ? (
            <div className="space-y-3">
              {/* Page Selector */}
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  {tx("Page")}
                </label>
                <select
                  value={activePageKey}
                  onChange={(e) => {
                    setActivePageKey(e.target.value);
                    setSelectedSectionId(null);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
                >
                  {draft.pages.map((p) => (
                    <option key={p.page_key} value={p.page_key}>
                      {p.title} ({p.path})
                    </option>
                  ))}
                </select>
              </div>

              {/* Ordered Section List */}
              <div className="space-y-1.5">
                {currentPage.sections.map((sec, idx) => {
                  const spec = SECTION_REGISTRY[sec.type];
                  const active = sec.id === selectedSectionId;
                  return (
                    <div
                      key={sec.id}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs transition",
                        active
                          ? "border-[#0b5e56] bg-[#d6f7f5]/30"
                          : "border-slate-200 hover:bg-slate-50",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedSectionId(active ? null : sec.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <span className="truncate font-bold text-slate-800">
                          {(locale === "bn" ? spec?.label_bn : spec?.label_en) ?? sec.type}
                        </span>
                        <span className="text-[10px] text-slate-400">{sec.variant}</span>
                      </button>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => moveSection(idx, -1)}
                          disabled={idx === 0}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                          aria-label={tx("Move up")}
                        >
                          <MaterialIcon name="arrow_upward" className="text-[14px]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSection(idx, 1)}
                          disabled={idx === currentPage.sections.length - 1}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                          aria-label={tx("Move down")}
                        >
                          <MaterialIcon name="arrow_downward" className="text-[14px]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSection(sec.id)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200"
                          aria-label={tx("Toggle visibility")}
                        >
                          <MaterialIcon
                            name={sec.enabled ? "visibility" : "visibility_off"}
                            className="text-[14px]"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateSection(sec)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-200"
                          aria-label={tx("Duplicate")}
                        >
                          <MaterialIcon name="content_copy" className="text-[14px]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeSection(sec.id)}
                          className="rounded p-1 text-rose-500 hover:bg-rose-50"
                          aria-label={tx("Remove")}
                        >
                          <MaterialIcon name="delete" className="text-[14px]" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setAddPickerOpen((v) => !v)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#0b5e56] py-2 text-xs font-bold text-[#0b5e56] hover:bg-[#d6f7f5]/30"
              >
                <MaterialIcon name="add" className="text-[16px]" />
                {tx("Add Section")}
              </button>

              {addPickerOpen ? (
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  {Object.values(SECTION_REGISTRY)
                    .filter((spec) => spec.allowed_pages.includes(currentPage.page_type))
                    .map((spec) => (
                      <button
                        key={spec.type}
                        type="button"
                        onClick={() => addSection(spec.type)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-left text-[11px] font-semibold text-slate-800 hover:border-[#0b5e56]"
                      >
                        {locale === "bn" ? spec.label_bn : spec.label_en}
                      </button>
                    ))}
                </div>
              ) : null}

              {/* Schema-Driven Selected Section Settings Form */}
              {selectedSection ? (
                <div className="space-y-3 rounded-xl border border-[#0b5e56]/30 bg-slate-50/70 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-extrabold text-slate-900">
                      {(locale === "bn"
                        ? SECTION_REGISTRY[selectedSection.type]?.label_bn
                        : SECTION_REGISTRY[selectedSection.type]?.label_en) ??
                        selectedSection.type}
                    </p>
                    <select
                      value={selectedSection.variant}
                      onChange={(e) =>
                        updateCurrentPageSections((secs) =>
                          secs.map((s) =>
                            s.id === selectedSection.id ? { ...s, variant: e.target.value } : s,
                          ),
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold"
                    >
                      {(SECTION_REGISTRY[selectedSection.type]?.variants ?? ["default"]).map(
                        (v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  {(SECTION_REGISTRY[selectedSection.type]?.fields ?? []).map((field) => {
                    const val = selectedSection.settings[field.name];
                    const setVal = (nextVal: unknown) =>
                      updateCurrentPageSections((secs) =>
                        secs.map((s) =>
                          s.id === selectedSection.id
                            ? { ...s, settings: { ...s.settings, [field.name]: nextVal } }
                            : s,
                        ),
                      );

                    if (field.kind === "boolean") {
                      return (
                        <label
                          key={field.name}
                          className="flex items-center justify-between text-xs font-semibold text-slate-700"
                        >
                          <span>{field.name}</span>
                          <input
                            type="checkbox"
                            checked={Boolean(val)}
                            onChange={(e) => setVal(e.target.checked)}
                          />
                        </label>
                      );
                    }
                    if (field.kind === "select" && field.options) {
                      return (
                        <div key={field.name} className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-600">
                            {field.name}
                          </label>
                          <select
                            value={String(val ?? field.default ?? "")}
                            onChange={(e) => setVal(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                          >
                            {field.options.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    }
                    if (field.kind === "textarea" || field.kind === "rich_text") {
                      return (
                        <div key={field.name} className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-600">
                            {field.name}
                          </label>
                          <textarea
                            rows={3}
                            value={String(val ?? "")}
                            onChange={(e) => setVal(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      );
                    }
                    if (field.kind === "number") {
                      return (
                        <div key={field.name} className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-600">
                            {field.name}
                          </label>
                          <input
                            type="number"
                            value={Number(val ?? field.default ?? 6)}
                            onChange={(e) => setVal(Number(e.target.value))}
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      );
                    }
                    if (field.kind === "link") {
                      const linkObj =
                        val && typeof val === "object"
                          ? (val as { kind?: string; value?: string })
                          : { kind: "page_ref", value: "/" };
                      return (
                        <div key={field.name} className="space-y-1">
                          <label className="text-[11px] font-semibold text-slate-600">
                            {field.name} (Path / URL)
                          </label>
                          <input
                            type="text"
                            value={String(linkObj.value ?? "/")}
                            onChange={(e) =>
                              setVal({ kind: "page_ref", value: e.target.value, label: "" })
                            }
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      );
                    }
                    return (
                      <div key={field.name} className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-600">
                          {field.name}
                          {field.kind === "image"
                            ? " (JPG/PNG/WebP, max 5MB, /media/...)"
                            : ""}
                        </label>
                        <input
                          type="text"
                          value={String(val ?? "")}
                          onChange={(e) => setVal(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}

          {leftMode === "theme" ? (
            <div className="space-y-3 text-xs">
              {(
                [
                  ["primary_color", "Primary Color"],
                  ["secondary_color", "Secondary Color"],
                  ["accent_color", "Accent Color"],
                  ["button_color", "Button Color"],
                  ["header_bg", "Header Background"],
                  ["background_color", "Page Background"],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700">{tx(label)}</span>
                  <input
                    type="color"
                    value={tokens[key]}
                    onChange={(e) => updateStyleToken(key, e.target.value)}
                    className="h-8 w-14 cursor-pointer rounded border border-slate-200"
                  />
                </div>
              ))}

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">{tx("Corner Radius")}</label>
                <select
                  value={tokens.radius}
                  onChange={(e) =>
                    updateStyleToken("radius", e.target.value as StyleTokens["radius"])
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                >
                  <option value="none">None</option>
                  <option value="sm">Small</option>
                  <option value="md">Medium</option>
                  <option value="lg">Large</option>
                  <option value="full">Full</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">{tx("Density")}</label>
                <select
                  value={tokens.density}
                  onChange={(e) =>
                    updateStyleToken("density", e.target.value as StyleTokens["density"])
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                >
                  <option value="compact">Compact</option>
                  <option value="comfortable">Comfortable</option>
                  <option value="spacious">Spacious</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => void handleResetDefaults()}
                className="w-full rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                {tx("Reset to Template Defaults")}
              </button>
            </div>
          ) : null}

          {leftMode === "templates" ? (
            <div className="space-y-2.5">
              {templates.map((tpl) => {
                const isCurrent = draft.template_key === tpl.key;
                return (
                  <div
                    key={tpl.key}
                    className={cn(
                      "rounded-xl border p-3 text-xs",
                      isCurrent ? "border-[#0b5e56] bg-[#d6f7f5]/25" : "border-slate-200",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-slate-900">
                        {locale === "bn" ? tpl.name_bn : tpl.name_en}
                      </p>
                      {isCurrent ? (
                        <span className="rounded-full bg-[#0b5e56] px-2 py-0.5 text-[10px] font-bold text-white">
                          {tx("Active")}
                        </span>
                      ) : tpl.locked ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          {tx("Business")}
                        </span>
                      ) : null}
                    </div>
                    {locale === "bn" && tpl.description_bn ? (
                      <p className="mt-1 text-[11px] text-slate-500">{tpl.description_bn}</p>
                    ) : null}
                    <div className="mt-2 flex items-center gap-2">
                      {tpl.locked ? (
                        <button
                          type="button"
                          onClick={() => setUpgradeModalOpen(true)}
                          className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-600"
                        >
                          {tx("Upgrade to Business")}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isCurrent || saving}
                          onClick={() => void handleApplyTemplate(tpl.key)}
                          className="rounded-lg bg-[#0b5e56] px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40"
                        >
                          {isCurrent ? tx("Selected") : tx("Apply Template")}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          {leftMode === "versions" ? (
            <div className="space-y-2">
              {versions.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  {tx("No published versions yet.")}
                </p>
              ) : (
                versions.map((ver) => (
                  <div
                    key={ver.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        v{ver.version_number} · {ver.status}
                      </p>
                      <p className="text-[11px] text-slate-500">{ver.template_key}</p>
                    </div>
                    {ver.status !== "draft" ? (
                      <button
                        type="button"
                        onClick={() => void handleRestoreVersion(ver.id)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {tx("Restore")}
                      </button>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          ) : null}
        </div>

        {/* Right Live Preview Pane */}
        <div
          className={cn(
            "flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-100 p-3",
            mobileTab === "editor" ? "hidden lg:flex" : "flex",
          )}
        >
          {storeSlug ? (
            <iframe
              ref={iframeRef}
              title="Storefront Live Preview"
              src={`/preview/store/${encodeURIComponent(storeSlug)}`}
              className={cn(
                "h-[75vh] rounded-xl border border-slate-300 bg-white shadow-sm transition-all",
                viewport === "mobile" ? "w-[375px] max-w-full" : "w-full",
              )}
            />
          ) : (
            <div className="flex h-96 items-center justify-center text-xs text-slate-500">
              {tx("Set up your store slug to enable live preview.")}
            </div>
          )}
        </div>
      </div>

      {/* Publish Confirmation Modal */}
      {confirmPublish ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setConfirmPublish(false)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-bold text-slate-900">
              {tx("Publish Storefront Changes?")}
            </h2>
            <p className="text-xs text-slate-600">
              {tx("Publishing creates a new version snapshot and makes your draft template, theme colors, and section layout live immediately.")}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmPublish(false)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                {tx("Cancel")}
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handlePublish()}
                className="rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-bold text-white hover:bg-[#094c45] disabled:opacity-50"
              >
                {publishing ? tx("Publishing...") : tx("Confirm Publish")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <BusinessUpgradeModal
        open={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
      />
    </div>
  );
}
