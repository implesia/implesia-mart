"use client";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  getMyStore,
  updateMyStore,
  type StorePagesConfig,
  type StoreSectionConfig,
} from "@/lib/mart-api/dropshipper-store";
import { useI18n } from "@/lib/i18n/provider";

const DEFAULT_PAGES: StorePagesConfig = {
  about: "",
  faq: "",
  returnPolicy: "",
  privacyPolicy: "",
};

export default function StorefrontSectionsPagesCms() {
  const { tx } = useI18n();
  const [sections, setSections] = useState<StoreSectionConfig[]>([]);
  const [pages, setPages] = useState<StorePagesConfig>(DEFAULT_PAGES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const store = await getMyStore();
        if (!active) return;
        setSections([...store.sectionsConfig].sort((a, b) => a.order - b.order));
        if (store.pagesConfig) setPages(store.pagesConfig);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load sections & pages.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  function moveSection(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next.map((s, idx) => ({ ...s, order: idx }));
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      await updateMyStore({ sectionsConfig: sections, pagesConfig: pages });
      setSavedMsg("Homepage sections and policy pages saved.");
      setTimeout(() => setSavedMsg(""), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save changes.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-xs text-slate-500">{tx("Loading Sections &amp; Pages CMS...")}</div>;
  }

  return (
    <form onSubmit={handleSave} className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{tx("Sections &amp; Pages")}</h1>
          <p className="text-xs text-slate-500">
            {tx("Reorder or toggle homepage sections and edit your store&apos;s About, FAQ, Return Policy, and Privacy Policy content.")}
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[#0b5e56] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#094c45] disabled:opacity-50"
        >
          {saving ? tx("Saving...") : tx("Save Changes")}
        </button>
      </div>

      {savedMsg ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {savedMsg}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Homepage Sections */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h2 className="text-sm font-bold text-slate-900">{tx("Homepage Section Layout")}</h2>
        <div className="space-y-2">
          {sections.map((sec, idx) => (
            <div
              key={sec.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3"
            >
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={sec.enabled}
                  onChange={(e) =>
                    setSections((prev) =>
                      prev.map((s) => (s.id === sec.id ? { ...s, enabled: e.target.checked } : s)),
                    )
                  }
                  className="h-4 w-4 accent-[#0b5e56]"
                />
                <div>
                  <p className="text-xs font-bold capitalize text-slate-900">
                    {sec.title || sec.type.replaceAll("_", " ")}
                  </p>
                  <p className="font-mono text-[10px] text-slate-400">{sec.type}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveSection(idx, -1)}
                  className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                  aria-label={tx("Move up")}
                >
                  <MaterialIcon name="arrow_upward" className="text-[15px]" />
                </button>
                <button
                  type="button"
                  disabled={idx === sections.length - 1}
                  onClick={() => moveSection(idx, 1)}
                  className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                  aria-label={tx("Move down")}
                >
                  <MaterialIcon name="arrow_downward" className="text-[15px]" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Policy & Info Pages */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <h2 className="text-sm font-bold text-slate-900">{tx("Storefront Policy &amp; Info Pages")}</h2>
        {(
          [
            ["about", "About Us", "Tell shoppers about your brand, quality promise, and helpline..."],
            ["faq", "Frequently Asked Questions (FAQ)", "Delivery time, COD rules, warranty info..."],
            ["returnPolicy", "Return & Replacement Policy", "3-day easy return or replacement policy..."],
            ["privacyPolicy", "Privacy Policy", "How customer phone and address data are handled..."],
          ] as const
        ).map(([field, label, placeholder]) => (
          <div key={field}>
            <label className="mb-1 block text-xs font-semibold text-slate-700">{label}</label>
            <textarea
              rows={3}
              value={pages[field]}
              onChange={(e) => setPages((p) => ({ ...p, [field]: e.target.value }))}
              placeholder={placeholder}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#0b5e56] focus:outline-none"
            />
          </div>
        ))}
      </section>
    </form>
  );
}
