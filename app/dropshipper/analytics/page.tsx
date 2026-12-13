"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  createAdSpend,
  deleteAdSpend,
  getMySubscription,
  getPartnerAnalyticsOverview,
  listAdSpends,
  type AdSpendEntry,
  type PartnerAnalyticsOverview,
} from "@/lib/mart-api/dropshipper-hybrid";
import {
  ANALYTICS_LOCK_TITLE,
  isAdProfitAnalyticsLocked,
} from "@/lib/dropshipper/plan-labels";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

export default function DropshipperAnalyticsPage() {
  const { tx } = useI18n();
  const [overview, setOverview] = useState<PartnerAnalyticsOverview | null>(null);
  const [entries, setEntries] = useState<AdSpendEntry[]>([]);
  const [adAnalyticsLocked, setAdAnalyticsLocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [spendDate, setSpendDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [platform, setPlatform] = useState<"meta" | "tiktok" | "google" | "other">("meta");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [ov, sp, eff] = await Promise.all([
          getPartnerAnalyticsOverview(),
          listAdSpends(),
          getMySubscription().catch(() => null),
        ]);
        if (!active) return;
        setOverview(ov);
        setEntries(sp.items);
        if (eff) {
          setAdAnalyticsLocked(isAdProfitAnalyticsLocked(eff.plan));
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load analytics.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [reloadTick]);

  async function handleAddSpend(e: React.FormEvent) {
    e.preventDefault();
    if (adAnalyticsLocked || !amount || Number(amount) <= 0) return;
    setSaving(true);
    setError("");
    try {
      await createAdSpend({
        spend_date: spendDate,
        platform,
        amount_bdt: Math.round(Number(amount)),
        note: note.trim(),
      });
      setAmount("");
      setNote("");
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log ad spend.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (adAnalyticsLocked) return;
    try {
      await deleteAdSpend(id);
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete entry.");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          {tx("Profit & Ad-ROAS Analytics")}
        </h1>
        <p className="text-xs text-slate-500">
          {tx("Track daily Facebook, TikTok, and Google ad spend to see your real take-home Net Profit (Gross Profit − RTO Deductions − Ad Spend).")}
        </p>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      {/* 4 True P&L Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-semibold text-slate-500">{tx("Gross Profit")}</p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">
            {loading ? "—" : formatTaka(overview?.gross_profit_bdt ?? 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {overview?.delivered_count ?? 0} {tx("delivered orders")}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-semibold text-slate-500">{tx("RTO Deductions")}</p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-rose-600">
            {loading ? "—" : `−${formatTaka(overview?.rto_deductions_bdt ?? 0)}`}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {overview?.returned_count ?? 0} {tx("returned parcels")}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-semibold text-slate-500">{tx("Total Ad Spend")}</p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-amber-700">
            {loading ? "—" : `−${formatTaka(overview?.ad_spend_bdt ?? 0)}`}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">{entries.length} {tx("logged days")}</p>
        </div>

        <div className="rounded-2xl border border-[#2bc0b5]/50 bg-[#d6f7f5]/50 p-4 shadow-2xs">
          <p className="text-xs font-bold text-[#0b5e56]">{tx("True Net Profit")}</p>
          <p
            className={cn(
              "mt-1.5 text-2xl font-black tabular-nums",
              (overview?.net_profit_bdt ?? 0) < 0 ? "text-rose-700" : "text-[#0b5e56]",
            )}
          >
            {loading ? "—" : formatTaka(overview?.net_profit_bdt ?? 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-[#0b5e56]/80">{tx("Gross − RTO − Ad Spend")}</p>
        </div>
      </div>

      {/* Visible Plan Lock Banner for Ad-Spend Logging */}
      {adAnalyticsLocked ? (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-5 py-4 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <MaterialIcon name="lock" className="mt-0.5 text-[18px] text-amber-700" />
            <div>
              <p className="text-sm font-bold text-amber-950">
                {tx(ANALYTICS_LOCK_TITLE)}
              </p>
              <p className="mt-0.5 text-amber-800">
                {tx("Log daily Facebook, TikTok & Google ad spend to calculate real ROAS and take-home net profit. Your basic sales & profit dashboard remains free forever.")}
              </p>
            </div>
          </div>
          <Link
            href="/dropshipper/billing"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-bold text-white hover:bg-[#094c45]"
          >
            <MaterialIcon name="lock_open" className="text-[15px]" />
            {tx("Upgrade")}
          </Link>
        </section>
      ) : null}

      {/* Add Daily Ad Spend Form */}
      <form
        onSubmit={handleAddSpend}
        className={cn(
          "grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:grid-cols-5 sm:items-end",
          adAnalyticsLocked ? "pointer-events-none opacity-55" : "",
        )}
      >
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Date")}</label>
          <input
            type="date"
            required
            value={spendDate}
            onChange={(e) => setSpendDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0b5e56] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Platform")}</label>
          <select
            value={platform}
            onChange={(e) =>
              setPlatform(e.target.value as "meta" | "tiktok" | "google" | "other")
            }
            className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0b5e56] focus:outline-none"
          >
            <option value="meta">{tx("Meta (Facebook / IG)")}</option>
            <option value="tiktok">{tx("TikTok Ads")}</option>
            <option value="google">{tx("Google Ads")}</option>
            <option value="other">{tx("Other")}</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Amount (BDT)")}</label>
          <input
            type="number"
            required
            min={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="1500"
            className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0b5e56] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Campaign Note")}</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={tx("Smartwatch conversion campaign")}
            className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-[#0b5e56] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-bold text-white hover:bg-[#094c45] disabled:opacity-50"
        >
          {saving ? tx("Logging...") : tx("+ Log Ad Spend")}
        </button>
      </form>

      {/* Ad Spend Log Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold text-slate-500">
                <th className="px-4 py-2.5">{tx("Date")}</th>
                <th className="px-4 py-2.5">{tx("Platform")}</th>
                <th className="px-4 py-2.5">{tx("Note")}</th>
                <th className="px-4 py-2.5 text-right">{tx("Amount")}</th>
                <th className="px-4 py-2.5 text-right">{tx("Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                    {tx("No ad spend entries logged yet.")}
                  </td>
                </tr>
              ) : (
                entries.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-800">
                      {e.spend_date}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                        {e.platform}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{e.note || "—"}</td>
                    <td className="px-4 py-2.5 text-right text-xs font-bold tabular-nums text-slate-900">
                      {formatTaka(e.amount_bdt)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDelete(e.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label={tx("Delete entry")}
                      >
                        <MaterialIcon name="delete" className="text-[16px]" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
