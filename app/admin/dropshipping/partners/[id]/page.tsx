"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import {
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import { AdminNidCheckBadge } from "@/app/admin/dropshipping/partners/_components/admin-nid-check-badge";
import { AdminNidViewer } from "@/app/admin/dropshipping/partners/_components/admin-nid-viewer";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import { useI18n } from "@/lib/i18n/provider";
import {
  buildQuery,
  createPartnerNote,
  downloadConsoleXlsx,
  getPartnerOrdersTab,
  getPartnerSubscriptionTab,
  getPartnerWalletTab,
  grantPartnerPlan,
  listPartnerEvents,
  listPartnerNotes,
  type PartnerAccountEvent,
  type PartnerAdminNote,
  type PartnerOrdersTabResponse,
  type PartnerSubscriptionTabResponse,
  type PartnerWalletTabResponse,
} from "@/lib/mart-api/admin-dropshipper-console";
import {
  adjustAdminDropshipperWallet,
  approveAdminDropshippingPartner,
  getAdminDropshippingPartner,
  getAdminPartner360Overview,
  listAdminDropshipperPlans,
  reactivateAdminDropshippingPartner,
  rejectAdminDropshippingPartner,
  setAdminPartnerAutoForwardLock,
  suspendAdminDropshippingPartner,
  type AdminDropshipperPartner,
  type AdminDropshipperPlan,
  type AdminPartner360Overview,
} from "@/lib/mart-api/admin-dropshipping";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { AdminPartnerDomainsCard } from "../_components/admin-partner-domains-card";
import { StorefrontDiagnosticCard } from "../_components/storefront-diagnostic-card";

type PartnerTab =
  | "summary"
  | "orders"
  | "subscription"
  | "wallet"
  | "kyc"
  | "store"
  | "activity"
  | "notes";

const TABS: Array<{ id: PartnerTab; label: string }> = [
  { id: "summary", label: "Summary" },
  { id: "orders", label: "Orders" },
  { id: "subscription", label: "Subscription" },
  { id: "wallet", label: "Wallet & Payouts" },
  { id: "kyc", label: "KYC & Profile" },
  { id: "store", label: "Store" },
  { id: "activity", label: "Activity" },
  { id: "notes", label: "Notes" },
];

function isPartnerTab(v: string | null): v is PartnerTab {
  return Boolean(v && TABS.some((t) => t.id === v));
}

