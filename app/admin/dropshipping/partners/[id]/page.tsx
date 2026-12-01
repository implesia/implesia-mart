"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  adjustAdminDropshipperWallet,
  approveAdminDropshippingPartner,
  getAdminDropshippingPartner,
  getAdminPartner360Overview,
  reactivateAdminDropshippingPartner,
  suspendAdminDropshippingPartner,
  type AdminDropshipperPartner,
  type AdminPartner360Overview,
} from "@/lib/mart-api/admin-dropshipping";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

import { StorefrontDiagnosticCard } from "../_components/storefront-diagnostic-card";

export default function AdminPartner360InspectorPage() {
  const { tx } = useI18n();
  const params = useParams<{ id: string }>();
  const partnerId = params?.id ?? "";
  const { canRead, canWrite, isSuperadmin } = useAdminPermissions("dropshipping");

  const [partner, setPartner] = useState<AdminDropshipperPartner | null>(null);
  const [overview, setOverview] = useState<AdminPartner360Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  useEffect(() => {
    if (!canRead || !partnerId) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [p, ov] = await Promise.all([
          getAdminDropshippingPartner(partnerId),
          getAdminPartner360Overview(partnerId),
        ]);
        if (!active) return;
        setPartner(p);
        setOverview(ov);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load partner 360° view.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canRead, partnerId, reloadTick]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }

  async function runAction(fn: () => Promise<unknown>, successMsg: string) {
    setBusy(true);
    setError("");
    try {
      await fn();
      notify(successMsg);
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleWalletAdjust(e: React.FormEvent) {
    e.preventDefault();
    const numeric = Number(adjustAmount);
    if (!Number.isInteger(numeric) || numeric === 0) {
      setError("Enter a non-zero whole taka amount.");
      return;
    }
    await runAction(async () => {
      await adjustAdminDropshipperWallet(partnerId, {
        amount: numeric,
        reason: adjustReason.trim(),
      });
      setAdjustOpen(false);
      setAdjustAmount("");
      setAdjustReason("");
    }, `Adjusted wallet by ${numeric > 0 ? "+" : ""}${numeric} BDT.`);
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-600">
        {tx("You do not have permission to inspect Dropshipping Partners.")}
      </div>
    );
  }

  if (loading || !partner || !overview) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500">
        {error || tx("Loading 360° Partner Overview...")}
      </div>
    );
  }

  const liveStorePath = overview.store_slug ? `/s/${overview.store_slug}` : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/admin/dropshipping/partners"
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
          >
            <MaterialIcon name="arrow_back" className="text-[14px]" />
            {tx("Back to Partners &amp; KYC")}
          </Link>
          <AdminPageHeader
            title={`${partner.shopName} — 360° Inspector`}
            description={`${partner.userFullName} · ${partner.shopPhone} · Applied ${
              partner.createdAt ? formatDhakaDateTime(partner.createdAt) : "—"
            }`}
          />
        </div>

        {/* Quick Admin Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {liveStorePath ? (
            <Link
              href={liveStorePath}
              target="_blank"
              rel="noopener noreferrer"
              className={adminButtonClass.secondary}
            >
              <MaterialIcon name="open_in_new" className="text-[15px]" />
              {overview.store_published ? tx("Live Storefront") : tx("Storefront (Draft)")}
            </Link>
          ) : (
            <span className="inline-flex h-9 items-center rounded-lg border border-neutral-200 bg-neutral-50 px-3 text-xs font-medium text-neutral-500">
              {tx("No store")}
            </span>
          )}
          {canWrite && partner.status === "pending" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(
                  () => approveAdminDropshippingPartner(partner.id),
                  `Approved ${partner.shopName}.`,
                )
              }
              className={adminButtonClass.primary}
            >
              {tx("Approve")}
            </button>
          ) : null}
          {canWrite && partner.status === "approved" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(
                  () => suspendAdminDropshippingPartner(partner.id, "Suspended via 360° Inspector"),
                  `Suspended ${partner.shopName}.`,
                )
              }
              className="inline-flex h-9 items-center justify-center rounded-lg bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {tx("Suspend")}
            </button>
          ) : null}
          {canWrite && (partner.status === "suspended" || partner.status === "rejected") ? (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(
                  () => reactivateAdminDropshippingPartner(partner.id),
                  `Reactivated ${partner.shopName}.`,
                )
              }
              className={adminButtonClass.primary}
            >
              {tx("Reactivate")}
            </button>
          ) : null}
          {isSuperadmin ? (
            <button
              type="button"
              onClick={() => setAdjustOpen(true)}
              className={adminButtonClass.secondary}
            >
              {tx("Adjust Wallet")}
            </button>
          ) : null}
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

      <StorefrontDiagnosticCard profileId={partner.id} />

      {/* Executive Financial KPIs */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-neutral-500">
            {tx("Wholesale Revenue for Implesia")}
          </p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-indigo-700">
            {formatTaka(overview.wholesale_revenue_generated_bdt)}
          </p>
          <p className="mt-0.5 text-[11px] text-neutral-500">
            {tx("Partner Profit:")} {formatTaka(overview.partner_profit_total_bdt)}
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-neutral-500">{tx("Orders (Implesia vs External)")}</p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-neutral-900">
            {overview.implesia_orders_count}
            <span className="ml-1.5 text-sm font-semibold text-neutral-500">
              / {overview.external_orders_count} ext
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-neutral-500">
            {tx("Auto-Forward:")} {overview.auto_forward_orders ? tx("Enabled") : tx("Manual Confirm")}
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-neutral-500">{tx("Delivery &amp; RTO Health")}</p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-neutral-900">
            {overview.delivered_count}
            <span className="ml-1.5 text-sm font-semibold text-rose-600">
              · {overview.rto_rate_percent.toFixed(1)}{tx("% RTO")}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-neutral-500">
            {overview.returned_count} {tx("returned parcel(s) · Tier:")}{" "}
            <span className="font-bold uppercase">{overview.tier}</span>
          </p>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-neutral-500">{tx("Wallet Summary")}</p>
          <p
            className={cn(
              "mt-1.5 text-2xl font-extrabold tabular-nums",
              overview.available_balance < 0 ? "text-rose-600" : "text-emerald-700",
            )}
          >
            {formatTaka(overview.available_balance)}
          </p>
          <p className="mt-0.5 text-[11px] text-neutral-500">
            {tx("Pend:")} {formatTaka(overview.pending_balance)} {tx("· Withdrawn:")}{" "}
            {formatTaka(overview.total_withdrawn)}
          </p>
        </div>
      </div>

      {/* Top Products + Shop & KYC Profile */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xs">
          <div className="border-b border-neutral-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-neutral-900">{tx("Top Selling Products")}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-100 bg-neutral-50/80 text-neutral-500">
                  <th className="px-4 py-2">{tx("Product")}</th>
                  <th className="px-4 py-2 text-right">{tx("Qty")}</th>
                  <th className="px-4 py-2 text-right">{tx("Revenue")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {overview.top_products.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-neutral-500">
                      {tx("No delivered product sales recorded yet.")}
                    </td>
                  </tr>
                ) : (
                  overview.top_products.map((tp, idx) => (
                    <tr key={`${tp.title}-${idx}`}>
                      <td className="px-4 py-2.5 font-semibold text-neutral-900">{tp.title}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-neutral-700">
                        {tp.quantity}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold tabular-nums text-neutral-900">
                        {formatTaka(tp.revenue_bdt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-neutral-200 bg-white p-5 shadow-xs text-xs">
          <h2 className="text-sm font-bold text-neutral-900">{tx("Profile, Payout &amp; KYC")}</h2>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <span className="text-neutral-500">{tx("Status:")}</span>{" "}
              <span className="font-bold uppercase text-neutral-900">{partner.status}</span>
            </div>
            <div>
              <span className="text-neutral-500">{tx("Tier:")}</span>{" "}
              <span className="font-bold uppercase text-indigo-700">{partner.tier}</span>
            </div>
            <div>
              <span className="text-neutral-500">{tx("Payout Method:")}</span>{" "}
              <span className="font-bold uppercase text-neutral-900">{partner.payoutMethod}</span>
            </div>
            <div>
              <span className="text-neutral-500">{tx("Account No:")}</span>{" "}
              <span className="font-mono font-semibold text-neutral-900">
                {partner.payoutAccountNumber}
              </span>
            </div>
            <div className="col-span-2">
              <span className="text-neutral-500">{tx("NID Number:")}</span>{" "}
              <span className="font-mono font-semibold text-neutral-900">
                {partner.nidNumber || tx("Not provided")}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            {partner.nidFrontUrl ? (
              <a href={partner.nidFrontUrl} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={partner.nidFrontUrl}
                  alt={tx("NID Front")}
                  className="h-28 w-full rounded-lg border border-neutral-200 object-cover"
                />
              </a>
            ) : (
              <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-neutral-200 text-neutral-400">
                {tx("No NID Front")}
              </div>
            )}
            {partner.nidBackUrl ? (
              <a href={partner.nidBackUrl} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={partner.nidBackUrl}
                  alt={tx("NID Back")}
                  className="h-28 w-full rounded-lg border border-neutral-200 object-cover"
                />
              </a>
            ) : (
              <div className="flex h-28 items-center justify-center rounded-lg border border-dashed border-neutral-200 text-neutral-400">
                {tx("No NID Back")}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Wallet Adjust Modal */}
      {adjustOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleWalletAdjust}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-bold text-neutral-900">{tx("Adjust Partner Wallet")}</h3>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                {tx("Amount in BDT (positive to credit, negative to debit) *")}
              </label>
              <input
                type="number"
                required
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
                className={adminFieldClass}
                placeholder={tx("e.g. 500 or -200")}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                {tx("Audit Reason *")}
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                className={adminFieldClass}
                placeholder={tx("Reason for wallet adjustment")}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdjustOpen(false)}
                className={adminButtonClass.secondary}
              >
                {tx("Cancel")}
              </button>
              <button type="submit" disabled={busy} className={adminButtonClass.primary}>
                {busy ? tx("Applying...") : tx("Apply")}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
