"use client";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  createDropshipperPayout,
  createDropshipperTopup,
  getDropshipperWallet,
  listDropshipperPayouts,
  listDropshipperTopups,
  listDropshipperWalletTransactions,
  type DropshipperPayout,
  type DropshipperTopup,
  type DropshipperWalletSummary,
  type DropshipperWalletTransaction,
} from "@/lib/mart-api/dropshipper";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { useDropshipperPortal } from "../_components/dropshipper-shell";
import { WalletTimelineAndPayoutCard } from "../_components/wallet-timeline-and-payout-card";
import { useI18n } from "@/lib/i18n/provider";

export default function DropshipperWalletPage() {
  const { tx } = useI18n();
  const { profile } = useDropshipperPortal();
  const [tab, setTab] = useState<"ledger" | "payouts" | "topups">("ledger");
  const [refreshTick, setRefreshTick] = useState(0);

  const [wallet, setWallet] = useState<DropshipperWalletSummary | null>(null);
  const [txs, setTxs] = useState<DropshipperWalletTransaction[]>([]);
  const [payouts, setPayouts] = useState<DropshipperPayout[]>([]);
  const [topups, setTopups] = useState<DropshipperTopup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Modals
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [topupOpen, setTopupOpen] = useState(false);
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
          listDropshipperWalletTransactions({ page: 1, pageSize: 50 }),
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
  }, [refreshTick]);

  async function handleWithdraw(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(withdrawAmount);
    if (!Number.isInteger(amount) || amount <= 0) return;
    setBusy(true);
    setError("");
    try {
      await createDropshipperPayout({ amount });
      setWithdrawOpen(false);
      setWithdrawAmount("");
      setToast("Withdrawal request submitted! Amount locked until admin processes payment.");
      setTimeout(() => setToast(""), 4000);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Withdrawal request failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleTopup(e: React.FormEvent) {
    e.preventDefault();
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
      });
      setTopupOpen(false);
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{tx("Wallet &amp; Payouts")}</h1>
          <p className="text-xs text-slate-500">
            {tx("Double-entry profit ledger, T+")}{wallet?.payoutUnlockDays ?? 3} {tx("auto-unlock, withdrawals, and RTO top-ups.")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTopupOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MaterialIcon name="add_card" className="text-[16px]" />
            {tx("Top-Up Wallet")}
          </button>
          <button
            type="button"
            onClick={() => setWithdrawOpen(true)}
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

      {/* Balance KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
          <p className="text-xs font-medium text-slate-500">{tx("Total Withdrawn")}</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {loading ? "—" : formatTaka(wallet?.totalWithdrawn ?? 0)}
          </p>
        </div>
      </div>

      {/* Phase 4B: Visual Profit Timeline & Read-Only Payout Account */}
      <WalletTimelineAndPayoutCard unlockDays={wallet?.payoutUnlockDays ?? 3} />

      {/* Tabs */}
      <div className="flex gap-1.5 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs">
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

      {/* Tab Tables */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          {tab === "ledger" ? (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 font-semibold text-slate-500">
                  <th className="px-4 py-2.5">{tx("Date")}</th>
                  <th className="px-4 py-2.5">{tx("Entry Type")}</th>
                  <th className="px-4 py-2.5">{tx("Bucket")}</th>
                  <th className="px-4 py-2.5">{tx("Note")}</th>
                  <th className="px-4 py-2.5 text-right">{tx("Amount")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {txs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      {tx("No wallet transactions yet.")}
                    </td>
                  </tr>
                ) : (
                  txs.map((tx) => (
                    <tr key={tx.id}>
                      <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">
                        {formatDhakaDateTime(tx.createdAt)}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-slate-800">
                        {tx.entryType}
                      </td>
                      <td className="px-4 py-2.5 uppercase text-slate-500">{tx.balanceBucket}</td>
                      <td className="px-4 py-2.5 text-slate-600">{tx.note}</td>
                      <td
                        className={cn(
                          "px-4 py-2.5 text-right font-bold tabular-nums",
                          tx.amount >= 0 ? "text-emerald-700" : "text-rose-600",
                        )}
                      >
                        {tx.amount >= 0 ? "+" : ""}
                        {formatTaka(tx.amount)}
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
                  <th className="px-4 py-2.5">{tx("Method &amp; Account")}</th>
                  <th className="px-4 py-2.5 text-right">{tx("Amount")}</th>
                  <th className="px-4 py-2.5">{tx("Status / TrxID")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payouts.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                      {tx("No payout requests yet.")}
                    </td>
                  </tr>
                ) : (
                  payouts.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 text-slate-500">
                        {formatDhakaDateTime(p.createdAt)}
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
                          {p.status}
                        </span>
                        {p.transactionId ? (
                          <span className="ml-2 font-mono text-emerald-700">
                            {tx("Trx:")} {p.transactionId}
                          </span>
                        ) : null}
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
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
              <p>
                {tx("Available:")}{" "}
                <span className="font-bold text-emerald-700">
                  {formatTaka(wallet?.availableBalance ?? 0)}
                </span>{" "}
                {tx("(Min:")} {formatTaka(wallet?.minWithdrawalAmount ?? 500)})
              </p>
              <p>
                {tx("Verified Account:")}{" "}
                <span className="font-bold uppercase">{profile.payoutMethod}</span> ·{" "}
                <span className="font-mono font-bold">{profile.payoutAccountNumber}</span>
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {tx("Withdrawal Amount (BDT) *")}
              </label>
              <input
                type="number"
                required
                min={wallet?.minWithdrawalAmount ?? 500}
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
