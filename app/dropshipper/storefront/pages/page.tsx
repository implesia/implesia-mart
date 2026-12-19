"use client";

import { StorefrontSuiteBar } from "../_components/storefront-suite-bar";

import Link from "next/link";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import {
  createBuilderCustomPage,
  deleteBuilderCustomPage,
  getBuilderDraft,
  listPartnerStoreInquiries,
  markPartnerStoreInquiryRead,
  publishBuilderDraft,
  saveBuilderDraft,
  type BuilderVersionDetail,
  type StorefrontContactInquiryItem,
} from "@/lib/storefront-engine/builder-api";

import { useDropshipperPortal } from "../../_components/dropshipper-shell";

export default function StorefrontPagesManagerPage() {
  const { tx } = useI18n();
  const { subscription } = useDropshipperPortal();
  const isBusiness = subscription?.plan.slug === "business";

  const [draft, setDraft] = useState<BuilderVersionDetail | null>(null);
  const [inquiries, setInquiries] = useState<StorefrontContactInquiryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [newSlug, setNewSlug] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newSeoDesc, setNewSeoDesc] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [d, inq] = await Promise.all([
          getBuilderDraft(),
          listPartnerStoreInquiries().catch(() => []),
        ]);
        if (!active) return;
        setDraft(d);
        setInquiries(inq);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : tx("Failed to load pages."));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [tx]);

  async function handleTogglePage(pageKey: string, enabled: boolean) {
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      const updated = await saveBuilderDraft({
        pages: draft.pages.map((p, idx) => ({
          page_key: p.page_key,
          page_type: p.page_type,
          path: p.path,
          title: p.title,
          enabled: p.page_key === pageKey ? enabled : p.enabled,
          sort_order: idx,
          seo_config: p.seo_config,
          sections: p.sections,
        })),
      });
      setDraft(updated);
      setNotice(tx("Page visibility updated in draft."));
    } catch (err) {
      setError(err instanceof Error ? err.message : tx("Failed to update page."));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateCustomPage(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await createBuilderCustomPage({
        slug: newSlug.trim().toLowerCase(),
        title: newTitle.trim(),
        seo_description: newSeoDesc.trim(),
      });
      setDraft(updated);
      setNewSlug("");
      setNewTitle("");
      setNewSeoDesc("");
      setNotice(tx("Custom page created in draft!"));
    } catch (err) {
      setError(err instanceof Error ? err.message : tx("Could not create custom page."));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteCustomPage(pageKey: string) {
    if (!window.confirm(tx("Delete this custom page?"))) return;
    setBusy(true);
    setError("");
    try {
      const updated = await deleteBuilderCustomPage(pageKey);
      setDraft(updated);
      setNotice(tx("Custom page deleted."));
    } catch (err) {
      setError(err instanceof Error ? err.message : tx("Could not delete page."));
    } finally {
      setBusy(false);
    }
  }

  async function handlePublishTheme() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await publishBuilderDraft("Published from Store Pages");
      setNotice(tx("Theme published. Your draft page visibility is now live."));
    } catch (err) {
      setError(err instanceof Error ? err.message : tx("Could not publish the theme."));
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkRead(id: string) {
    try {
      const updated = await markPartnerStoreInquiryRead(id);
      setInquiries((prev) => prev.map((x) => (x.id === id ? updated : x)));
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="space-y-6">
      <StorefrontSuiteBar />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {tx("Store Pages")}
          </h1>
          <p className="text-xs text-slate-500">
            {tx("Enable or disable built-in pages (About, Contact, FAQ, Policies) or create Business-plan custom pages.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || loading || !draft}
            onClick={() => void handlePublishTheme()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <MaterialIcon name="publish" className="text-[15px]" />
            {busy ? tx("Publishing theme...") : tx("Publish Theme")}
          </button>
          <Link
            href="/dropshipper/storefront/customize"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b5e56] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#094c45]"
          >
            <MaterialIcon name="palette" className="text-[15px]" />
            {tx("Edit Sections in Customize")}
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
        <p className="font-bold">{tx("Draft")}</p>
        <p className="mt-0.5">
          {tx("Page visibility is saved in your draft. Publish the theme to make these pages live. Pages are not published one by one.")}
        </p>
      </div>

      {error ? (
        <div className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
          {notice}
        </div>
      ) : null}

      {loading || !draft ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          {tx("Loading store pages...")}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
          {draft.pages.map((p) => (
            <div
              key={p.page_key}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
            >
              <div>
                <p className="font-bold text-slate-900">{p.title}</p>
                <p className="font-mono text-[11px] text-slate-500">
                  {p.path} · {p.page_type}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {p.page_key !== "home" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleTogglePage(p.page_key, !p.enabled)}
                    className={
                      p.enabled
                        ? "rounded-lg bg-emerald-100 px-2.5 py-1 font-bold text-emerald-800"
                        : "rounded-lg bg-slate-100 px-2.5 py-1 font-bold text-slate-500"
                    }
                  >
                    {p.enabled ? tx("Enabled") : tx("Hidden")}
                  </button>
                ) : (
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-500">
                    {tx("Required")}
                  </span>
                )}
                {p.page_type === "custom" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDeleteCustomPage(p.page_key)}
                    className="rounded-lg border border-rose-200 px-2.5 py-1 font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    {tx("Delete")}
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Custom Pages (Business Plan Only) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {tx("Create Custom Page")}
            </h2>
            <p className="text-xs text-slate-500">
              {tx("Add custom landing or campaign pages at /p/your-slug (Business plan).")}
            </p>
          </div>
          {!isBusiness ? (
            <Link
              href="/dropshipper/billing"
              className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white"
            >
              {tx("Upgrade to Business")}
            </Link>
          ) : null}
        </div>
        <form onSubmit={handleCreateCustomPage} className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            disabled={!isBusiness || busy}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={tx("Page Title (e.g. Eid Offers)")}
            className="h-10 rounded-xl border border-slate-200 px-3 text-xs disabled:bg-slate-50"
          />
          <input
            type="text"
            required
            disabled={!isBusiness || busy}
            value={newSlug}
            onChange={(e) => setNewSlug(e.target.value)}
            placeholder={tx("URL Slug (e.g. eid-offers)")}
            className="h-10 rounded-xl border border-slate-200 px-3 font-mono text-xs disabled:bg-slate-50"
          />
          <button
            type="submit"
            disabled={!isBusiness || busy}
            className="h-10 rounded-xl bg-[#0b5e56] px-4 text-xs font-bold text-white hover:bg-[#094c45] disabled:opacity-40"
          >
            {tx("Add Custom Page")}
          </button>
        </form>
      </div>

      {/* Contact Page Inquiries Inbox */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">
          {tx("Contact Form Inquiries")} ({inquiries.filter((i) => !i.is_read).length} {tx("unread")})
        </h2>
        {inquiries.length === 0 ? (
          <p className="text-xs text-slate-400">
            {tx("No customer contact messages yet.")}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {inquiries.map((inq) => (
              <div key={inq.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                <div>
                  <p className="font-bold text-slate-900">
                    {inq.sender_name}{" "}
                    {inq.sender_phone ? (
                      <span className="font-normal text-slate-500">({inq.sender_phone})</span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-slate-700">{inq.message}</p>
                </div>
                {!inq.is_read ? (
                  <button
                    type="button"
                    onClick={() => void handleMarkRead(inq.id)}
                    className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {tx("Mark Read")}
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400">{tx("Read")}</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
