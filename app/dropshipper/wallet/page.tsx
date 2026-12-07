"use client";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  cancelDropshipperPayout,
  createDropshipperPayout,
  createDropshipperTopup,
  getDropshipperWallet,
  getDropshipperWalletOrderBreakdown,
  getDropshipperWalletStatementXlsxUrl,
  listDropshipperPayouts,
  listDropshipperTopups,
  listDropshipperWalletTransactions,
  type DropshipperPayout,
  type DropshipperTopup,
  type DropshipperWalletSummary,
  type DropshipperWalletTransaction,
  type WalletOrderBreakdown,
} from "@/lib/mart-api/dropshipper";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { useDropshipperPortal } from "../_components/dropshipper-shell";
import { WalletTimelineAndPayoutCard } from "../_components/wallet-timeline-and-payout-card";
import { useI18n } from "@/lib/i18n/provider";

const LEDGER_FILTER_OPTIONS = [
  { value: "", label: "All Entries" },
  { value: "credit_pending", label: "Order Profit (Pending)" },
  { value: "unlock_available", label: "Profit Unlocked" },
  { value: "debit_rto", label: "Return / RTO" },
  { value: "debit_withdrawal_lock", label: "Payout Hold" },
  { value: "withdrawal_paid", label: "Payout Paid" },
  { value: "withdrawal_refund", label: "Payout Refunded" },
  { value: "credit_topup", label: "Top-Up" },
  { value: "subscription_payment", label: "Subscription" },
  { value: "admin_adjustment", label: "Admin Adjustment" },
] as const;

