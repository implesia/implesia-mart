"use client";

import { useEffect, useMemo, useState } from "react";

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
  approveAdminDropshippingTopup,
  listAdminDropshippingTopups,
  rejectAdminDropshippingTopup,
  type AdminDropshipperTopup,
  type TopupRequestStatus,
} from "@/lib/mart-api/admin-dropshipping";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

const TABS: { value: TopupRequestStatus; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const STATUS_BADGE: Record<TopupRequestStatus, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rejected: "border-rose-200 bg-rose-50 text-rose-700",
};

export default function AdminDropshippingTopupsPage() {
  const { tx } = useI18n();
  const { canRead, canWrite } = useAdminPermissions("dropshipping");
  const [statusTab, setStatusTab] = useState<TopupRequestStatus>("pending");
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<AdminDropshipperTopup[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const [approveModal, setApproveModal] = useState<{
    topup: AdminDropshipperTopup;
    adminNote: string;
  } | null>(null);

  const [rejectModal, setRejectModal] = useState<{
    topup: AdminDropshipperTopup;
    reason: string;
  } | null>(null);

  const rowIds = useMemo(() => items.map((i) => i.id), [items]);
  const selection = useTableSelection(rowIds);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    async function fetchTopups() {
      setLoading(true);
      setError("");
      try {
        const res = await listAdminDropshippingTopups({
          status: statusTab,
          page,
          pageSize: 20,
        });
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setPages(res.pages);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load top-up requests.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void fetchTopups();
    return () => {
      active = false;
    };
  }, [canRead, page, statusTab, refreshKey]);

  function reload() {
    setRefreshKey((k) => k + 1);
  }

  async function handleApprove(e: React.FormEvent) {
    e.preventDefault();
    if (!approveModal) return;
    setBusy(true);
    setError("");
    try {
      await approveAdminDropshippingTopup(
        approveModal.topup.id,
        approveModal.adminNote.trim(),
      );
      setApproveModal(null);
      setToast("Top-up approved and credited to partner's available balance.");
      setTimeout(() => setToast(""), 3500);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve top-up.");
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
      await rejectAdminDropshippingTopup(rejectModal.topup.id, rejectModal.reason.trim());
      setRejectModal(null);
      setToast("Top-up request rejected.");
      setTimeout(() => setToast(""), 3500);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject top-up.");
    } finally {
      setBusy(false);
    }
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-600">
        {tx("You do not have permission to view Wallet Top-Ups.")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title={tx("Wallet Top-Ups")}
        description={tx("Verify Bangla QR or bKash/Nagad Send Money TrxIDs to clear negative RTO balances.")}
      />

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

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-neutral-200/90 bg-white p-3 shadow-xs">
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
                <th className="px-3 py-2.5">{tx("Method &amp; Sender")}</th>
                <th className="px-3 py-2.5">{tx("Transaction ID")}</th>
                <th className="px-3 py-2.5">{tx("Submitted")}</th>
                <th className="px-3 py-2.5">{tx("Status")}</th>
                <th className="px-3 py-2.5 text-right">{tx("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-neutral-500">
                    {tx("Loading top-up requests...")}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-neutral-500">
                    {tx("No")} {statusTab} {tx("top-up requests.")}
                  </td>
                </tr>
              ) : (
                items.map((topup, idx) => (
                  <tr key={topup.id} className="hover:bg-neutral-50/70">
                    <RowNumberCell index={idx} page={page} pageSize={20} />
                    <td className="px-2 py-2.5">
                      <RowSelectCheckbox
                        checked={selection.isSelected(topup.id)}
                        onChange={() => selection.toggleOne(topup.id)}
                        label={`Select top-up for ${topup.shopName}`}
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-neutral-900">{topup.shopName}</p>
                      <p className="text-xs text-neutral-500">
                        {topup.userFullName} · {topup.shopPhone}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-emerald-700 tabular-nums">
                      +{formatTaka(topup.amount)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] font-semibold uppercase text-neutral-700">
                        {topup.paymentMethod}
                      </span>
                      <p className="mt-0.5 font-mono text-xs text-neutral-700">
                        {topup.senderNumber}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs font-semibold text-neutral-900">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{topup.transactionId}</span>
                        {topup.hasDuplicateTrxId ? (
                          <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-sans text-[10px] font-bold text-rose-700">
                            {tx("Duplicate TrxID")}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-neutral-600">
                      {topup.createdAt ? formatDhakaDateTime(topup.createdAt) : "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize",
                          STATUS_BADGE[topup.status],
                        )}
                      >
                        {topup.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {canWrite && topup.status === "pending" ? (
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setApproveModal({ topup, adminNote: "" })}
                            className={adminButtonClass.primary}
                          >
                            {tx("Approve")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectModal({ topup, reason: "" })}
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

      {/* Approve Modal */}
      {approveModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleApprove}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-bold text-neutral-900">{tx("Approve Wallet Top-Up")}</h3>
            <div className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900 space-y-1">
              <p>
                {tx("Shop:")} <span className="font-semibold">{approveModal.topup.shopName}</span>
              </p>
              <p>
                {tx("Credit:")}{" "}
                <span className="font-bold">+{formatTaka(approveModal.topup.amount)}</span> {tx("· TrxID:")} <span className="font-mono font-bold">{approveModal.topup.transactionId}</span>
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                {tx("Verification Note (optional)")}
              </label>
              <input
                type="text"
                value={approveModal.adminNote}
                onChange={(e) =>
                  setApproveModal({ ...approveModal, adminNote: e.target.value })
                }
                className={adminFieldClass}
                placeholder={tx("e.g. Verified in bKash merchant app")}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApproveModal(null)}
                className={adminButtonClass.secondary}
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={busy}
                className={adminButtonClass.primary}
              >
                {busy ? tx("Crediting...") : tx("Approve & Credit")}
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
            <h3 className="text-base font-bold text-neutral-900">{tx("Reject Top-Up Request")}</h3>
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
                placeholder={tx("e.g. TrxID not found or amount mismatch")}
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
                {busy ? tx("Saving...") : tx("Confirm Reject")}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
