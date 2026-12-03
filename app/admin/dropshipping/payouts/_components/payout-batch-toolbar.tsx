"use client";

import { useState } from "react";

import { adminButtonClass } from "@/app/admin/_components/admin-ui";
import { useI18n } from "@/lib/i18n/provider";
import {
  bulkMarkPayoutsPaid,
  downloadPayoutBatchXlsx,
  previewPayoutBatchXlsx,
  type PayoutBatchImportPreviewResponse,
} from "@/lib/mart-api/admin-dropship-automation";
import type { AdminDropshipperPayout } from "@/lib/mart-api/admin-dropshipping";
import { formatTaka } from "@/lib/mart-mock/store";

export function PayoutBatchToolbar({
  selectedPayouts,
  canWrite,
  onCompleted,
}: {
  selectedPayouts: AdminDropshipperPayout[];
  canWrite: boolean;
  onCompleted: (message: string) => void;
}) {
  const { tx } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [mode, setMode] = useState<"manual" | "xlsx">("manual");
  const [trxMap, setTrxMap] = useState<Record<string, string>>({});
  const [xlsxPreview, setXlsxPreview] = useState<PayoutBatchImportPreviewResponse | null>(null);

  const pendingSelected = selectedPayouts.filter((p) => p.status === "pending");

  async function handleExport() {
    setBusy(true);
    setError("");
    try {
      const blob = await downloadPayoutBatchXlsx("pending");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "dropship-payouts-pending.xlsx";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUploadXlsx(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const res = await previewPayoutBatchXlsx(file);
      setXlsxPreview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse .xlsx file.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmBulkPaid() {
    setBusy(true);
    setError("");
    try {
      const items =
        mode === "xlsx"
          ? (xlsxPreview?.rows ?? [])
              .filter((r) => r.valid)
              .map((r) => ({
                payout_id: r.payout_id,
                payment_reference: r.payment_reference,
                admin_note: r.admin_note,
              }))
          : pendingSelected
              .map((p) => ({
                payout_id: p.id,
                payment_reference: (trxMap[p.id] ?? "").trim(),
              }))
              .filter((i) => i.payment_reference.length >= 2);

      if (items.length === 0) {
        setError("Enter at least one valid TrxID before confirming.");
        setBusy(false);
        return;
      }

      const res = await bulkMarkPayoutsPaid(items);
      setModalOpen(false);
      setXlsxPreview(null);
      setTrxMap({});
      onCompleted(
        `Bulk payout settled: ${res.paid_count} paid${
          res.failed.length > 0 ? `, ${res.failed.length} failed` : ""
        }.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk mark paid failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleExport()}
          className={adminButtonClass.secondary}
        >
          {tx("Export Pending (.xlsx)")}
        </button>
        {canWrite ? (
          <button
            type="button"
            onClick={() => {
              setError("");
              setModalOpen(true);
            }}
            className={adminButtonClass.primary}
          >
            {tx("Bulk Mark Paid")} ({pendingSelected.length})
          </button>
        ) : null}
      </div>

      {error && !modalOpen ? (
        <p className="text-xs font-medium text-rose-700">{error}</p>
      ) : null}

      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl space-y-4 rounded-2xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <h3 className="text-sm font-bold text-neutral-900">
                {tx("Bulk Mark Payouts Paid (Manual or .xlsx)")}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-xs font-semibold text-neutral-500 hover:text-neutral-900"
              >
                {tx("Close")}
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode("manual")}
                className={
                  mode === "manual" ? adminButtonClass.primary : adminButtonClass.secondary
                }
              >
                {tx("Manual TrxID")} ({pendingSelected.length})
              </button>
              <button
                type="button"
                onClick={() => setMode("xlsx")}
                className={mode === "xlsx" ? adminButtonClass.primary : adminButtonClass.secondary}
              >
                {tx("Upload Filled .xlsx")}
              </button>
            </div>

            {error ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            ) : null}

            {mode === "manual" ? (
              pendingSelected.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  {tx("Select one or more pending payouts in the table first, or switch to Upload Filled .xlsx.")}
                </p>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {pendingSelected.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 p-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold text-neutral-900">
                          {p.shopName} · {formatTaka(p.amount)}
                        </p>
                        <p className="font-mono text-[11px] text-neutral-500">
                          {p.payoutMethod.toUpperCase()} · {p.payoutAccountNumber}
                        </p>
                      </div>
                      <input
                        type="text"
                        value={trxMap[p.id] ?? ""}
                        onChange={(e) =>
                          setTrxMap((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        placeholder="TrxID *"
                        className="w-48 rounded-lg border border-neutral-300 px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div className="space-y-3">
                <input
                  type="file"
                  accept=".xlsx"
                  disabled={busy}
                  onChange={(e) => void handleUploadXlsx(e)}
                  className="block w-full text-xs text-neutral-600"
                />
                {xlsxPreview ? (
                  <div className="max-h-60 overflow-y-auto rounded-xl border border-neutral-200">
                    <div className="bg-neutral-50 px-3 py-2 text-xs font-semibold text-neutral-700">
                      {xlsxPreview.valid_count} valid / {xlsxPreview.invalid_count} invalid (
                      {xlsxPreview.total_rows} rows)
                    </div>
                    <table className="w-full text-left text-xs">
                      <tbody className="divide-y divide-neutral-100">
                        {xlsxPreview.rows.map((r) => (
                          <tr key={`${r.row_number}-${r.payout_id}`}>
                            <td className="px-3 py-1.5">#{r.row_number}</td>
                            <td className="px-3 py-1.5 font-medium">{r.shop_name || r.payout_id}</td>
                            <td className="px-3 py-1.5 font-mono">{r.payment_reference || "—"}</td>
                            <td className="px-3 py-1.5">
                              {r.valid ? (
                                <span className="font-bold text-emerald-700">OK</span>
                              ) : (
                                <span className="font-semibold text-rose-700">{r.error}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className={adminButtonClass.secondary}
              >
                {tx("Cancel")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmBulkPaid()}
                className={adminButtonClass.primary}
              >
                {busy ? tx("Processing...") : tx("Confirm Bulk Paid")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
