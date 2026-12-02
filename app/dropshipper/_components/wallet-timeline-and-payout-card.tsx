"use client";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import {
  createPayoutAccountChangeRequest,
  listPayoutAccountChangeRequests,
  type PayoutAccountChangeRequest,
} from "@/lib/mart-api/dropshipper-portal-ux";

import { useDropshipperPortal } from "./dropshipper-shell";

export function WalletTimelineAndPayoutCard({ unlockDays }: { unlockDays: number }) {
  const { tx } = useI18n();
  const { profile } = useDropshipperPortal();

  const [requests, setRequests] = useState<PayoutAccountChangeRequest[]>([]);
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<"bkash" | "nagad" | "rocket" | "bank">("bkash");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankBranch, setBankBranch] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await listPayoutAccountChangeRequests();
        if (active) setRequests(res.items);
      } catch {
        /* ignore */
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const hasPending = requests.some((r) => r.status === "pending");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    setOk("");
    try {
      const created = await createPayoutAccountChangeRequest({
        payout_method: method,
        payout_account_number: accountNumber.trim(),
        payout_account_name: accountName.trim(),
        bank_name: method === "bank" ? bankName.trim() : undefined,
        bank_branch: method === "bank" ? bankBranch.trim() : undefined,
        reason: reason.trim(),
      });
      setRequests((prev) => [created, ...prev]);
      setOpen(false);
      setAccountNumber("");
      setAccountName("");
      setReason("");
      setOk(tx("Payout account change request submitted for admin approval."));
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Visual Payout Timeline */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <p className="text-xs font-bold text-slate-900">{tx("How Your Profit Unlocks")}</p>
        <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-[11px]">
          {[
            { icon: "local_shipping", label: tx("Delivered") },
            { icon: "schedule", label: `${tx("Pending")} ${unlockDays}d` },
            { icon: "account_balance_wallet", label: tx("Available") },
            { icon: "payments", label: tx("Withdraw") },
          ].map((step, idx) => (
            <div
              key={step.label}
              className="flex flex-col items-center rounded-xl border border-slate-100 bg-slate-50 px-2 py-2.5"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#d6f7f5] text-[#0b5e56]">
                <MaterialIcon name={step.icon} className="text-[16px]" />
              </span>
              <span className="mt-1.5 font-semibold text-slate-800">{step.label}</span>
              <span className="text-[10px] text-slate-400">
                {idx + 1}/4
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Verified Payout Account (Read-Only + Change Request) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-slate-900">{tx("Verified Payout Account")}</p>
            <p className="mt-1 text-sm font-extrabold uppercase text-[#0b5e56]">
              {profile.payoutMethod} · {profile.payoutAccountNumber}
            </p>
            <p className="text-xs text-slate-500">{profile.payoutAccountName}</p>
          </div>
          {hasPending ? (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
              {tx("Change Request Pending")}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {tx("Request Change")}
            </button>
          )}
        </div>

        {ok ? <p className="mt-2 text-xs font-medium text-emerald-700">{ok}</p> : null}
        {err ? <p className="mt-2 text-xs font-medium text-rose-700">{err}</p> : null}

        {open ? (
          <form onSubmit={handleSubmit} className="mt-3 grid gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-2">
            <select
              value={method}
              onChange={(e) =>
                setMethod(e.target.value as "bkash" | "nagad" | "rocket" | "bank")
              }
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            >
              <option value="bkash">bKash</option>
              <option value="nagad">Nagad</option>
              <option value="rocket">Rocket</option>
              <option value="bank">Bank</option>
            </select>
            <input
              type="text"
              required
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder={tx("New Account Number")}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder={tx("Account Holder Name")}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={tx("Reason for change")}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            />
            {method === "bank" ? (
              <>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder={tx("Bank Name")}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={bankBranch}
                  onChange={(e) => setBankBranch(e.target.value)}
                  placeholder={tx("Branch Name")}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </>
            ) : null}
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#0b5e56] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#094c45]"
              >
                {busy ? tx("Submitting...") : tx("Submit Change Request")}
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </div>
  );
}