export default function DropshipperWalletPage() {
  const { tx, locale } = useI18n();
  const { profile } = useDropshipperPortal();
  const [tab, setTab] = useState<"ledger" | "payouts" | "topups">("ledger");
  const [entryFilter, setEntryFilter] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  const [wallet, setWallet] = useState<DropshipperWalletSummary | null>(null);
  const [txs, setTxs] = useState<DropshipperWalletTransaction[]>([]);
  const [payouts, setPayouts] = useState<DropshipperPayout[]>([]);
  const [topups, setTopups] = useState<DropshipperTopup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Order profit breakdown modal
  const [breakdown, setBreakdown] = useState<WalletOrderBreakdown | null>(null);
  const [breakdownLoadingId, setBreakdownLoadingId] = useState<string | null>(null);

  // Modals
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawIdemKey, setWithdrawIdemKey] = useState("");
  const [topupOpen, setTopupOpen] = useState(false);
  const [topupIdemKey, setTopupIdemKey] = useState("");
  const [topupAmount, setTopupAmount] = useState("");
  const [topupMethod, setTopupMethod] = useState("bkash");
  const [topupSender, setTopupSender] = useState(profile.shopPhone);
  const [topupTrxId, setTopupTrxId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [w, txRes, pRes, tRes] = await Promise.all([
          getDropshipperWallet(),
          listDropshipperWalletTransactions({
            entryType: entryFilter || undefined,
            page: 1,
            pageSize: 50,
          }),
          listDropshipperPayouts(1),
          listDropshipperTopups(1),
        ]);
        if (!active) return;
        setWallet(w);
        setTxs(txRes.items);
        setPayouts(pRes.items);
        setTopups(tRes.items);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load wallet.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [refreshTick, entryFilter]);

  function openWithdrawModal() {
    setWithdrawIdemKey(`wd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    setWithdrawOpen(true);
  }

  function openTopupModal() {
    setTopupIdemKey(`tp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    setTopupOpen(true);
  }

  async function handleWithdraw(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const amount = Number(withdrawAmount);
    if (!Number.isInteger(amount) || amount <= 0) return;
    setBusy(true);
    setError("");
    try {
      const created = await createDropshipperPayout({
        amount,
        idempotencyKey: withdrawIdemKey || undefined,
      });
      setWithdrawOpen(false);
      setWithdrawIdemKey("");
      setWithdrawAmount("");
      setToast(
        created.scheduledPayoutDate
          ? `${tx("Withdrawal queued for payout run:")} ${created.scheduledPayoutDate}`
          : tx("Withdrawal request submitted! Amount locked until admin processes payment."),
      );
      setTimeout(() => setToast(""), 4500);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Withdrawal request failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelPayout(payoutId: string) {
    setBusy(true);
    setError("");
    try {
      await cancelDropshipperPayout(payoutId);
      setToast(tx("Payout request cancelled and funds returned to your available balance."));
      setTimeout(() => setToast(""), 4000);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel payout request.");
    } finally {
      setBusy(false);
    }
  }

  async function openOrderBreakdown(txId: string) {
    setBreakdownLoadingId(txId);
    setError("");
    try {
      const data = await getDropshipperWalletOrderBreakdown(txId);
      setBreakdown(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load order profit breakdown.");
    } finally {
      setBreakdownLoadingId(null);
    }
  }

  async function handleTopup(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const amount = Number(topupAmount);
    if (!Number.isInteger(amount) || amount <= 0) return;
    setBusy(true);
    setError("");
    try {
      await createDropshipperTopup({
        amount,
        paymentMethod: topupMethod,
        senderNumber: topupSender.trim(),
        transactionId: topupTrxId.trim(),
        idempotencyKey: topupIdemKey || undefined,
      });
      setTopupOpen(false);
      setTopupIdemKey("");
      setTopupAmount("");
      setTopupTrxId("");
      setToast("Top-up request submitted for admin verification.");
      setTimeout(() => setToast(""), 4000);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Top-up request failed.");
    } finally {
      setBusy(false);
    }
  }

  const effectiveMin = wallet?.effectiveMinWithdrawalAmount ?? wallet?.minWithdrawalAmount ?? 500;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{tx("Wallet &amp; Payouts")}</h1>
          <p className="text-xs text-slate-500">
            {tx("Double-entry profit ledger, T+")}{wallet?.payoutUnlockDays ?? 3} {tx("auto-unlock, withdrawals, and RTO top-ups.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <a
            href={getDropshipperWalletStatementXlsxUrl()}
            download
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MaterialIcon name="download" className="text-[16px]" />
            {tx("Statement (XLSX)")}
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MaterialIcon name="print" className="text-[16px]" />
            {tx("Print / PDF")}
          </button>
          <button
            type="button"
            onClick={openTopupModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MaterialIcon name="add_card" className="text-[16px]" />
            {tx("Top-Up Wallet")}
          </button>
          <button
            type="button"
            onClick={openWithdrawModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <MaterialIcon name="payments" className="text-[16px]" />
            {tx("Request Withdrawal")}
          </button>
        </div>
      </div>

      {toast ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          {toast}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Fixed Payout Schedule Banner (no instant payout promise) */}
      {wallet?.nextPayoutDate ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-950">
          <div className="space-y-0.5">
            <p className="font-bold">
              {locale === "bn"
                ? `পরবর্তী নির্ধারিত পেআউট দিন: ${wallet.nextPayoutDate}`
                : `Next Fixed Payout Date: ${wallet.nextPayoutDate}`}
            </p>
            <p className="text-[11px] text-indigo-800">
              {locale === "bn"
                ? `সপ্তাহের নির্ধারিত দিন: ${wallet.payoutWeekdays.join(", ").toUpperCase()} · কাট-অফ: ${wallet.payoutCutoffHourDhaka}:00 (ঢাকা সময়) · ন্যূনতম উত্তোলন: ${formatTaka(effectiveMin)}। তাৎক্ষণিক পেআউট নয় — নির্ধারিত দিনে যাচাইকৃত অ্যাকাউন্টে পাঠানো হয়।`
                : `Fixed payout days: ${wallet.payoutWeekdays.join(", ").toUpperCase()} · Cutoff: ${wallet.payoutCutoffHourDhaka}:00 Asia/Dhaka · Min withdrawal: ${formatTaka(effectiveMin)}. Requests are processed on fixed payout days to your verified account (no instant payout).`}
            </p>
          </div>
          {wallet.nextPayoutCutoffAt ? (
            <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-indigo-800 ring-1 ring-indigo-200">
              {tx("Cutoff:")} {formatDhakaDateTime(wallet.nextPayoutCutoffAt)}
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Balance KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">{tx("Available Balance")}</p>
          <p
            className={cn(
              "mt-1 text-2xl font-bold tabular-nums",
              (wallet?.availableBalance ?? 0) < 0 ? "text-rose-600" : "text-emerald-700",
            )}
          >
            {loading ? "—" : formatTaka(wallet?.availableBalance ?? 0)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">
            {tx("Pending Profit (T+")}{wallet?.payoutUnlockDays ?? 3})
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
            {loading ? "—" : formatTaka(wallet?.pendingBalance ?? 0)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">{tx("Processing Payout")}</p>
          <p className="mt-1 text-2xl font-bold text-indigo-700 tabular-nums">
            {loading ? "—" : formatTaka(wallet?.lockedWithdrawalBalance ?? 0)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">{tx("Lifetime Earned")}</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {loading ? "—" : formatTaka(wallet?.totalEarned ?? 0)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">{tx("Total Withdrawn")}</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {loading ? "—" : formatTaka(wallet?.totalWithdrawn ?? 0)}
          </p>
        </div>
      </div>

      {/* Plain-language Cancel / Return Rule Explanation */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs text-slate-700">
        <p className="font-semibold text-slate-900">
          {locale === "bn"
            ? "অর্ডার বাতিল বা রিটার্ন হলে কী হয়?"
            : "What happens if an order is cancelled or returned?"}
        </p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
          {locale === "bn"
            ? `ডেলিভারির আগে অর্ডার বাতিল হলে কোনো চার্জ কাটা হয় না। ডেলিভারির পর প্রফিট T+${wallet?.payoutUnlockDays ?? 3} দিন পেন্ডিং থাকে এবং রিটার্ন উইন্ডো শেষে অ্যাভেইলেবল হয়। কুরিয়ার থেকে রিটার্ন (RTO) হলে রিটার্ন ডেলিভারি চার্জ ওয়ালেট থেকে কাটা হয় এবং পেন্ডিং প্রফিট রিভার্স হয়।`
            : `Orders cancelled before dispatch incur no fee. Delivered profit stays Pending for T+${wallet?.payoutUnlockDays ?? 3} days and then unlocks to Available. Returned (RTO) parcels deduct the return shipping fee and reverse any un-unlocked pending profit.`}
        </p>
      </div>

      {/* Phase 4B: Visual Profit Timeline & Read-Only Payout Account */}
      <WalletTimelineAndPayoutCard unlockDays={wallet?.payoutUnlockDays ?? 3} />

      {/* Tabs + Ledger Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "ledger", label: "Wallet Ledger", count: txs.length },
              { id: "payouts", label: "Payout History", count: payouts.length },
              { id: "topups", label: "Top-Up History", count: topups.length },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "rounded-xl px-3.5 py-1.5 text-xs font-semibold transition",
                tab === t.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100",
              )}
            >
              {tx(t.label)} ({t.count})
            </button>
          ))}
        </div>
        {tab === "ledger" ? (
          <select
            aria-label={tx("Filter ledger entries")}
            value={entryFilter}
            onChange={(e) => setEntryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
          >
            {LEDGER_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {tx(opt.label)}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {/* Tab Tables */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          {tab === "ledger" ? (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 font-semibold text-slate-500">
                  <th className="px-4 py-2.5">{tx("Date")}</th>
                  <th className="px-4 py-2.5">{tx("Entry Type")}</th>
                  <th className="px-4 py-2.5">{tx("Order #")}</th>
                  <th className="px-4 py-2.5">{tx("Bucket")}</th>
                  <th className="px-4 py-2.5">{tx("Note")}</th>
                  <th className="px-4 py-2.5 text-right">{tx("Amount")}</th>
                  <th className="px-4 py-2.5 text-right">{tx("Running Balance")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {txs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                      {tx("No wallet transactions yet.")}
                    </td>
                  </tr>
                ) : (
                  txs.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">
                        {formatDhakaDateTime(row.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-slate-800">
                        {row.entryType}
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {row.orderId ? (
                          <button
                            type="button"
                            disabled={breakdownLoadingId === row.id}
                            onClick={() => void openOrderBreakdown(row.id)}
                            className="font-mono font-semibold text-indigo-700 underline-offset-2 hover:underline"
                          >
                            {breakdownLoadingId === row.id
                              ? "..."
                              : (row.orderNumber ?? tx("View Breakdown"))}
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 uppercase text-slate-500">{row.balanceBucket}</td>
                      <td className="px-4 py-2.5 text-slate-600">{row.note}</td>
                      <td
                        className={cn(
                          "px-4 py-2.5 text-right font-bold tabular-nums",
                          row.amount >= 0 ? "text-emerald-700" : "text-rose-600",
                        )}
                      >
                        {row.amount >= 0 ? "+" : ""}
                        {formatTaka(row.amount)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-slate-700">
                        {row.runningBalance !== null ? formatTaka(row.runningBalance) : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : tab === "payouts" ? (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 font-semibold text-slate-500">
                  <th className="px-4 py-2.5">{tx("Requested")}</th>
                  <th className="px-4 py-2.5">{tx("Payout Run")}</th>
                  <th className="px-4 py-2.5">{tx("Method &amp; Account")}</th>
                  <th className="px-4 py-2.5 text-right">{tx("Amount")}</th>
                  <th className="px-4 py-2.5">{tx("Status / TrxID")}</th>
                  <th className="px-4 py-2.5 text-right">{tx("Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payouts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      {tx("No payout requests yet.")}
                    </td>
                  </tr>
                ) : (
                  payouts.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 text-slate-500">
                        {formatDhakaDateTime(p.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-700">
                        {p.scheduledPayoutDate ?? "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="font-bold uppercase text-indigo-700">
                          {p.payoutMethod}
                        </span>{" "}
                        · <span className="font-mono">{p.payoutAccountNumber}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold tabular-nums text-slate-900">
                        {formatTaka(p.amount)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold capitalize">
                          {p.cancelledByPartner ? tx("Cancelled") : p.status}
                        </span>
                        {p.transactionId ? (
                          <span className="ml-2 font-mono text-emerald-700">
                            {tx("Trx:")} {p.transactionId}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {p.canCancel ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleCancelPayout(p.id)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            {tx("Cancel Before Cutoff")}
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 font-semibold text-slate-500">
                  <th className="px-4 py-2.5">{tx("Submitted")}</th>
                  <th className="px-4 py-2.5">{tx("Method &amp; Sender")}</th>
                  <th className="px-4 py-2.5">{tx("TrxID")}</th>
                  <th className="px-4 py-2.5 text-right">{tx("Amount")}</th>
                  <th className="px-4 py-2.5">{tx("Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topups.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      {tx("No top-up requests yet.")}
                    </td>
                  </tr>
                ) : (
                  topups.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-2.5 text-slate-500">
                        {formatDhakaDateTime(t.createdAt)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="font-semibold uppercase">{t.paymentMethod}</span> ·{" "}
                        <span className="font-mono">{t.senderNumber}</span>
                      </td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">
                        {t.transactionId}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-emerald-700 tabular-nums">
                        +{formatTaka(t.amount)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold capitalize">
                          {t.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Per-Order Profit Breakdown Modal */}
      {breakdown ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setBreakdown(null)}
        >
          <div
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {tx("Order Profit Breakdown")} · {breakdown.orderNumber}
              </h3>
              <button
                type="button"
                onClick={() => setBreakdown(null)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                {tx("Close")}
              </button>
            </div>
            <div className="space-y-1.5 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700">
              <div className="flex justify-between">
                <span>{tx("Order Status")}</span>
                <span className="font-semibold capitalize">{breakdown.orderStatus}</span>
              </div>
              <div className="flex justify-between">
                <span>{tx("Customer Selling Subtotal")}</span>
                <span className="font-semibold tabular-nums">
                  {formatTaka(breakdown.sellingSubtotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>{tx("Wholesale Subtotal")}</span>
                <span className="font-semibold tabular-nums text-rose-700">
                  −{formatTaka(breakdown.wholesaleSubtotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>{tx("Platform &amp; Packaging Fee")}</span>
                <span className="font-semibold tabular-nums text-rose-700">
                  −{formatTaka(breakdown.platformFee + breakdown.packagingFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-emerald-700">
                <span>{tx("Net Partner Profit")}</span>
                <span className="tabular-nums">{formatTaka(breakdown.netProfit)}</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Request Withdrawal Modal */}
      {withdrawOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setWithdrawOpen(false)}
        >
          <form
            onSubmit={handleWithdraw}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900">{tx("Request Withdrawal")}</h3>
            <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
              <p>
                {tx("Available:")}{" "}
                <span className="font-bold text-emerald-700">
                  {formatTaka(wallet?.availableBalance ?? 0)}
                </span>{" "}
                {tx("(Min:")} {formatTaka(effectiveMin)})
              </p>
              <p>
                {tx("Verified Account:")}{" "}
                <span className="font-bold uppercase">{profile.payoutMethod}</span> ·{" "}
                <span className="font-mono font-bold">{profile.payoutAccountNumber}</span>
              </p>
              {wallet?.nextPayoutDate ? (
                <p className="text-indigo-800">
                  {tx("Next Payout Run:")} <strong>{wallet.nextPayoutDate}</strong>
                </p>
              ) : null}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {tx("Withdrawal Amount (BDT) *")}
              </label>
              <input
                type="number"
                required
                min={effectiveMin}
                max={Math.max(wallet?.availableBalance ?? 0, 0)}
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                placeholder={tx("Enter amount")}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setWithdrawOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {busy ? tx("Submitting...") : tx("Submit Withdrawal")}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Top-Up Wallet Modal */}
      {topupOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setTopupOpen(false)}
        >
          <form
            onSubmit={handleTopup}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900">{tx("Top-Up Wallet Balance")}</h3>
            <p className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-indigo-900">
              {tx("Send money via bKash / Nagad / Bangla QR to Implesia Mart&apos;s official merchant account, then submit the TrxID below. Once verified, your available balance will update immediately.")}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Amount (BDT) *")}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={topupAmount}
                  onChange={(e) => setTopupAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  placeholder={tx("e.g. 500")}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Payment Method *")}
                </label>
                <select
                  value={topupMethod}
                  onChange={(e) => setTopupMethod(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="bkash">{tx("bKash")}</option>
                  <option value="nagad">{tx("Nagad")}</option>
                  <option value="bangla_qr">{tx("Bangla QR")}</option>
                  <option value="bank">{tx("Bank Transfer")}</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {tx("Sender Number *")}
              </label>
              <input
                type="tel"
                required
                minLength={6}
                value={topupSender}
                onChange={(e) => setTopupSender(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                placeholder="01XXXXXXXXX"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {tx("Transaction ID (TrxID) *")}
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={topupTrxId}
                onChange={(e) => setTopupTrxId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
                placeholder={tx("e.g. BKH782910")}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTopupOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {busy ? tx("Submitting...") : tx("Submit Top-Up")}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
