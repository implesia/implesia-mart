"use client";

import { useEffect, useState } from "react";

import {
  decideAdminWarrantyClaim,
  getAdminWarrantyClaimRateReport,
  listAdminWarrantyClaims,
  type ProductClaimRateRow,
  type WarrantyClaimItem,
} from "@/lib/mart-api/warranty";

export default function AdminWarrantyClaimsPage() {
  const [claims, setClaims] = useState<WarrantyClaimItem[]>([]);
  const [report, setReport] = useState<ProductClaimRateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    async function loadAll() {
      try {
        const [cRes, rRes] = await Promise.all([
          listAdminWarrantyClaims(),
          getAdminWarrantyClaimRateReport(),
        ]);
        if (active) {
          setClaims(cRes.items);
          setReport(rRes);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load warranty claims.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadAll();
    return () => {
      active = false;
    };
  }, []);

  async function handleDecide(
    claimId: string,
    status: "approved_replace" | "approved_repair" | "info_requested" | "rejected" | "completed",
  ) {
    setBusyId(claimId);
    setError("");
    try {
      const updated = await decideAdminWarrantyClaim(claimId, {
        status,
        rejection_reason: status === "rejected" ? rejectReason[claimId] ?? "" : "",
      });
      setClaims((prev) => prev.map((c) => (c.id === claimId ? updated : c)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision failed.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Warranty Claims Queue</h1>
        <p className="text-xs text-slate-500">
          Review verified-product warranty claims (replace/repair/request info/reject) and monitor per-product claim rates.
        </p>
      </div>

      {error ? (
        <div className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          Loading warranty claims...
        </div>
      ) : (
        <div className="space-y-3">
          {claims.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              No warranty claims in queue.
            </div>
          ) : (
            claims.map((claim) => (
              <div
                key={claim.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-bold text-slate-900">
                      {claim.claim_number} · Order #{claim.order_number}
                    </p>
                    <p className="text-xs text-slate-600">
                      {claim.product_title} (×{claim.quantity})
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800">
                    {claim.status_label_en} ({claim.status_label_bn})
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-700">{claim.description}</p>
                {claim.partner_note ? (
                  <p className="mt-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                    Partner Note: {claim.partner_note}
                  </p>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === claim.id}
                    onClick={() => void handleDecide(claim.id, "approved_replace")}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Approve Replace
                  </button>
                  <button
                    type="button"
                    disabled={busyId === claim.id}
                    onClick={() => void handleDecide(claim.id, "approved_repair")}
                    className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50"
                  >
                    Approve Repair
                  </button>
                  <button
                    type="button"
                    disabled={busyId === claim.id}
                    onClick={() => void handleDecide(claim.id, "info_requested")}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Request Info
                  </button>
                  <input
                    type="text"
                    value={rejectReason[claim.id] ?? ""}
                    onChange={(e) =>
                      setRejectReason((prev) => ({ ...prev, [claim.id]: e.target.value }))
                    }
                    placeholder="Rejection reason..."
                    className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busyId === claim.id}
                    onClick={() => void handleDecide(claim.id, "rejected")}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {report.length > 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="mb-3 text-sm font-bold text-slate-900">
            Product Warranty Claim Rate Report
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2">Product</th>
                  <th className="py-2">Verified</th>
                  <th className="py-2">Warranty</th>
                  <th className="py-2 text-right">Delivered</th>
                  <th className="py-2 text-right">Claims</th>
                  <th className="py-2 text-right">Claim Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.map((row) => (
                  <tr key={row.product_id}>
                    <td className="py-2 font-semibold text-slate-900">{row.product_title}</td>
                    <td className="py-2">{row.is_verified ? "Verified" : "—"}</td>
                    <td className="py-2">{row.warranty_months} mo</td>
                    <td className="py-2 text-right tabular-nums">{row.delivered_units}</td>
                    <td className="py-2 text-right tabular-nums">{row.claim_count}</td>
                    <td className="py-2 text-right font-bold tabular-nums">
                      {row.claim_rate_pct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
