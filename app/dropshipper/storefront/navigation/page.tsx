"use client";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  getMyStore,
  updateMyStore,
  type StoreFooterConfig,
  type StoreNavbarConfig,
} from "@/lib/mart-api/dropshipper-store";
import { useI18n } from "@/lib/i18n/provider";

const DEFAULT_NAV: StoreNavbarConfig = {
  links: [
    { label: "Home", href: "#top" },
    { label: "Products", href: "#products" },
    { label: "Contact", href: "#footer" },
  ],
  showSearch: true,
  showCart: true,
  sticky: true,
};

const DEFAULT_FOOTER: StoreFooterConfig = {
  aboutText: "Quality products delivered nationwide with Cash on Delivery.",
  quickLinks: [
    { label: "About Us", href: "#about" },
    { label: "Return Policy", href: "#returns" },
    { label: "Privacy Policy", href: "#privacy" },
  ],
  showSocial: true,
  showWhatsapp: true,
  copyrightText: "© {year} All rights reserved.",
};

export default function StorefrontNavigationCmsPage() {
  const { tx } = useI18n();
  const [navbar, setNavbar] = useState<StoreNavbarConfig>(DEFAULT_NAV);
  const [footer, setFooter] = useState<StoreFooterConfig>(DEFAULT_FOOTER);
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
        if (store.navbarConfig) setNavbar(store.navbarConfig);
        if (store.footerConfig) setFooter(store.footerConfig);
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

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      await updateMyStore({ navbarConfig: navbar, footerConfig: footer });
      setSavedMsg("Navbar and footer settings saved to your live storefront.");
      setTimeout(() => setSavedMsg(""), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-xs text-slate-500">{tx("Loading Navbar &amp; Footer CMS...")}</div>;
  }

  return (
    <form onSubmit={handleSave} className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{tx("Navbar &amp; Footer CMS")}</h1>
          <p className="text-xs text-slate-500">
            {tx("Customize top navigation menu links, sticky behavior, footer links, and copyright text for your storefront.")}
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

      {/* Navbar Section */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">{tx("Top Navigation Bar")}</h2>
          <button
            type="button"
            onClick={() =>
              setNavbar((prev) => ({
                ...prev,
                links: [...prev.links, { label: "New Link", href: "#products" }],
              }))
            }
            className="rounded-lg border border-[#2bc0b5] bg-[#d6f7f5]/50 px-2.5 py-1 text-xs font-bold text-[#0b5e56] hover:bg-[#d6f7f5]"
          >
            {tx("+ Add Nav Link")}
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
            <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input
                type="text"
                value={link.label}
                onChange={(e) =>
                  setNavbar((p) => ({
                    ...p,
                    links: p.links.map((l, i) => (i === idx ? { ...l, label: e.target.value } : l)),
                  }))
                }
                placeholder={tx("Label (e.g. Shop All)")}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0b5e56] focus:outline-none"
              />
              <input
                type="text"
                value={link.href}
                onChange={(e) =>
                  setNavbar((p) => ({
                    ...p,
                    links: p.links.map((l, i) => (i === idx ? { ...l, href: e.target.value } : l)),
                  }))
                }
                placeholder={tx("#products or /path")}
                className="rounded-xl border border-slate-300 px-3 py-1.5 font-mono text-xs focus:border-[#0b5e56] focus:outline-none"
              />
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
          ))}
        </div>
      </section>

      {/* Footer Section */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">{tx("Storefront Footer")}</h2>
          <button
            type="button"
            onClick={() =>
              setFooter((prev) => ({
                ...prev,
                quickLinks: [...prev.quickLinks, { label: "Quick Link", href: "#about" }],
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
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#0b5e56] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-5 text-xs font-semibold text-slate-700">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={footer.showSocial}
              onChange={(e) => setFooter((p) => ({ ...p, showSocial: e.target.checked }))}
              className="h-4 w-4 accent-[#0b5e56]"
            />
            {tx("Show Social Media Links")}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={footer.showWhatsapp}
              onChange={(e) => setFooter((p) => ({ ...p, showWhatsapp: e.target.checked }))}
              className="h-4 w-4 accent-[#0b5e56]"
            />
            {tx("Show WhatsApp Floating CTA")}
          </label>
        </div>

        <div className="space-y-2">
          {footer.quickLinks.map((link, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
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
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0b5e56] focus:outline-none"
              />
              <input
                type="text"
                value={link.href}
                onChange={(e) =>
                  setFooter((p) => ({
                    ...p,
                    quickLinks: p.quickLinks.map((l, i) =>
                      i === idx ? { ...l, href: e.target.value } : l,
                    ),
                  }))
                }
                className="rounded-xl border border-slate-300 px-3 py-1.5 font-mono text-xs focus:border-[#0b5e56] focus:outline-none"
              />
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
          ))}
        </div>
      </section>
    </form>
  );
}
