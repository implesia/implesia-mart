"use client";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import {
  forwardPartnerWarrantyClaim,
  listPartnerWarrantyClaims,
  type WarrantyClaimItem,
} from "@/lib/mart-api/warranty";

export default function DropshipperWarrantyClaimsPage() {
  const { locale, tx } = useI18n();
  const isBn = locale === "bn";
  const [items, setItems] = useState<WarrantyClaimItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await listPartnerWarrantyClaims();
        if (active) setItems(res.items);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load claims.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function handleForward(claimId: string) {
    setBusyId(claimId);
    setError("");
    setNotice("");
    try {
      const updated = await forwardPartnerWarrantyClaim(
        claimId,
        noteById[claimId] ?? "",
      );
      setItems((prev) => prev.map((c) => (c.id === claimId ? updated : c)));
      setNotice(tx("Warranty claim forwarded with your note."));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to forward claim.");
    } finally {
      setBusyId(null);
    }
  }

  const openCount = items.filter((c) => c.status !== "resolved" && c.status !== "rejected").length;
  const resolvedCount = items.filter((c) => c.status === "resolved").length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          {tx("Warranty Claims")}
        </h1>
        <p className="text-xs text-slate-500">
          {tx("Customer warranty claims for your store orders. Add a note and forward to Implesia support.")}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-slate-500">
            {isBn ? "মোট ক্লেইম" : "Total Claims"}
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
            {loading ? "—" : items.length}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-2xs">
          <p className="text-xs font-medium text-amber-800">
            {isBn ? "চলমান / রিভিউ বাকি" : "Open / Pending Review"}
          </p>
          <p className="mt-1 text-2xl font-extrabold text-amber-700 tabular-nums">
            {loading ? "—" : openCount}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-2xs">
          <p className="text-xs font-medium text-emerald-800">
            {isBn ? "সমাধান হয়েছে" : "Resolved"}
          </p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
            {loading ? "—" : resolvedCount}
          </p>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
          {notice}
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          {tx("Loading warranty claims...")}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          {tx("No warranty claims yet.")}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((claim) => (
            <div
              key={claim.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-sm font-bold text-slate-900">
                    {claim.claim_number} · #{claim.order_number}
                  </p>
                  <p className="text-xs text-slate-600">
                    {claim.product_title} (×{claim.quantity})
                  </p>
                </div>
                <span className="rounded-full bg-[#d6f7f5] px-3 py-1 text-xs font-bold text-[#0b5e56]">
                  {claim.status_label_bn}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-700">{claim.description}</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={noteById[claim.id] ?? claim.partner_note ?? ""}
                  onChange={(e) =>
                    setNoteById((prev) => ({ ...prev, [claim.id]: e.target.value }))
                  }
                  placeholder={tx("Add partner note for Implesia review...")}
                  className="h-9 flex-1 rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#0b5e56]"
                />
                <button
                  type="button"
                  disabled={busyId === claim.id}
                  onClick={() => void handleForward(claim.id)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#0b5e56] px-3.5 text-xs font-bold text-white hover:bg-[#094c45] disabled:opacity-50"
                >
                  <MaterialIcon name="forward_to_inbox" className="text-[15px]" />
                  {busyId === claim.id ? tx("Forwarding...") : tx("Forward Note")}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
