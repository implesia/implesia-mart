"use client";

import { useEffect, useMemo, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import {
  RowNumberCell,
  RowSelectCheckbox,
  SelectAllCheckbox,
  useTableSelection,
} from "@/app/admin/_components/table-selection";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import { InventoryPager } from "@/app/admin/inventory/_components/pager";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  getAdminDropshippingPayoutsOverview,
  listAdminDropshippingPayouts,
  markAdminDropshippingPayoutPaid,
  reconcileAdminDropshippingWallets,
  rejectAdminDropshippingPayout,
  type AdminDropshipperPayout,
  type AdminPayoutRunOverview,
  type PayoutRequestStatus,
} from "@/lib/mart-api/admin-dropshipping";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

import { PayoutBatchToolbar } from "./_components/payout-batch-toolbar";

const TABS: { value: PayoutRequestStatus; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "paid", label: "Paid" },
  { value: "rejected", label: "Rejected" },
];

const STATUS_BADGE: Record<PayoutRequestStatus, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  paid: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rejected: "border-rose-200 bg-rose-50 text-rose-700",
};

export default function AdminDropshippingPayoutsPage() {
  const { tx } = useI18n();
  const { canRead, canWrite } = useAdminPermissions("dropshipping");
  const [statusTab, setStatusTab] = useState<PayoutRequestStatus>("pending");
  const [scheduledDate, setScheduledDate] = useState<string>("");
  const [page, setPage] = useState(1);

  const [overview, setOverview] = useState<AdminPayoutRunOverview | null>(null);
  const [items, setItems] = useState<AdminDropshipperPayout[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [reconciling, setReconciling] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [payModal, setPayModal] = useState<{
    payout: AdminDropshipperPayout;
    transactionId: string;
    adminNote: string;
  } | null>(null);

  const [rejectModal, setRejectModal] = useState<{
    payout: AdminDropshipperPayout;
    reason: string;
  } | null>(null);

  const rowIds = useMemo(() => items.map((i) => i.id), [items]);
  const selection = useTableSelection(rowIds);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    async function fetchPayouts() {
      setLoading(true);
      setError("");
      try {
        const [res, ov] = await Promise.all([
          listAdminDropshippingPayouts({
            status: statusTab,
            scheduledDate: scheduledDate || undefined,
            page,
            pageSize: 20,
          }),
          getAdminDropshippingPayoutsOverview().catch(() => null),
        ]);
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setPages(res.pages);
        if (ov) setOverview(ov);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load payouts.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void fetchPayouts();
    return () => {
      active = false;
    };
  }, [canRead, page, statusTab, scheduledDate, refreshKey]);

  function reload() {
    setRefreshKey((k) => k + 1);
  }

  async function handleReconcile() {
    setReconciling(true);
    setError("");
    try {
      const report = await reconcileAdminDropshippingWallets();
      setToast(
        report.mismatchesCount === 0
          ? `Ledger reconciliation OK across ${report.checkedPartners} partner(s): 0 mismatches.`
          : `Alert: ${report.mismatchesCount} wallet mismatch(es) found across ${report.checkedPartners} partner(s).`,
      );
      setTimeout(() => setToast(""), 5000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reconciliation failed.");
    } finally {
      setReconciling(false);
    }
  }

  function copyAccount(id: string, number: string) {
    void navigator.clipboard.writeText(number);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  }

  async function handleMarkPaid(e: React.FormEvent) {
    e.preventDefault();
    if (!payModal) return;
    setBusy(true);
    setError("");
    try {
      await markAdminDropshippingPayoutPaid(payModal.payout.id, {
        transactionId: payModal.transactionId.trim(),
        adminNote: payModal.adminNote.trim(),
      });
      setPayModal(null);
      setToast("Payout marked as paid.");
      setTimeout(() => setToast(""), 3500);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mark paid.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReject(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectModal) return;
    setBusy(true);
    setError("");
    try {
      await rejectAdminDropshippingPayout(rejectModal.payout.id, rejectModal.reason.trim());
      setRejectModal(null);
      setToast("Payout rejected and refunded to partner's available balance.");
      setTimeout(() => setToast(""), 3500);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject payout.");
    } finally {
      setBusy(false);
    }
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-600">
        {tx("You do not have permission to view Payout Requests.")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title={tx("Payout Requests")}
        description={tx("Process partner withdrawals via bKash, Nagad, Rocket, or Bank and record TrxIDs.")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {canWrite ? (
              <button
                type="button"
                disabled={reconciling}
                onClick={() => void handleReconcile()}
                className={adminButtonClass.secondary}
              >
                {reconciling ? tx("Checking...") : tx("Reconcile Ledgers")}
              </button>
            ) : null}
            <PayoutBatchToolbar
              selectedPayouts={items.filter((i) => selection.selectedIds.has(i.id))}
              canWrite={canWrite}
              onCompleted={(msg) => {
                setToast(msg);
                selection.clear();
                reload();
                setTimeout(() => setToast(""), 4500);
              }}
            />
          </div>
        }
      />

      {overview ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-neutral-200/90 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-neutral-500">{tx("Total Partner Liability")}</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-neutral-900">
              {formatTaka(overview.totalLiability)}
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              {tx("Pending:")} {formatTaka(overview.totalPendingLiability)} · {tx("Available:")}{" "}
              {formatTaka(overview.totalAvailableLiability)}
            </p>
          </div>
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 shadow-xs">
            <p className="text-xs font-medium text-indigo-800">
              {tx("Next Payout Run:")} {overview.nextPayoutDate}
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums text-indigo-950">
              {formatTaka(overview.nextRunTotal)}
            </p>
            <p className="mt-0.5 text-[11px] text-indigo-700">
              {overview.nextRunCount} {tx("request(s) queued")}
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200/90 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-neutral-500">{tx("Locked in Pending Payouts")}</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-amber-700">
              {formatTaka(overview.totalLockedLiability)}
            </p>
          </div>
          <div
            className={cn(
              "rounded-xl border p-4 shadow-xs",
              overview.overdueCount > 0
                ? "border-rose-200 bg-rose-50"
                : "border-neutral-200/90 bg-white",
            )}
          >
            <p className="text-xs font-medium text-neutral-600">{tx("Overdue Requests")}</p>
            <p
              className={cn(
                "mt-1 text-xl font-bold tabular-nums",
                overview.overdueCount > 0 ? "text-rose-700" : "text-emerald-700",
              )}
            >
              {overview.overdueCount} ({formatTaka(overview.overdueTotal)})
            </p>
          </div>
        </div>
      ) : null}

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

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200/90 bg-white p-3 shadow-xs">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setStatusTab(tab.value);
                setPage(1);
              }}
              className={cn(
                "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition",
                statusTab === tab.value
                  ? "bg-neutral-900 text-white"
                  : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200/70",
              )}
            >
              {tx(tab.label)}
            </button>
          ))}
        </div>
        {overview && overview.upcomingRuns.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setScheduledDate("");
                setPage(1);
              }}
              className={cn(
                "rounded-lg px-2.5 py-1 text-[11px] font-semibold",
                !scheduledDate
                  ? "bg-indigo-600 text-white"
                  : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200",
              )}
            >
              {tx("All Run Dates")}
            </button>
            {overview.upcomingRuns.map((run) => (
              <button
                key={run.scheduledDate}
                type="button"
                onClick={() => {
                  setScheduledDate(run.scheduledDate);
                  setStatusTab("pending");
                  setPage(1);
                }}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-[11px] font-semibold",
                  scheduledDate === run.scheduledDate
                    ? "bg-indigo-600 text-white"
                    : "bg-indigo-50 text-indigo-800 hover:bg-indigo-100",
                )}
              >
                {run.scheduledDate} ({run.pendingCount} · {formatTaka(run.pendingTotal)})
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-xl border border-neutral-200/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50/80 text-xs font-semibold text-neutral-600">
                <th className="w-10 px-3 py-2.5 text-center">#</th>
                <th className="w-10 px-2 py-2.5">
                  <SelectAllCheckbox
                    checked={selection.allSelected}
                    indeterminate={selection.someSelected}
                    onChange={selection.toggleAll}
                  />
                </th>
                <th className="px-3 py-2.5">{tx("Dropshipper Shop")}</th>
                <th className="px-3 py-2.5 text-right">{tx("Amount")}</th>
                <th className="px-3 py-2.5">{tx("Method &amp; Account")}</th>
                <th className="px-3 py-2.5">{tx("Requested")}</th>
                <th className="px-3 py-2.5">{tx("Status / TrxID")}</th>
                <th className="px-3 py-2.5 text-right">{tx("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-neutral-500">
                    {tx("Loading payout requests...")}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-neutral-500">
                    {tx("No")} {statusTab} {tx("payout requests.")}
                  </td>
                </tr>
              ) : (
                items.map((payout, idx) => (
                  <tr key={payout.id} className="hover:bg-neutral-50/70">
                    <RowNumberCell index={idx} page={page} pageSize={20} />
                    <td className="px-2 py-2.5">
                      <RowSelectCheckbox
                        checked={selection.isSelected(payout.id)}
                        onChange={() => selection.toggleOne(payout.id)}
                        label={`Select payout for ${payout.shopName}`}
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-neutral-900">{payout.shopName}</p>
                      <p className="text-xs text-neutral-500">
                        {payout.userFullName} · {payout.shopPhone}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-neutral-900 tabular-nums">
                      {formatTaka(payout.amount)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-bold uppercase text-indigo-700">
                          {payout.payoutMethod}
                        </span>
                        <span className="font-mono text-xs font-semibold text-neutral-900">
                          {payout.payoutAccountNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyAccount(payout.id, payout.payoutAccountNumber)}
                          className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                          title={tx("Copy account number")}
                        >
                          <MaterialIcon
                            name={copiedId === payout.id ? "check" : "content_copy"}
                            className="text-[14px]"
                          />
                        </button>
                      </div>
                      {payout.payoutAccountName || payout.bankName ? (
                        <p className="text-[11px] text-neutral-500">
                          {[payout.payoutAccountName, payout.bankName, payout.bankBranch]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-neutral-600">
                      {payout.createdAt ? formatDhakaDateTime(payout.createdAt) : "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize",
                          STATUS_BADGE[payout.status],
                        )}
                      >
                        {payout.status}
                      </span>
                      {payout.transactionId ? (
                        <p className="mt-0.5 font-mono text-[11px] text-neutral-600">
                          {tx("Trx:")} {payout.transactionId}
                        </p>
                      ) : null}
                      {payout.adminNote ? (
                        <p className="mt-0.5 max-w-[180px] truncate text-[11px] text-neutral-500">
                          {payout.adminNote}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {canWrite && payout.status === "pending" ? (
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setPayModal({ payout, transactionId: "", adminNote: "" })
                            }
                            className={adminButtonClass.primary}
                          >
                            {tx("Mark Paid")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectModal({ payout, reason: "" })}
                            className={"inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50"}
                          >
                            {tx("Reject")}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-neutral-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-neutral-100 px-4 py-2.5">
          <InventoryPager
            page={page}
            pages={pages}
            total={total}
            pageSize={20}
            onPage={(next) => setPage(next)}
          />
        </div>
      </div>

      {/* Mark Paid Modal */}
      {payModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleMarkPaid}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-bold text-neutral-900">{tx("Mark Payout as Paid")}</h3>
            <div className="rounded-lg bg-neutral-50 p-3 text-xs text-neutral-700 space-y-1">
              <p>
                {tx("Shop:")} <span className="font-semibold">{payModal.payout.shopName}</span>
              </p>
              <p>
                {tx("Amount:")}{" "}
                <span className="font-bold text-emerald-700">
                  {formatTaka(payModal.payout.amount)}
                </span>{" "}
                {tx("via")} <span className="uppercase">{payModal.payout.payoutMethod}</span> (
                {payModal.payout.payoutAccountNumber})
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                {tx("Transaction ID (TrxID) *")}
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={payModal.transactionId}
                onChange={(e) =>
                  setPayModal({ ...payModal, transactionId: e.target.value })
                }
                className={adminFieldClass}
                placeholder={tx("e.g. BK9X8A7C12")}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                {tx("Note (optional)")}
              </label>
              <input
                type="text"
                value={payModal.adminNote}
                onChange={(e) =>
                  setPayModal({ ...payModal, adminNote: e.target.value })
                }
                className={adminFieldClass}
                placeholder={tx("Optional internal note")}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className={adminButtonClass.secondary}
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={busy}
                className={adminButtonClass.primary}
              >
                {busy ? tx("Processing...") : tx("Confirm Paid")}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Reject Modal */}
      {rejectModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleReject}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-bold text-neutral-900">{tx("Reject Payout Request")}</h3>
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              {tx("Rejecting this request will automatically refund")}{" "}
              <span className="font-bold">{formatTaka(rejectModal.payout.amount)}</span> {tx("back to")}{" "}
              <span className="font-semibold">{rejectModal.payout.shopName}</span>{tx("&apos;s available wallet balance.")}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                {tx("Rejection Reason *")}
              </label>
              <textarea
                rows={3}
                required
                minLength={3}
                value={rejectModal.reason}
                onChange={(e) =>
                  setRejectModal({ ...rejectModal, reason: e.target.value })
                }
                className={adminFieldClass}
                placeholder={tx("e.g. Invalid bKash number or mismatch")}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className={adminButtonClass.secondary}
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={busy}
                className={"inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50"}
              >
                {busy ? tx("Refunding...") : tx("Reject & Refund")}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
