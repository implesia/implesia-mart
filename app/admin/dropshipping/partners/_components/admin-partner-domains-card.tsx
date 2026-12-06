"use client";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { adminButtonClass, adminFieldClass } from "@/app/admin/_components/admin-ui";
import { useI18n } from "@/lib/i18n/provider";
import {
  adminAddPartnerDomain,
  adminCheckPartnerDomain,
  adminListPartnerDomains,
  adminRemovePartnerDomain,
  adminSetPartnerPrimaryDomain,
  type StoreCustomDomainItem,
} from "@/lib/storefront-engine/domain-api";

function statusBadge(item: StoreCustomDomainItem): { label: string; cls: string } {
  if (item.status === "active" && item.ssl_status === "active") {
    return { label: "Live (SSL Active)", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  }
  if (item.status === "active" || item.ssl_status === "initializing" || item.ssl_status === "pending_validation") {
    return { label: "Securing (SSL)", cls: "bg-sky-50 text-sky-700 border-sky-200" };
  }
  if (item.status === "verifying") {
    return { label: "Verifying DNS", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" };
  }
  if (item.status === "failed") {
    return { label: "Failed", cls: "bg-rose-50 text-rose-700 border-rose-200" };
  }
  if (item.status === "suspended") {
    return { label: "Suspended", cls: "bg-amber-50 text-amber-800 border-amber-200" };
  }
  return { label: "Waiting for DNS", cls: "bg-amber-50 text-amber-700 border-amber-200" };
}

function buildWhatsAppDnsMessage(item: StoreCustomDomainItem): string {
  const lines = [
    `আপনার কাস্টম ডোমেইন (${item.hostname}) সেটআপ করার জন্য আপনার ডোমেইন প্যানেলে (Namecheap/GoDaddy/Cloudflare/Hostinger) নিচের DNS রেকর্ডগুলো যুক্ত করুন:`,
    "",
  ];
  for (const r of item.validation_records) {
    lines.push(`• Type: ${r.type}`);
    lines.push(`  Host/Name: ${r.name}`);
    lines.push(`  Value/Target: ${r.value}`);
    lines.push("");
  }
  lines.push("DNS বসানোর ১০–৩০ মিনিট পর জানালে আমরা ভেরিফাই করে লাইভ করে দেব।");
  return lines.join("\n");
}

export function AdminPartnerDomainsCard({ profileId }: { profileId: string }) {
  const { tx } = useI18n();
  const [domains, setDomains] = useState<StoreCustomDomainItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [hostname, setHostname] = useState("");
  const [overridePlan, setOverridePlan] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const list = await adminListPartnerDomains(profileId);
        if (!active) return;
        setDomains(list);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load custom domains.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [profileId]);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      /* ignore */
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!hostname.trim()) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const created = await adminAddPartnerDomain(profileId, hostname.trim(), overridePlan);
      setDomains((prev) => [created, ...prev.filter((d) => d.id !== created.id)]);
      setHostname("");
      setNotice(`Added ${created.hostname}. Copy DNS records below to send to the partner.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add domain.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheck(domainId: string) {
    setBusyId(domainId);
    setError(null);
    setNotice(null);
    try {
      const updated = await adminCheckPartnerDomain(profileId, domainId);
      setDomains((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setNotice(`${updated.hostname}: ${updated.status} (SSL: ${updated.ssl_status})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to check domain.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSetPrimary(domainId: string) {
    setBusyId(domainId);
    setError(null);
    setNotice(null);
    try {
      const updated = await adminSetPartnerPrimaryDomain(profileId, domainId);
      setDomains((prev) => prev.map((d) => ({ ...d, is_primary: d.id === updated.id })));
      setNotice(`${updated.hostname} is now the primary custom domain.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set primary domain.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(domainId: string) {
    setBusyId(domainId);
    setError(null);
    setNotice(null);
    try {
      await adminRemovePartnerDomain(profileId, domainId);
      const refreshed = await adminListPartnerDomains(profileId);
      setDomains(refreshed);
      setConfirmRemoveId(null);
      setNotice("Custom domain removed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove domain.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MaterialIcon name="language" className="text-[20px] text-[#0b5e56]" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {tx("Custom Domains (Admin Setup)")}
            </h3>
            <p className="text-xs text-slate-500">
              {tx(
                "Add, verify, set primary, or remove custom domains on behalf of this partner. All actions are audit-logged.",
              )}
            </p>
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700">
          {notice}
        </div>
      ) : null}

      <form onSubmit={(e) => void handleAdd(e)} className="space-y-2.5">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={hostname}
            onChange={(e) => setHostname(e.target.value)}
            placeholder="shop.partnerbrand.com"
            className={`${adminFieldClass} flex-1 font-mono`}
            disabled={submitting}
          />
          <button
            type="submit"
            disabled={submitting || !hostname.trim()}
            className={adminButtonClass.primary}
          >
            {submitting ? tx("Adding...") : tx("Add Domain for Partner")}
          </button>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
          <input
            type="checkbox"
            checked={overridePlan}
            onChange={(e) => setOverridePlan(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-[#0b5e56]"
          />
          <span>
            {tx("Override Business plan check (manual admin grant, audit-logged)")}
          </span>
        </label>
      </form>

      {loading ? (
        <p className="text-xs text-slate-500">{tx("Loading custom domains...")}</p>
      ) : domains.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500">
          {tx("No custom domains connected for this partner yet.")}
        </p>
      ) : (
        <div className="space-y-3">
          {domains.map((item) => {
            const badge = statusBadge(item);
            const isBusy = busyId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {item.hostname}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                    {item.is_primary ? (
                      <span className="rounded-full bg-[#0b5e56] px-2.5 py-0.5 text-[11px] font-bold text-white">
                        Primary
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(`wa-${item.id}`, buildWhatsAppDnsMessage(item))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {copiedKey === `wa-${item.id}`
                        ? tx("Copied!")
                        : tx("Copy DNS for WhatsApp")}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCheck(item.id)}
                      disabled={isBusy}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {isBusy ? tx("Checking...") : tx("Check Now")}
                    </button>
                    {item.status === "active" && !item.is_primary ? (
                      <button
                        type="button"
                        onClick={() => void handleSetPrimary(item.id)}
                        disabled={isBusy}
                        className="rounded-lg border border-[#0b5e56] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0b5e56] hover:bg-[#0b5e56]/5 disabled:opacity-50"
                      >
                        {tx("Set Primary")}
                      </button>
                    ) : null}
                    {confirmRemoveId === item.id ? (
                      <span className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleRemove(item.id)}
                          disabled={isBusy}
                          className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                        >
                          {tx("Confirm")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(null)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-600"
                        >
                          {tx("Cancel")}
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(item.id)}
                        disabled={isBusy}
                        className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      >
                        {tx("Remove")}
                      </button>
                    )}
                  </div>
                </div>

                {item.apex_warning ? (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-800">
                    {item.apex_warning}
                  </p>
                ) : null}

                {item.last_error ? (
                  <p className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
                    {item.last_error}
                  </p>
                ) : null}

                {item.validation_records.length > 0 ? (
                  <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                        <tr>
                          <th className="px-3 py-1.5">Type</th>
                          <th className="px-3 py-1.5">Host / Name</th>
                          <th className="px-3 py-1.5">Value / Target</th>
                          <th className="px-3 py-1.5 text-right">Copy</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {item.validation_records.map((rec, idx) => {
                          const k = `${item.id}-rec-${idx}`;
                          return (
                            <tr key={k}>
                              <td className="px-3 py-2 font-bold text-slate-800">{rec.type}</td>
                              <td className="px-3 py-2 text-slate-700 break-all">{rec.name}</td>
                              <td className="px-3 py-2 text-[#0b5e56] break-all">{rec.value}</td>
                              <td className="px-3 py-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => void copyText(k, rec.value)}
                                  className="rounded border border-slate-200 px-2 py-0.5 font-sans text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  {copiedKey === k ? "Copied" : "Copy"}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