function PartnerDetailInner() {
  const { tx } = useI18n();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const partnerId = params?.id ?? "";
  const { canRead, canWrite, isSuperadmin } = useAdminPermissions("dropshipping");

  const activeTab: PartnerTab = isPartnerTab(searchParams.get("tab"))
    ? (searchParams.get("tab") as PartnerTab)
    : "summary";

  const [partner, setPartner] = useState<AdminDropshipperPartner | null>(null);
  const [overview, setOverview] = useState<AdminPartner360Overview | null>(null);
  const [subTab, setSubTab] = useState<PartnerSubscriptionTabResponse | null>(null);
  const [plans, setPlans] = useState<AdminDropshipperPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  // Orders tab state
  const [ordDateFrom, setOrdDateFrom] = useState("");
  const [ordDateTo, setOrdDateTo] = useState("");
  const [ordStatus, setOrdStatus] = useState("all");
  const [ordSource, setOrdSource] = useState("all");
  const [ordQ, setOrdQ] = useState("");
  const [ordPage, setOrdPage] = useState(1);
  const [ordersData, setOrdersData] = useState<PartnerOrdersTabResponse | null>(null);

  // Wallet tab state
  const [walletData, setWalletData] = useState<PartnerWalletTabResponse | null>(null);

  // Activity tab state
  const [evType, setEvType] = useState("all");
  const [evDateFrom, setEvDateFrom] = useState("");
  const [evDateTo, setEvDateTo] = useState("");
  const [events, setEvents] = useState<PartnerAccountEvent[]>([]);

  // Notes tab state
  const [notes, setNotes] = useState<PartnerAdminNote[]>([]);
  const [noteBody, setNoteBody] = useState("");

  // Action forms
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  const [grantPlanSlug, setGrantPlanSlug] = useState("");
  const [grantCycle, setGrantCycle] = useState<"monthly" | "yearly">("monthly");
  const [grantDays, setGrantDays] = useState("30");
  const [grantReason, setGrantReason] = useState("");

  function switchTab(next: PartnerTab) {
    router.replace(`/admin/dropshipping/partners/${partnerId}?tab=${next}`, { scroll: false });
  }

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  }

  // Core partner + 360 overview + subscription load
  useEffect(() => {
    if (!canRead || !partnerId) return;
    let active = true;
    async function loadCore() {
      try {
        const [p, ov, sub, planList] = await Promise.all([
          getAdminDropshippingPartner(partnerId),
          getAdminPartner360Overview(partnerId).catch(() => null),
          getPartnerSubscriptionTab(partnerId).catch(() => null),
          listAdminDropshipperPlans().catch(() => [] as AdminDropshipperPlan[]),
        ]);
        if (!active) return;
        setPartner(p);
        if (ov) setOverview(ov);
        if (sub) setSubTab(sub);
        setPlans(planList);
        if (planList.length > 0) {
          setGrantPlanSlug((prev) => prev || planList[0].slug);
        }
        setError("");
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load partner.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadCore();
    return () => {
      active = false;
    };
  }, [canRead, partnerId, reloadTick]);

  // Orders tab loader
  useEffect(() => {
    if (!canRead || !partnerId || activeTab !== "orders") return;
    let active = true;
    async function loadOrders() {
      try {
        const res = await getPartnerOrdersTab(partnerId, {
          date_from: ordDateFrom || undefined,
          date_to: ordDateTo || undefined,
          status: ordStatus === "all" ? undefined : ordStatus,
          source: ordSource === "all" ? undefined : ordSource,
          q: ordQ.trim() || undefined,
          page: ordPage,
          page_size: 20,
        });
        if (active) setOrdersData(res);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load orders.");
      }
    }
    void loadOrders();
    return () => {
      active = false;
    };
  }, [canRead, partnerId, activeTab, ordDateFrom, ordDateTo, ordStatus, ordSource, ordQ, ordPage]);

  // Wallet tab loader
  useEffect(() => {
    if (!canRead || !partnerId || activeTab !== "wallet") return;
    let active = true;
    async function loadWallet() {
      try {
        const res = await getPartnerWalletTab(partnerId);
        if (active) setWalletData(res);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load wallet.");
      }
    }
    void loadWallet();
    return () => {
      active = false;
    };
  }, [canRead, partnerId, activeTab, reloadTick]);

  // Activity tab loader
  useEffect(() => {
    if (!canRead || !partnerId || activeTab !== "activity") return;
    let active = true;
    async function loadEvents() {
      try {
        const res = await listPartnerEvents(partnerId, {
          event_type: evType === "all" ? undefined : evType,
          date_from: evDateFrom || undefined,
          date_to: evDateTo || undefined,
          page: 1,
          page_size: 50,
        });
        if (active) setEvents(res.items);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load activity.");
      }
    }
    void loadEvents();
    return () => {
      active = false;
    };
  }, [canRead, partnerId, activeTab, evType, evDateFrom, evDateTo, reloadTick]);

  // Notes tab loader
  useEffect(() => {
    if (!canRead || !partnerId || activeTab !== "notes") return;
    let active = true;
    async function loadNotes() {
      try {
        const res = await listPartnerNotes(partnerId);
        if (active) setNotes(res.items);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load notes.");
      }
    }
    void loadNotes();
    return () => {
      active = false;
    };
  }, [canRead, partnerId, activeTab, reloadTick]);

  async function runAction(fn: () => Promise<unknown>, successMsg: string) {
    setBusy(true);
    setError("");
    try {
      await fn();
      flash(successMsg);
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGrantPlan(e: React.FormEvent) {
    e.preventDefault();
    if (!grantPlanSlug || grantReason.trim().length < 2) {
      setError("Select a plan and provide a reason.");
      return;
    }
    await runAction(async () => {
      const updated = await grantPartnerPlan(partnerId, {
        plan_slug: grantPlanSlug,
        billing_cycle: grantCycle,
        duration_days: Math.max(1, Number(grantDays) || 30),
        reason: grantReason.trim(),
      });
      setSubTab(updated);
      setGrantReason("");
    }, tx("Plan granted successfully."));
  }

  async function handleAdjustWallet(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(adjustAmount);
    if (!amt || adjustReason.trim().length < 2) {
      setError("Enter a non-zero amount and a reason.");
      return;
    }
    await runAction(async () => {
      await adjustAdminDropshipperWallet(partnerId, {
        amount: amt,
        reason: adjustReason.trim(),
      });
      setAdjustAmount("");
      setAdjustReason("");
      setAdjustOpen(false);
    }, tx("Wallet adjusted."));
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (noteBody.trim().length < 2) return;
    await runAction(async () => {
      await createPartnerNote(partnerId, noteBody.trim());
      setNoteBody("");
    }, tx("Internal note saved."));
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        {tx("You do not have permission to view partner details.")}
      </div>
    );
  }

  if (loading && !partner) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        {tx("Loading partner console...")}
      </div>
    );
  }

  if (!partner) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error || tx("Partner not found.")}
      </div>
    );
  }

  const riskFlags: string[] = [];
  if (partner.rtoRate >= 20) riskFlags.push(`High RTO (${partner.rtoRate.toFixed(1)}%)`);
  if (partner.availableBalance < 0)
    riskFlags.push(`Negative Wallet (${formatTaka(partner.availableBalance)})`);
  if (subTab?.order_hold_active) riskFlags.push("Orders on Hold (Plan Expired)");
  if (partner.autoForwardLocked) riskFlags.push("Auto-Forward Locked OFF");

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={partner.shopName}
        description={`${partner.userFullName} · ${partner.shopPhone} · ${partner.status.toUpperCase()} (${partner.tier})`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/dropshipping/partners" className={adminButtonClass.secondary}>
              {tx("All Partners")}
            </Link>
            {partner.storeSlug && partner.storePublished ? (
              <Link
                href={`/s/${partner.storeSlug}`}
                prefetch={false}
                target="_blank"
                className={adminButtonClass.primary}
              >
                {tx("Open Live Store")}
              </Link>
            ) : null}
          </div>
        }
      />

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}
      {toast ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {toast}
        </div>
      ) : null}

      {/* Deep-Linkable Tab Bar */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => switchTab(t.id)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
              activeTab === t.id
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200",
            )}
          >
            {tx(t.label)}
          </button>
        ))}
      </div>

      {/* TAB 1: SUMMARY */}
      {activeTab === "summary" ? (
        <div className="space-y-5">
          {riskFlags.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
              <strong className="font-bold">{tx("Risk Flags:")}</strong>
              {riskFlags.map((flag) => (
                <span
                  key={flag}
                  className="rounded-full border border-rose-300 bg-white px-2.5 py-0.5 font-semibold text-rose-700"
                >
                  {flag}
                </span>
              ))}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">{tx("Partner Status & Tier")}</p>
              <p className="mt-1 text-lg font-black capitalize text-slate-900">
                {partner.status} · {partner.tier}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>
                  {tx("KYC NID:")}{" "}
                  {partner.hasNidFront && partner.hasNidBack ? tx("Uploaded") : tx("Incomplete")}
                </span>
                <AdminNidCheckBadge
                  status={partner.nidCheckStatus}
                  details={partner.nidCheckDetails}
                />
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">{tx("Current Plan")}</p>
              <p className="mt-1 text-lg font-black text-slate-900">
                {subTab?.plan_name ?? "Starter"}{" "}
                <span className="text-xs font-semibold uppercase text-slate-500">
                  ({subTab?.status ?? "active"})
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {subTab?.days_remaining != null
                  ? `${subTab.days_remaining} ${tx("days remaining")}`
                  : tx("No expiry")}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">{tx("Auto Order Transfer")}</p>
              <p className="mt-1 text-lg font-black text-slate-900">
                {partner.autoForwardLocked
                  ? tx("Locked OFF")
                  : partner.autoForwardOrders
                    ? tx("ON")
                    : tx("OFF")}
              </p>
              {partner.autoForwardLockReason ? (
                <p className="mt-1 text-[11px] text-rose-700">{partner.autoForwardLockReason}</p>
              ) : null}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold text-slate-500">{tx("Available Wallet")}</p>
              <p className="mt-1 text-lg font-black text-emerald-700">
                {formatTaka(partner.availableBalance)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {tx("Pending:")} {formatTaka(partner.pendingBalance)}
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          {canWrite ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <h2 className="text-sm font-bold text-slate-900">{tx("Quick Admin Actions")}</h2>
              <div className="flex flex-wrap gap-2">
                {partner.status === "pending" ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runAction(async () => {
                          const updated = await approveAdminDropshippingPartner(partnerId);
                          setPartner(updated);
                          router.refresh();
                        }, tx("Partner approved."))
                      }
                      className={adminButtonClass.primary}
                    >
                      {tx("Approve Partner")}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const reason = window.prompt(tx("Enter rejection reason:"));
                        if (reason && reason.trim()) {
                          void runAction(async () => {
                            const updated = await rejectAdminDropshippingPartner(
                              partnerId,
                              reason.trim(),
                            );
                            setPartner(updated);
                            router.refresh();
                          }, tx("Partner rejected."));
                        }
                      }}
                      className={adminButtonClass.secondary}
                    >
                      {tx("Reject Partner")}
                    </button>
                  </>
                ) : null}

                {partner.status === "approved" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const reason = window.prompt(tx("Enter suspension reason:"));
                      if (reason && reason.trim()) {
                        void runAction(async () => {
                          const updated = await suspendAdminDropshippingPartner(
                            partnerId,
                            reason.trim(),
                          );
                          setPartner(updated);
                          router.refresh();
                        }, tx("Partner suspended."));
                      }
                    }}
                    className={adminButtonClass.secondary}
                  >
                    {tx("Suspend Partner")}
                  </button>
                ) : null}

                {partner.status === "suspended" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(async () => {
                        const updated = await reactivateAdminDropshippingPartner(partnerId);
                        setPartner(updated);
                        router.refresh();
                      }, tx("Partner reactivated."))
                    }
                    className={adminButtonClass.primary}
                  >
                    {tx("Reactivate Partner")}
                  </button>
                ) : null}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (partner.autoForwardLocked) {
                      void runAction(async () => {
                        const updated = await setAdminPartnerAutoForwardLock(partnerId, {
                          locked: false,
                        });
                        setPartner(updated);
                      }, tx("Auto-forward unlocked."));
                    } else {
                      const reason = window.prompt(tx("Reason for locking auto-forward OFF:"));
                      if (reason && reason.trim()) {
                        void runAction(async () => {
                          const updated = await setAdminPartnerAutoForwardLock(partnerId, {
                            locked: true,
                            reason: reason.trim(),
                          });
                          setPartner(updated);
                        }, tx("Auto-forward locked OFF."));
                      }
                    }
                  }}
                  className={adminButtonClass.secondary}
                >
                  {partner.autoForwardLocked
                    ? tx("Unlock Auto-Forward")
                    : tx("Lock Auto-Forward OFF")}
                </button>

                {isSuperadmin ? (
                  <button
                    type="button"
                    onClick={() => setAdjustOpen((v) => !v)}
                    className={adminButtonClass.secondary}
                  >
                    {tx("Adjust Wallet")}
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => switchTab("subscription")}
                  className={adminButtonClass.secondary}
                >
                  {tx("Grant Plan")}
                </button>
              </div>

              {adjustOpen && isSuperadmin ? (
                <form
                  onSubmit={handleAdjustWallet}
                  className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3"
                >
                  <input
                    type="number"
                    value={adjustAmount}
                    onChange={(e) => setAdjustAmount(e.target.value)}
                    placeholder={tx("Amount (+credit / -debit)")}
                    className={adminFieldClass}
                  />
                  <input
                    type="text"
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                    placeholder={tx("Audit reason (required)")}
                    className={adminFieldClass}
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className={adminButtonClass.primary}
                  >
                    {tx("Apply Adjustment")}
                  </button>
                </form>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* TAB 2: ORDERS */}
      {activeTab === "orders" ? (
        <div className="space-y-5">
          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-6">
            <input
              type="date"
              value={ordDateFrom}
              onChange={(e) => {
                setOrdDateFrom(e.target.value);
                setOrdPage(1);
              }}
              className={adminFieldClass}
            />
            <input
              type="date"
              value={ordDateTo}
              onChange={(e) => {
                setOrdDateTo(e.target.value);
                setOrdPage(1);
              }}
              className={adminFieldClass}
            />
            <select
              value={ordStatus}
              onChange={(e) => {
                setOrdStatus(e.target.value);
                setOrdPage(1);
              }}
              className={adminFieldClass}
            >
              <option value="all">{tx("All Statuses")}</option>
              <option value="new">{tx("New")}</option>
              <option value="confirmed">{tx("Confirmed")}</option>
              <option value="packed">{tx("Packed")}</option>
              <option value="shipped">{tx("Shipped")}</option>
              <option value="delivered">{tx("Delivered")}</option>
              <option value="cancelled">{tx("Cancelled")}</option>
              <option value="returned">{tx("Returned")}</option>
            </select>
            <select
              value={ordSource}
              onChange={(e) => {
                setOrdSource(e.target.value);
                setOrdPage(1);
              }}
              className={adminFieldClass}
            >
              <option value="all">{tx("All Sources")}</option>
              <option value="storefront">{tx("Storefront")}</option>
              <option value="offline">{tx("Offline")}</option>
              <option value="external">{tx("External / Self")}</option>
            </select>
            <input
              type="search"
              value={ordQ}
              onChange={(e) => {
                setOrdQ(e.target.value);
                setOrdPage(1);
              }}
              placeholder={tx("Order #, customer, phone...")}
              className={adminFieldClass}
            />
            <button
              type="button"
              onClick={() => {
                const qs = buildQuery({
                  date_from: ordDateFrom || undefined,
                  date_to: ordDateTo || undefined,
                  status: ordStatus === "all" ? undefined : ordStatus,
                  source: ordSource === "all" ? undefined : ordSource,
                  q: ordQ.trim() || undefined,
                });
                void downloadConsoleXlsx(
                  `/api/v1/admin/dropshipping/console/partners/${partnerId}/orders/export.xlsx${qs}`,
                  `partner-${partner.shopSlug}-orders.xlsx`,
                );
              }}
              className={adminButtonClass.secondary}
            >
              {tx("Export .xlsx")}
            </button>
          </div>

          {ordersData ? (
            <>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-[11px] text-slate-500">{tx("Received")}</p>
                  <p className="text-lg font-black text-slate-900">{ordersData.metrics.received}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-[11px] text-slate-500">{tx("Sent to Implesia")}</p>
                  <p className="text-lg font-black text-slate-900">
                    {ordersData.metrics.sent_to_implesia}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-[11px] text-slate-500">{tx("Delivered")}</p>
                  <p className="text-lg font-black text-emerald-700">
                    {ordersData.metrics.delivered} ({ordersData.metrics.delivery_rate.toFixed(1)}%)
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-[11px] text-slate-500">{tx("Cancelled")}</p>
                  <p className="text-lg font-black text-amber-700">
                    {ordersData.metrics.cancelled} ({ordersData.metrics.cancel_rate.toFixed(1)}%)
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-[11px] text-slate-500">{tx("Returned / RTO")}</p>
                  <p className="text-lg font-black text-rose-700">
                    {ordersData.metrics.returned} ({ordersData.metrics.rto_rate.toFixed(1)}%)
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-[11px] text-slate-500">{tx("By Source")}</p>
                  <p className="text-xs font-semibold text-slate-700">
                    SF {ordersData.metrics.by_source.storefront} · Off{" "}
                    {ordersData.metrics.by_source.offline} · Ext{" "}
                    {ordersData.metrics.by_source.external}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
                {ordersData.items.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    {tx("No orders match these filters.")}
                  </div>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                        <th className="px-4 py-2.5 font-semibold">{tx("Order #")}</th>
                        <th className="px-3 py-2.5 font-semibold">{tx("Source")}</th>
                        <th className="px-3 py-2.5 font-semibold">{tx("Status")}</th>
                        <th className="px-3 py-2.5 font-semibold">{tx("Customer")}</th>
                        <th className="px-3 py-2.5 font-semibold">{tx("Total")}</th>
                        <th className="px-3 py-2.5 font-semibold">{tx("Date (Dhaka)")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ordersData.items.map((o) => (
                        <tr key={o.id}>
                          <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">
                            <Link
                              href={`/admin/orders/${encodeURIComponent(o.number)}`}
                              className="hover:underline"
                            >
                              {o.number}
                            </Link>
                          </td>
                          <td className="px-3 py-2.5 capitalize text-slate-600">
                            {o.source_bucket}
                          </td>
                          <td className="px-3 py-2.5 capitalize text-slate-700">{o.status}</td>
                          <td className="px-3 py-2.5 text-slate-700">
                            {o.customer_name} ({o.phone})
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-900">
                            {formatTaka(o.total)}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {formatDhakaDateTime(o.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      {/* TAB 3: SUBSCRIPTION */}
      {activeTab === "subscription" && subTab ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{tx("Active Plan")}</p>
              <p className="mt-1 text-lg font-black text-slate-900">
                {subTab.plan_name} ({subTab.billing_cycle})
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{tx("Status / Auto-Renew")}</p>
              <p className="mt-1 text-lg font-black capitalize text-slate-900">
                {subTab.status} · {subTab.auto_renew ? tx("Auto ON") : tx("Auto OFF")}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{tx("Period Start → End")}</p>
              <p className="mt-1 text-xs font-semibold text-slate-800">
                {subTab.current_period_start
                  ? formatDhakaDateTime(subTab.current_period_start)
                  : "—"}{" "}
                →{" "}
                {subTab.current_period_end ? formatDhakaDateTime(subTab.current_period_end) : "—"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{tx("Days Remaining")}</p>
              <p className="mt-1 text-lg font-black text-[#0b5e56]">
                {subTab.days_remaining != null ? `${subTab.days_remaining}d` : "—"}
              </p>
            </div>
          </div>

          {canWrite ? (
            <form
              onSubmit={handleGrantPlan}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
            >
              <h2 className="text-sm font-bold text-slate-900">{tx("Grant / Extend Plan")}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <select
                  value={grantPlanSlug}
                  onChange={(e) => setGrantPlanSlug(e.target.value)}
                  className={adminFieldClass}
                >
                  {plans.map((pl) => (
                    <option key={pl.id} value={pl.slug}>
                      {pl.name} ({pl.slug})
                    </option>
                  ))}
                </select>
                <select
                  value={grantCycle}
                  onChange={(e) =>
                    setGrantCycle(e.target.value === "yearly" ? "yearly" : "monthly")
                  }
                  className={adminFieldClass}
                >
                  <option value="monthly">{tx("Monthly")}</option>
                  <option value="yearly">{tx("Yearly")}</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={730}
                  value={grantDays}
                  onChange={(e) => setGrantDays(e.target.value)}
                  placeholder={tx("Days")}
                  className={adminFieldClass}
                />
                <input
                  type="text"
                  value={grantReason}
                  onChange={(e) => setGrantReason(e.target.value)}
                  placeholder={tx("Reason (required)")}
                  className={adminFieldClass}
                />
                <button type="submit" disabled={busy} className={adminButtonClass.primary}>
                  {tx("Grant Plan")}
                </button>
              </div>
            </form>
          ) : null}

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-4 py-3 text-sm font-bold text-slate-900">
              {tx("Purchase & Renewal History")}
            </div>
            {subTab.history.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                {tx("No subscription history recorded yet.")}
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="px-4 py-2.5 font-semibold">{tx("Date (Dhaka)")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Plan")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Amount")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Method / TrxID")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Status")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Approver / Note")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subTab.history.map((h) => (
                    <tr key={h.id}>
                      <td className="px-4 py-2.5 text-slate-600">
                        {formatDhakaDateTime(h.created_at)}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {h.plan_name} ({h.billing_cycle})
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        {formatTaka(h.amount)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {h.payment_method || h.source}
                        {h.transaction_id ? ` · ${h.transaction_id}` : ""}
                      </td>
                      <td className="px-3 py-2.5 capitalize text-slate-700">{h.status}</td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {h.approver_name || "—"}
                        {h.note ? ` · ${h.note}` : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 4: WALLET & PAYOUTS */}
      {activeTab === "wallet" && walletData ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{tx("Available")}</p>
              <p className="mt-1 text-lg font-black text-emerald-700">
                {formatTaka(walletData.available_balance)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{tx("Pending")}</p>
              <p className="mt-1 text-lg font-black text-slate-900">
                {formatTaka(walletData.pending_balance)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{tx("Locked")}</p>
              <p className="mt-1 text-lg font-black text-amber-700">
                {formatTaka(walletData.locked_withdrawal_balance)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{tx("Total Earned")}</p>
              <p className="mt-1 text-lg font-black text-slate-900">
                {formatTaka(walletData.total_earned)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">{tx("Verified Payout Account")}</p>
              <p className="mt-1 text-xs font-bold uppercase text-slate-900">
                {walletData.payout_method} · {walletData.payout_account_number}
              </p>
              <p className="text-[11px] text-slate-500">{walletData.payout_account_name}</p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-4 py-3 text-sm font-bold text-slate-900">
              {tx("Wallet Ledger")} ({walletData.ledger_total})
            </div>
            {walletData.ledger.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                {tx("No wallet transactions yet.")}
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="px-4 py-2.5 font-semibold">{tx("Date (Dhaka)")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Type")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Bucket")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Amount")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Note")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {walletData.ledger.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-2.5 text-slate-600">
                        {formatDhakaDateTime(l.created_at)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700">
                        {l.entry_type}
                      </td>
                      <td className="px-3 py-2.5 capitalize text-slate-600">{l.bucket}</td>
                      <td
                        className={`px-3 py-2.5 font-bold ${l.amount >= 0 ? "text-emerald-700" : "text-rose-700"}`}
                      >
                        {l.amount >= 0 ? "+" : ""}
                        {formatTaka(l.amount)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {l.order_number ? `#${l.order_number} · ` : ""}
                        {l.note || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 5: KYC & PROFILE */}
      {activeTab === "kyc" ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900">{tx("KYC & Profile")}</h2>
            <AdminNidCheckBadge
              status={partner.nidCheckStatus}
              details={partner.nidCheckDetails}
            />
          </div>
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-slate-500">{tx("Applicant Name")}</p>
              <p className="text-sm font-bold text-slate-900">{partner.userFullName}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">{tx("Email / Phone")}</p>
              <p className="text-sm text-slate-800">
                {partner.userEmail || "—"} · {partner.shopPhone}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">{tx("NID Number")}</p>
              <p className="font-mono text-sm font-semibold text-slate-900">
                {partner.nidNumber || "—"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">{tx("Shop Address")}</p>
              <p className="text-sm text-slate-800">{partner.shopAddress || "—"}</p>
            </div>
          </div>

          <AdminNidViewer
            profileId={partner.id}
            hasNidFront={partner.hasNidFront}
            hasNidBack={partner.hasNidBack}
            hasLegacyUnmigratedNid={partner.hasLegacyUnmigratedNid}
          />
        </div>
      ) : null}

      {/* TAB 6: STORE */}
      {activeTab === "store" ? (
        <div className="space-y-5">
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-500">{tx("Storefront Slug")}</p>
              <p className="font-mono text-sm font-bold text-slate-900">
                {partner.storeSlug ? `/s/${partner.storeSlug}` : tx("Not created")}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">{tx("Publish Status")}</p>
              <p className="text-sm font-bold text-slate-900">
                {partner.storePublished ? tx("Live") : tx("Draft")}
                {partner.storePublishedAt
                  ? ` (${formatDhakaDateTime(partner.storePublishedAt)})`
                  : ""}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">{tx("Catalog Products")}</p>
              <p className="text-sm font-bold text-slate-900">
                {overview?.top_products?.length ?? 0} {tx("top active")}
              </p>
            </div>
          </div>

          <StorefrontDiagnosticCard profileId={partner.id} />
          <AdminPartnerDomainsCard profileId={partner.id} />
        </div>
      ) : null}

      {/* TAB 7: ACTIVITY */}
      {activeTab === "activity" ? (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3">
            <select
              value={evType}
              onChange={(e) => setEvType(e.target.value)}
              className={adminFieldClass}
            >
              <option value="all">{tx("All Event Types")}</option>
              <option value="plan_granted">{tx("Plan Granted")}</option>
              <option value="order_hold_started">{tx("Order Hold Started")}</option>
              <option value="order_hold_released">{tx("Order Hold Released")}</option>
              <option value="payout_account_changed">{tx("Payout Account Changed")}</option>
              <option value="admin_note_added">{tx("Admin Note Added")}</option>
            </select>
            <input
              type="date"
              value={evDateFrom}
              onChange={(e) => setEvDateFrom(e.target.value)}
              className={adminFieldClass}
            />
            <input
              type="date"
              value={evDateTo}
              onChange={(e) => setEvDateTo(e.target.value)}
              className={adminFieldClass}
            />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
            {events.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                {tx("No account events for this partner yet.")}
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="px-4 py-2.5 font-semibold">{tx("Timestamp (Dhaka)")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Event")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Actor")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Summary")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {events.map((ev) => (
                    <tr key={ev.id}>
                      <td className="px-4 py-2.5 text-slate-600">
                        {formatDhakaDateTime(ev.created_at)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700">
                        {ev.event_type}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {ev.actor_name || tx("System")}
                      </td>
                      <td className="px-3 py-2.5 text-slate-800">{ev.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 8: NOTES */}
      {activeTab === "notes" ? (
        <div className="space-y-4">
          {canWrite ? (
            <form
              onSubmit={handleAddNote}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
            >
              <label className="block text-sm font-bold text-slate-900">
                {tx("Add Internal Admin Note (Audited)")}
              </label>
              <textarea
                rows={3}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder={tx("Write an internal note visible only to staff...")}
                className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || noteBody.trim().length < 2}
                className={adminButtonClass.primary}
              >
                {tx("Save Note")}
              </button>
            </form>
          ) : null}

          <div className="space-y-2.5">
            {notes.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                {tx("No internal notes added yet.")}
              </div>
            ) : (
              notes.map((n) => (
                <div
                  key={n.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-slate-800">
                      {n.author_name || tx("Staff")}
                    </span>
                    <span>{formatDhakaDateTime(n.created_at)}</span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-800">{n.body}</p>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function AdminPartnerDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading...
        </div>
      }
    >
      <PartnerDetailInner />
    </Suspense>
  );
}
