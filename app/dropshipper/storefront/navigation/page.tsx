"use client";

import { StorefrontSuiteBar } from "../_components/storefront-suite-bar";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { copyrightLine } from "@/lib/footer-view";
import { useI18n } from "@/lib/i18n/provider";
import {
  getMyStore,
  updateMyStore,
  type StoreFooterConfig,
  type StoreNavbarConfig,
} from "@/lib/mart-api/dropshipper-store";
import {
  listBuilderLinkTargets,
  type BuilderLinkTarget,
} from "@/lib/storefront-engine/builder-api";

const DEFAULT_LINK_TARGETS: BuilderLinkTarget[] = [
  { kind: "page_ref", value: "/", label_bn: "হোম পেজ", label_en: "Home", group: "system" },
  { kind: "page_ref", value: "/products", label_bn: "সকল পণ্য", label_en: "Products", group: "system" },
  { kind: "page_ref", value: "/order-status", label_bn: "অর্ডার ট্র্যাক করুন", label_en: "Track Order", group: "system" },
  { kind: "page_ref", value: "/warranty-claim", label_bn: "ওয়ারেন্টি ক্লেইম", label_en: "Warranty Claim", group: "system" },
  { kind: "page_ref", value: "/about", label_bn: "আমাদের সম্পর্কে", label_en: "About Us", group: "page" },
  { kind: "page_ref", value: "/contact", label_bn: "যোগাযোগ", label_en: "Contact", group: "page" },
  { kind: "page_ref", value: "/faqs", label_bn: "সাধারণ প্রশ্নোত্তর", label_en: "FAQ", group: "page" },
  { kind: "page_ref", value: "/policies", label_bn: "রিটার্ন ও প্রাইভেসি নীতিমালা", label_en: "Policies", group: "page" },
];

const DEFAULT_NAV: StoreNavbarConfig = {
  links: [
    { label: "Home", href: "/" },
    { label: "Products", href: "/products" },
    { label: "Track Order", href: "/order-status" },
    { label: "Contact", href: "/contact" },
  ],
  showSearch: true,
  showCart: true,
  sticky: true,
};

const DEFAULT_FOOTER: StoreFooterConfig = {
  aboutText: "Quality products delivered nationwide with Cash on Delivery.",
  quickLinks: [
    { label: "About Us", href: "/about" },
    { label: "Contact", href: "/contact" },
    { label: "FAQ", href: "/faqs" },
    { label: "Policies", href: "/policies" },
    { label: "Track Order", href: "/order-status" },
    { label: "Warranty Claim", href: "/warranty-claim" },
  ],
  showSocial: true,
  showWhatsapp: true,
  copyrightText: "© {year} All rights reserved.",
};

