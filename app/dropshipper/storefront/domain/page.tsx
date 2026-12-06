"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { buildStoreBaseUrl } from "@/lib/dropshipper-storefront/base-url";
import { useI18n } from "@/lib/i18n/provider";
import {
  addStoreDomain,
  checkStoreDomainNow,
  listStoreDomains,
  removeStoreDomain,
  setPrimaryStoreDomain,
  type StoreCustomDomainItem,
} from "@/lib/storefront-engine/domain-api";

import { useDropshipperPortal } from "../../_components/dropshipper-shell";

function statusChipInfo(item: StoreCustomDomainItem): {
  labelBn: string;
  labelEn: string;
  className: string;
} {
  if (item.status === "active" && item.ssl_status === "active") {
    return {
      labelBn: "লাইভ",
      labelEn: "Live",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (
    item.status === "active" ||
    item.ssl_status === "initializing" ||
    item.ssl_status === "pending_validation"
  ) {
    return {
      labelBn: "SSL প্রস্তুত হচ্ছে",
      labelEn: "Securing (SSL)",
      className: "bg-sky-50 text-sky-700 border-sky-200",
    };
  }
  if (item.status === "verifying") {
    return {
      labelBn: "যাচাই হচ্ছে",
      labelEn: "Verifying",
      className: "bg-indigo-50 text-indigo-700 border-indigo-200",
    };
  }
  if (item.status === "failed") {
    return {
      labelBn: "ব্যর্থ",
      labelEn: "Failed",
      className: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }
  if (item.status === "suspended") {
    return {
      labelBn: "স্থগিত",
      labelEn: "Suspended",
      className: "bg-amber-50 text-amber-800 border-amber-200",
    };
  }
  return {
    labelBn: "DNS অপেক্ষমান",
    labelEn: "Waiting for DNS",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  };
}

function isLikelyApexInput(raw: string): boolean {
  const cleaned = raw.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0] ?? "";
  if (!cleaned || cleaned.includes(" ")) return false;
  const parts = cleaned.replace(/\.+$/, "").split(".");
  if (parts.length < 2) return false;
  const lastTwo = parts.slice(-2).join(".");
  if (["com.bd", "net.bd", "org.bd", "co.uk", "com.au"].includes(lastTwo)) {
    return parts.length === 3;
  }
  return parts.length === 2;
}

export default function StorefrontDomainPage() {
  const { tx, locale } = useI18n();
  const { storeSlug, subscription } = useDropshipperPortal();
  const isBusiness = Boolean(
    subscription?.plan.allow_custom_domain || subscription?.plan.slug === "business",
  );
  const defaultUrl = storeSlug ? buildStoreBaseUrl(storeSlug) : "";

  const [domains, setDomains] = useState<StoreCustomDomainItem[]>([]);
  const [loading, setLoading] = useState<boolean>(isBusiness);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [hostnameInput, setHostnameInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeWizardDomainId, setActiveWizardDomainId] = useState<string | null>(null);
  const [showRegistrarTips, setShowRegistrarTips] = useState(false);

  useEffect(() => {
    if (!isBusiness) {
      return;
    }
    let active = true;
    async function load() {
      try {
        const list = await listStoreDomains();
        if (!active) return;
        setDomains(list);
        if (list.length > 0 && !activeWizardDomainId) {
          const pending = list.find((d) => d.status !== "active") ?? list[0];
          setActiveWizardDomainId(pending?.id ?? null);
        }
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "ডোমেইন লোড করা যায়নি।");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [isBusiness, activeWizardDomainId]);

  async function copyValue(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      /* clipboard blocked */
    }
  }

  async function handleAddDomain(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = hostnameInput.trim();
    if (!cleaned) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const created = await addStoreDomain(cleaned);
      setDomains((prev) => [created, ...prev.filter((d) => d.id !== created.id)]);
      setActiveWizardDomainId(created.id);
      setHostnameInput("");
      setNotice(
        locale === "bn"
          ? `${created.hostname} যোগ হয়েছে। নিচের DNS রেকর্ডগুলো আপনার ডোমেইন প্রোভাইডারে যুক্ত করুন।`
          : `${created.hostname} added. Copy the DNS records below to your registrar.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "ডোমেইন যোগ করা যায়নি।");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheckNow(domainId: string) {
    setBusyId(domainId);
    setError(null);
    setNotice(null);
    try {
      const updated = await checkStoreDomainNow(domainId);
      setDomains((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      if (updated.status === "active" && updated.ssl_status === "active") {
        setNotice(
          locale === "bn"
            ? `${updated.hostname} এখন লাইভ এবং SSL সুরক্ষিত!`
            : `${updated.hostname} is now live with SSL!`,
        );
      } else if (updated.status === "failed") {
        setError(updated.last_error || "DNS যাচাই ব্যর্থ হয়েছে। রেকর্ডগুলো আবার মিলিয়ে দেখুন।");
      } else {
        setNotice(
          locale === "bn"
            ? "DNS ও SSL যাচাই চলছে — কয়েক মিনিট পর আবার 'এখনই যাচাই করুন' চাপুন।"
            : "DNS & SSL verification is in progress — check again shortly.",
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "ডোমেইন যাচাই করা যায়নি।");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSetPrimary(domainId: string) {
    setBusyId(domainId);
    setError(null);
    setNotice(null);
    try {
      const updated = await setPrimaryStoreDomain(domainId);
      setDomains((prev) =>
        prev.map((d) => ({
          ...d,
          is_primary: d.id === updated.id,
        })),
      );
      setNotice(
        locale === "bn"
          ? `${updated.hostname} এখন আপনার প্রাইমারি ডোমেইন।`
          : `${updated.hostname} is now your primary domain.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "প্রাইমারি ডোমেইন পরিবর্তন করা যায়নি।");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(domainId: string) {
    setBusyId(domainId);
    setError(null);
    setNotice(null);
    try {
      await removeStoreDomain(domainId);
      const refreshed = await listStoreDomains();
      setDomains(refreshed);
      setConfirmRemoveId(null);
      if (activeWizardDomainId === domainId) {
        setActiveWizardDomainId(refreshed[0]?.id ?? null);
      }
      setNotice(locale === "bn" ? "কাস্টম ডোমেইনটি সরানো হয়েছে।" : "Custom domain removed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ডোমেইন সরানো যায়নি।");
    } finally {
      setBusyId(null);
    }
  }

  const wizardDomain =
    domains.find((d) => d.id === activeWizardDomainId) ?? domains[0] ?? null;
  const inputApexHint = isLikelyApexInput(hostnameInput);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          {tx("স্টোর ডোমেইন (Store Domain)")}
        </h1>
        <p className="text-xs text-slate-500">
          {tx(
            "আপনার নিজস্ব ব্র্যান্ড ডোমেইন (যেমন shop.yourbrand.com) যুক্ত করুন এবং DNS ও SSL স্ট্যাটাস দেখুন।",
          )}
        </p>
      </div>

      {/* Default Implesia Mart URL */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            {tx("ডিফল্ট স্টোর লিংক (Default Store URL)")}
          </p>
          <p className="mt-1 font-mono text-sm font-bold text-[#0b5e56] break-all">
            {defaultUrl || "—"}
          </p>
        </div>
        {defaultUrl ? (
          <button
            type="button"
            onClick={() => void copyValue("default-url", defaultUrl)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <MaterialIcon name="content_copy" className="text-[15px]" />
            {copiedKey === "default-url" ? tx("কপি হয়েছে") : tx("কপি করুন")}
          </button>
        ) : null}
      </div>

      {/* Non-Business locked state */}
      {!isBusiness ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 space-y-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <MaterialIcon name="lock" className="text-[22px]" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-900">
                {tx("কাস্টম ডোমেইন শুধু Business প্ল্যানে চালু আছে")}
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                {tx(
                  "নিজস্ব ডোমেইন (যেমন shop.yourbrand.com), অটো SSL সার্টিফিকেট এবং /s/slug থেকে অটো রিডাইরেক্ট চালু করতে Business প্ল্যানে আপগ্রেড করুন।",
                )}
              </p>
            </div>
          </div>
          <div>
            <Link
              href="/dropshipper/billing"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b5e56] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#094c45]"
            >
              <MaterialIcon name="workspace_premium" className="text-[16px]" />
              {tx("Business প্ল্যানে আপগ্রেড করুন")}
            </Link>
          </div>
        </div>
      ) : (
        <>
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              {error}
            </div>
          ) : null}
          {notice ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">
              {notice}
            </div>
          ) : null}

          {/* 3-Step Wizard */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                {
                  step: "১",
                  title: "ডোমেইন লিখুন",
                  sub: "Enter domain",
                  done: domains.length > 0,
                },
                {
                  step: "২",
                  title: "DNS রেকর্ড যুক্ত করুন",
                  sub: "Copy DNS records",
                  done: Boolean(wizardDomain && wizardDomain.status !== "pending_dns"),
                },
                {
                  step: "৩",
                  title: "যাচাই ও SSL লাইভ",
                  sub: "Check now & Go live",
                  done: Boolean(
                    wizardDomain &&
                      wizardDomain.status === "active" &&
                      wizardDomain.ssl_status === "active",
                  ),
                },
              ].map((s) => (
                <div
                  key={s.step}
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 ${
                    s.done
                      ? "border-emerald-200 bg-emerald-50/60"
                      : "border-slate-200 bg-slate-50/70"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      s.done
                        ? "bg-emerald-600 text-white"
                        : "bg-[#0b5e56] text-white"
                    }`}
                  >
                    {s.step}
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900">{s.title}</p>
                    <p className="text-[11px] text-slate-500">{s.sub}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Step 1: Add domain form */}
            <form onSubmit={(e) => void handleAddDomain(e)} className="space-y-2.5">
              <label className="block text-xs font-bold text-slate-800">
                {tx("ধাপ ১: আপনার ডোমেইন নাম লিখুন (যেমন shop.yourbrand.com)")}
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={hostnameInput}
                  onChange={(e) => setHostnameInput(e.target.value)}
                  placeholder="shop.yourbrand.com"
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0b5e56] focus:outline-none"
                  disabled={submitting}
                />
                <button
                  type="submit"
                  disabled={submitting || !hostnameInput.trim()}
                  className="rounded-xl bg-[#0b5e56] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#094c45] disabled:opacity-50"
                >
                  {submitting ? tx("যোগ হচ্ছে...") : tx("ডোমেইন যোগ করুন")}
                </button>
              </div>
              {inputApexHint ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  {tx(
                    "পরামর্শ: রুট (apex) ডোমেইনের পরিবর্তে 'www.' বা 'shop.' সাবডোমেইন ব্যবহার করা সবচেয়ে সহজ ও নির্ভরযোগ্য।",
                  )}
                </p>
              ) : null}
            </form>

            {/* Step 2 & 3: DNS records + Check now for selected domain */}
            {wizardDomain ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {tx("ধাপ ২: আপনার ডোমেইন রেজিস্ট্রারে নিচের DNS রেকর্ড যুক্ত করুন")}
                    </p>
                    <p className="font-mono text-xs text-[#0b5e56] font-semibold mt-0.5">
                      {wizardDomain.hostname}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCheckNow(wizardDomain.id)}
                    disabled={busyId === wizardDomain.id}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-bold text-white hover:bg-[#094c45] disabled:opacity-50"
                  >
                    <MaterialIcon name="refresh" className="text-[16px]" />
                    {busyId === wizardDomain.id
                      ? tx("যাচাই হচ্ছে...")
                      : tx("ধাপ ৩: এখনই যাচাই করুন (Check now)")}
                  </button>
                </div>

                {wizardDomain.apex_warning ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    {wizardDomain.apex_warning}
                  </div>
                ) : null}

                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Type</th>
                        <th className="px-3 py-2">Host / Name</th>
                        <th className="px-3 py-2">Value / Target</th>
                        <th className="px-3 py-2 text-right">Copy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {wizardDomain.validation_records.map((rec, idx) => {
                        const rowKey = `${wizardDomain.id}-${idx}`;
                        return (
                          <tr key={rowKey}>
                            <td className="px-3 py-2.5 font-bold text-slate-800">{rec.type}</td>
                            <td className="px-3 py-2.5 text-slate-700 break-all">{rec.name}</td>
                            <td className="px-3 py-2.5 text-[#0b5e56] break-all">{rec.value}</td>
                            <td className="px-3 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => void copyValue(rowKey, rec.value)}
                                className="rounded-lg border border-slate-200 px-2.5 py-1 font-sans text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                {copiedKey === rowKey ? tx("কপি হয়েছে") : tx("কপি")}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowRegistrarTips((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0b5e56] hover:underline"
                  >
                    <MaterialIcon
                      name={showRegistrarTips ? "expand_less" : "expand_more"}
                      className="text-[16px]"
                    />
                    {tx("রেজিস্ট্রার গাইড (Cloudflare, Namecheap, GoDaddy, Hostinger)")}
                  </button>
                  {showRegistrarTips ? (
                    <ul className="mt-2 space-y-1.5 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600 list-disc list-inside">
                      <li>
                        <strong>Cloudflare DNS:</strong> CNAME রেকর্ড যুক্ত করার সময় Proxy status{" "}
                        <span className="font-mono">DNS only (Grey cloud)</span> রাখুন যতক্ষণ না
                        SSL লাইভ হয়।
                      </li>
                      <li>
                        <strong>Namecheap / GoDaddy / Hostinger:</strong> DNS Management-এ গিয়ে
                        উপরের CNAME এবং TXT রেকর্ড হুবহু বসান। সাধারণত ৫–৩০ মিনিটের মধ্যে DNS
                        আপডেট হয়।
                      </li>
                      <li>
                        <strong>টিপস:</strong> যদি একই নামে আগে কোনো A বা CNAME রেকর্ড থাকে, সেটি
                        সরিয়ে নতুন CNAME দিন।
                      </li>
                    </ul>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {/* Connected domains list */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              {tx("সংযুক্ত ডোমেইনসমূহ (Connected Domains)")}
            </h2>

            {loading ? (
              <p className="text-xs text-slate-500 py-4">{tx("লোড হচ্ছে...")}</p>
            ) : domains.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                {tx("এখনো কোনো কাস্টম ডোমেইন যুক্ত করা হয়নি। উপরে আপনার ডোমেইন লিখে শুরু করুন।")}
              </p>
            ) : (
              <div className="space-y-3">
                {domains.map((item) => {
                  const chip = statusChipInfo(item);
                  const isBusy = busyId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200 p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveWizardDomainId(item.id)}
                            className="font-mono text-sm font-bold text-slate-900 hover:text-[#0b5e56]"
                          >
                            {item.hostname}
                          </button>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${chip.className}`}
                          >
                            {locale === "bn" ? `${chip.labelBn} (${chip.labelEn})` : chip.labelEn}
                          </span>
                          {item.is_primary ? (
                            <span className="rounded-full bg-[#0b5e56] px-2.5 py-0.5 text-[11px] font-bold text-white">
                              {tx("প্রাইমারি (Primary)")}
                            </span>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCheckNow(item.id)}
                            disabled={isBusy || item.status === "suspended"}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            {isBusy ? tx("যাচাই হচ্ছে...") : tx("এখনই যাচাই করুন")}
                          </button>

                          {item.status === "active" && !item.is_primary ? (
                            <button
                              type="button"
                              onClick={() => void handleSetPrimary(item.id)}
                              disabled={isBusy}
                              className="rounded-lg border border-[#0b5e56] px-3 py-1.5 text-xs font-semibold text-[#0b5e56] hover:bg-[#0b5e56]/5 disabled:opacity-50"
                            >
                              {tx("প্রাইমারি করুন")}
                            </button>
                          ) : null}

                          {confirmRemoveId === item.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleRemove(item.id)}
                                disabled={isBusy}
                                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                              >
                                {tx("নিশ্চিত সরান")}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveId(null)}
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600"
                              >
                                {tx("বাতিল")}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(item.id)}
                              disabled={isBusy}
                              className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                            >
                              {tx("সরান")}
                            </button>
                          )}
                        </div>
                      </div>

                      {item.last_error ? (
                        <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                          {item.last_error}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
