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
import { AdminNidViewer } from "@/app/admin/dropshipping/partners/_components/admin-nid-viewer";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  adjustAdminDropshipperWallet,
  approveAdminDropshippingPartner,
  getAdminDropshippingPartner,
  getAdminPartner360Overview,
  getAdminPartnerHistory,
  grantAdminPartnerSubscription,
  listAdminDropshipperPlans,
  reactivateAdminDropshippingPartner,
  suspendAdminDropshippingPartner,
  type AdminDropshipperPartner,
  type AdminDropshipperPlan,
  type AdminPartner360Overview,
} from "@/lib/mart-api/admin-dropshipping";
import type { PartnerHistoryResponse } from "@/lib/mart-api/dropshipper-hybrid";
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
  const [history, setHistory] = useState<PartnerHistoryResponse | null>(null);
  const [plans, setPlans] = useState<AdminDropshipperPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  const [grantOpen, setGrantOpen] = useState(false);
  const [grantPlanId, setGrantPlanId] = useState("");
  const [grantCycle, setGrantCycle] = useState<"monthly" | "yearly">("monthly");
  const [grantDays, setGrantDays] = useState("30");
  const [grantReason, setGrantReason] = useState("");

  useEffect(() => {
    if (!canRead || !partnerId) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [p, ov, hist, planList] = await Promise.all([
          getAdminDropshippingPartner(partnerId),
          getAdminPartner360Overview(partnerId),
          getAdminPartnerHistory(partnerId).catch(() => null),
          listAdminDropshipperPlans().catch(() => []),
        ]);
        if (!active) return;
        setPartner(p);
        setOverview(ov);
        setHistory(hist);
        const sorted = [...planList].sort((a, b) => a.sort_order - b.sort_order);
        setPlans(sorted);
        if (!grantPlanId && sorted.length > 0) {
          const defaultPlan = sorted.find((pl) => pl.slug === "growth") ?? sorted[0];
          if (defaultPlan) setGrantPlanId(defaultPlan.id);
        }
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
  }, [canRead, partnerId, reloadTick, grantPlanId]);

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

  async function handleGrantPlan(e: React.FormEvent) {
    e.preventDefault();
    const days = Number(grantDays);
    if (!grantPlanId || !Number.isInteger(days) || days < 1) {
      setError("Select a plan and valid duration in days.");
      return;
    }
    await runAction(async () => {
      await grantAdminPartnerSubscription(partnerId, {
        plan_id: grantPlanId,
        billing_cycle: grantCycle,
        duration_days: days,
        reason: grantReason.trim(),
      });
      setGrantOpen(false);
      setGrantReason("");
    }, tx("Subscription plan granted and recorded in history."));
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
          {canWrite ? (
            <button
              type="button"
              onClick={() => setGrantOpen(true)}
              className={adminButtonClass.secondary}
            >
              <MaterialIcon name="workspace_premium" className="text-[15px]" />
              {tx("Grant / Change Plan")}
            </button>
          ) : null}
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

          <AdminNidViewer
            profileId={partner.id}
            hasNidFront={partner.hasNidFront}
            hasNidBack={partner.hasNidBack}
            hasLegacyUnmigratedNid={partner.hasLegacyUnmigratedNid}
            showHeader={false}
            compact
          />
        </section>
      </div>

      {/* Subscription Period History */}
      <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-neutral-900">
              {tx("Subscription Period History")}
            </h2>
            <p className="text-[11px] text-neutral-500">
              {tx("Every purchased, renewed, auto-renewed, or admin-granted plan period.")}
            </p>
          </div>
          {canWrite ? (
            <button
              type="button"
              onClick={() => setGrantOpen(true)}
              className={adminButtonClass.secondary}
            >
              {tx("Grant / Change Plan")}
            </button>
          ) : null}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50 font-semibold text-neutral-500">
                <th className="px-4 py-2.5">{tx("Plan")}</th>
                <th className="px-4 py-2.5">{tx("Period (Asia/Dhaka)")}</th>
                <th className="px-4 py-2.5">{tx("Method & Reference")}</th>
                <th className="px-4 py-2.5">{tx("Approved By / Reason")}</th>
                <th className="px-4 py-2.5 text-right">{tx("Amount")}</th>
                <th className="px-4 py-2.5">{tx("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {!history || history.periods.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-neutral-400">
                    {tx("No subscription periods recorded yet.")}
                  </td>
                </tr>
              ) : (
                history.periods.map((period) => (
                  <tr key={period.id}>
                    <td className="px-4 py-2.5 font-semibold text-neutral-900">
                      {period.plan_name}{" "}
                      <span className="text-[11px] font-normal text-neutral-500">
                        ({period.billing_cycle})
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-neutral-600">
                      {formatDhakaDateTime(period.period_start)}
                      {period.period_end ? ` → ${formatDhakaDateTime(period.period_end)}` : ""}
                    </td>
                    <td className="px-4 py-2.5 text-neutral-700">
                      <span className="font-semibold uppercase">{period.payment_method}</span>
                      {period.payment_reference ? (
                        <div className="font-mono text-[11px] text-neutral-400">
                          {period.payment_reference}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-2.5 text-neutral-600">
                      {period.approved_by_name ? (
                        <div className="font-medium text-neutral-800">{period.approved_by_name}</div>
                      ) : null}
                      {period.reason ? <div className="text-[11px]">{period.reason}</div> : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold tabular-nums text-neutral-900">
                      {formatTaka(period.amount)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold uppercase text-neutral-700">
                        {period.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Account Event Timeline */}
      <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xs">
        <div className="border-b border-neutral-100 px-5 py-3.5">
          <h2 className="text-sm font-bold text-neutral-900">{tx("Account Event Timeline")}</h2>
          <p className="text-[11px] text-neutral-500">
            {tx("Auditable timeline of lifecycle, storefront, subscription, payout, and wallet events.")}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50 font-semibold text-neutral-500">
                <th className="px-4 py-2.5">{tx("Time (Asia/Dhaka)")}</th>
                <th className="px-4 py-2.5">{tx("Event")}</th>
                <th className="px-4 py-2.5">{tx("Actor")}</th>
                <th className="px-4 py-2.5">{tx("Details / Reason")}</th>
                <th className="px-4 py-2.5 text-right">{tx("Amount")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {!history || history.events.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-neutral-400">
                    {tx("No account events recorded yet.")}
                  </td>
                </tr>
              ) : (
                history.events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="whitespace-nowrap px-4 py-2.5 text-neutral-500">
                      {formatDhakaDateTime(ev.occurred_at)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700">
                        {ev.event_type}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-neutral-700">
                      <span className="uppercase text-[10px] font-bold text-neutral-400">
                        {ev.actor_type}
                      </span>
                      {ev.actor_name ? <div className="font-medium">{ev.actor_name}</div> : null}
                    </td>
                    <td className="px-4 py-2.5 text-neutral-600">
                      {ev.plan_name ? (
                        <span className="mr-1.5 font-semibold text-neutral-900">
                          {ev.plan_name}
                        </span>
                      ) : null}
                      {ev.method ? (
                        <span className="mr-1.5 uppercase text-neutral-500">{ev.method}</span>
                      ) : null}
                      {ev.reference ? (
                        <span className="mr-1.5 font-mono text-[11px] text-neutral-400">
                          {ev.reference}
                        </span>
                      ) : null}
                      {ev.reason ? <div className="text-[11px]">{ev.reason}</div> : null}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-neutral-900">
                      {ev.amount !== null ? formatTaka(ev.amount) : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Grant / Extend / Change Plan Modal */}
      {grantOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleGrantPlan}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-bold text-neutral-900">
              {tx("Grant / Extend / Change Plan")}
            </h3>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                {tx("Plan *")}
              </label>
              <select
                required
                value={grantPlanId}
                onChange={(e) => setGrantPlanId(e.target.value)}
                className={adminFieldClass}
              >
                {plans.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.name} ({pl.slug})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Billing Cycle")}
                </label>
                <select
                  value={grantCycle}
                  onChange={(e) => setGrantCycle(e.target.value as "monthly" | "yearly")}
                  className={adminFieldClass}
                >
                  <option value="monthly">{tx("Monthly")}</option>
                  <option value="yearly">{tx("Yearly")}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Duration (Days) *")}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={3650}
                  value={grantDays}
                  onChange={(e) => setGrantDays(e.target.value)}
                  className={adminFieldClass}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                {tx("Audit Reason *")}
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={grantReason}
                onChange={(e) => setGrantReason(e.target.value)}
                className={adminFieldClass}
                placeholder={tx("e.g. Launch promo or partner support grant")}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGrantOpen(false)}
                className={adminButtonClass.secondary}
              >
                {tx("Cancel")}
              </button>
              <button type="submit" disabled={busy} className={adminButtonClass.primary}>
                {busy ? tx("Granting...") : tx("Grant Plan")}
              </button>
            </div>
          </form>
        </div>
      ) : null}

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