function LinkPickerSelect({
  value,
  targets,
  onChange,
}: {
  value: string;
  targets: BuilderLinkTarget[];
  onChange: (nextHref: string) => void;
}) {
  const known = targets.some((t) => t.value === value);
  return (
    <div className="flex gap-1.5">
      <select
        value={known ? value : "__custom__"}
        onChange={(e) => {
          if (e.target.value !== "__custom__") onChange(e.target.value);
        }}
        className="w-40 shrink-0 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#0b5e56] focus:outline-none"
      >
        {targets.map((t) => (
          <option key={t.value} value={t.value}>
            {t.label_en} ({t.value})
          </option>
        ))}
        <option value="__custom__">Custom URL / tel / mailto</option>
      </select>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="/path or https://..."
        className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-1.5 font-mono text-xs focus:border-[#0b5e56] focus:outline-none"
      />
    </div>
  );
}

export default function StorefrontNavigationCmsPage() {
  const { tx } = useI18n();
  const [navbar, setNavbar] = useState<StoreNavbarConfig>(DEFAULT_NAV);
  const [footer, setFooter] = useState<StoreFooterConfig>(DEFAULT_FOOTER);
  const [targets, setTargets] = useState<BuilderLinkTarget[]>(DEFAULT_LINK_TARGETS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [store, linkTargets] = await Promise.all([
          getMyStore(),
          listBuilderLinkTargets().catch(() => DEFAULT_LINK_TARGETS),
        ]);
        if (!active) return;
        if (store.navbarConfig) setNavbar(store.navbarConfig);
        if (store.footerConfig) setFooter(store.footerConfig);
        if (linkTargets.length > 0) setTargets(linkTargets);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load navigation config.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  function moveNavLink(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= navbar.links.length) return;
    setNavbar((prev) => {
      const next = [...prev.links];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, links: next };
    });
  }

  function moveFooterLink(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= footer.quickLinks.length) return;
    setFooter((prev) => {
      const next = [...prev.quickLinks];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, quickLinks: next };
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      await updateMyStore({ navbarConfig: navbar, footerConfig: footer });
      setSavedMsg("Navigation and footer menus saved.");
      setTimeout(() => setSavedMsg(""), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center text-xs text-slate-500">
        {tx("Loading Navigation Editor...")}
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="w-full space-y-5">
      <StorefrontSuiteBar />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {tx("Navigation & Footer Menus")}
          </h1>
          <p className="text-xs text-slate-500">
            {tx("Pick real store pages (including Track Order & Warranty Claim), reorder menu items, and customize your footer.")}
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

      {/* Header Menu */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">{tx("Header Menu")}</h2>
          <button
            type="button"
            onClick={() =>
              setNavbar((prev) => ({
                ...prev,
                links: [...prev.links, { label: "Track Order", href: "/order-status" }],
              }))
            }
            className="rounded-lg border border-[#2bc0b5] bg-[#d6f7f5]/50 px-2.5 py-1 text-xs font-bold text-[#0b5e56] hover:bg-[#d6f7f5]"
          >
            {tx("+ Add Menu Item")}
          </button>
        </div>

        <div className="flex flex-wrap gap-5 text-xs font-semibold text-slate-700">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={navbar.sticky}
              onChange={(e) => setNavbar((p) => ({ ...p, sticky: e.target.checked }))}
              className="h-4 w-4 accent-[#0b5e56]"
            />
            {tx("Sticky Navbar")}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={navbar.showSearch}
              onChange={(e) => setNavbar((p) => ({ ...p, showSearch: e.target.checked }))}
              className="h-4 w-4 accent-[#0b5e56]"
            />
            {tx("Show Product Search")}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={navbar.showCart}
              onChange={(e) => setNavbar((p) => ({ ...p, showCart: e.target.checked }))}
              className="h-4 w-4 accent-[#0b5e56]"
            />
            {tx("Show Cart Button")}
          </label>
        </div>

        <div className="space-y-2">
          {navbar.links.map((link, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-[180px_1fr_auto]">
              <input
                type="text"
                value={link.label}
                onChange={(e) =>
                  setNavbar((p) => ({
                    ...p,
                    links: p.links.map((l, i) => (i === idx ? { ...l, label: e.target.value } : l)),
                  }))
                }
                placeholder={tx("Label")}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0b5e56] focus:outline-none"
              />
              <LinkPickerSelect
                value={link.href}
                targets={targets}
                onChange={(href) =>
                  setNavbar((p) => ({
                    ...p,
                    links: p.links.map((l, i) => (i === idx ? { ...l, href } : l)),
                  }))
                }
              />
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => moveNavLink(idx, -1)}
                  disabled={idx === 0}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                >
                  <MaterialIcon name="arrow_upward" className="text-[16px]" />
                </button>
                <button
                  type="button"
                  onClick={() => moveNavLink(idx, 1)}
                  disabled={idx === navbar.links.length - 1}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                >
                  <MaterialIcon name="arrow_downward" className="text-[16px]" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setNavbar((p) => ({ ...p, links: p.links.filter((_, i) => i !== idx) }))
                  }
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <MaterialIcon name="delete" className="text-[18px]" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer Menu */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">{tx("Footer Links & Info")}</h2>
          <button
            type="button"
            onClick={() =>
              setFooter((prev) => ({
                ...prev,
                quickLinks: [...prev.quickLinks, { label: "About Us", href: "/about" }],
              }))
            }
            className="rounded-lg border border-[#2bc0b5] bg-[#d6f7f5]/50 px-2.5 py-1 text-xs font-bold text-[#0b5e56] hover:bg-[#d6f7f5]"
          >
            {tx("+ Add Footer Link")}
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Footer About Text")}
            </label>
            <textarea
              rows={2}
              value={footer.aboutText}
              onChange={(e) => setFooter((p) => ({ ...p, aboutText: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#0b5e56] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {tx("Copyright Line")}
            </label>
            <input
              type="text"
              value={footer.copyrightText}
              onChange={(e) => setFooter((p) => ({ ...p, copyrightText: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0b5e56] focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              {tx("Use")} <code className="rounded bg-slate-100 px-1 py-0.5 text-[10px]">{"{year}"}</code>{" "}
              {tx("for the current year — renders as")}{" "}
              <span className="font-medium text-slate-700">
                {copyrightLine(footer.copyrightText, new Date().getFullYear()) || "—"}
              </span>
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {footer.quickLinks.map((link, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-[180px_1fr_auto]">
              <input
                type="text"
                value={link.label}
                onChange={(e) =>
                  setFooter((p) => ({
                    ...p,
                    quickLinks: p.quickLinks.map((l, i) =>
                      i === idx ? { ...l, label: e.target.value } : l,
                    ),
                  }))
                }
                placeholder={tx("Label")}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0b5e56] focus:outline-none"
              />
              <LinkPickerSelect
                value={link.href}
                targets={targets}
                onChange={(href) =>
                  setFooter((p) => ({
                    ...p,
                    quickLinks: p.quickLinks.map((l, i) => (i === idx ? { ...l, href } : l)),
                  }))
                }
              />
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => moveFooterLink(idx, -1)}
                  disabled={idx === 0}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                >
                  <MaterialIcon name="arrow_upward" className="text-[16px]" />
                </button>
                <button
                  type="button"
                  onClick={() => moveFooterLink(idx, 1)}
                  disabled={idx === footer.quickLinks.length - 1}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                >
                  <MaterialIcon name="arrow_downward" className="text-[16px]" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setFooter((p) => ({
                      ...p,
                      quickLinks: p.quickLinks.filter((_, i) => i !== idx),
                    }))
                  }
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <MaterialIcon name="delete" className="text-[18px]" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </form>
  );
}
