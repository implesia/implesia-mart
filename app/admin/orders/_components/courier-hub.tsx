"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Truck,
  Wallet,
  X,
} from "lucide-react";

import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import { MartApiError } from "@/lib/mart-api/products";
import {
  createPickupRequest,
  extractOverviewKpis,
  getBalance,
  getOverview,
  getPaymentDetail,
  listPayments,
  listReturnRequests,
  pingSteadfast,
  reconcilePayment,
  syncLocations,
  type ReturnRequestItem,
  type SteadfastBalanceResult,
  type SteadfastOverview,
  type SteadfastPaymentDetail,
  type SteadfastPaymentsPage,
  type SteadfastPingResult,
} from "@/lib/mart-api/steadfast";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { AdminNotice, AdminPageHeader, adminFieldClass } from "../../_components/admin-ui";
import { useAdminPermissions } from "../../_components/use-admin-permissions";
import { useIsSuperadmin } from "../../_components/use-superadmin";
import { useI18n } from "@/lib/i18n/provider";

type HubTab = "returns" | "finance";
type ReturnFilter = "all" | "received" | "in_transit";

export function CourierHub() {
  const { tx } = useI18n();
  const { canWrite } = useAdminPermissions("orders");
  const isSuperadmin = useIsSuperadmin();

  const [tab, setTab] = useState<HubTab>("returns");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Header & Overview state
  const [ping, setPing] = useState<SteadfastPingResult | null>(null);
  const [pinging, setPinging] = useState(true);
  const [overview, setOverview] = useState<SteadfastOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [syncingLocations, setSyncingLocations] = useState(false);

  // Pickup Modal
  const [pickupOpen, setPickupOpen] = useState(false);
  const [pickupAddress, setPickupAddress] = useState("");
  const [pickupPhone, setPickupPhone] = useState("");
  const [pickupNote, setPickupNote] = useState("");
  const [submittingPickup, setSubmittingPickup] = useState(false);

  // Tab 1 — Returns
  const [returns, setReturns] = useState<ReturnRequestItem[]>([]);
  const [loadingReturns, setLoadingReturns] = useState(true);
  const [returnFilter, setReturnFilter] = useState<ReturnFilter>("all");

  // Tab 2 — Superadmin Finance
  const [balance, setBalance] = useState<SteadfastBalanceResult | null>(null);
  const [paymentsPage, setPaymentsPage] = useState<SteadfastPaymentsPage | null>(null);
  const [payPageNum, setPayPageNum] = useState(1);
  const [loadingFinance, setLoadingFinance] = useState(false);

  // Payout Detail Drawer
  const [drawerPaymentId, setDrawerPaymentId] = useState<string | null>(null);
  const [drawerDetail, setDrawerDetail] = useState<SteadfastPaymentDetail | null>(null);
  const [loadingDrawer, setLoadingDrawer] = useState(false);
  const [reconciling, setReconciling] = useState(false);

  const loadHeaderAndOverview = useCallback(async () => {
    setPinging(true);
    setLoadingOverview(true);
    try {
      const [pingRes, ovRes] = await Promise.allSettled([pingSteadfast(), getOverview()]);
      if (pingRes.status === "fulfilled") {
        setPing(pingRes.value);
      } else {
        setPing({
          configured: false,
          ok: false,
          balance: null,
          circuitOpen: false,
          circuitRetryAfterSeconds: 0,
          consecutiveAuthFailures: 0,
          error:
            pingRes.reason instanceof MartApiError
              ? pingRes.reason.message
              : "Could not reach Steadfast.",
        });
      }
      if (ovRes.status === "fulfilled") {
        setOverview(ovRes.value);
      }
    } finally {
      setPinging(false);
      setLoadingOverview(false);
    }
  }, []);

  const loadReturns = useCallback(async () => {
    setLoadingReturns(true);
    try {
      const rows = await listReturnRequests();
      setReturns(rows);
    } catch (reason) {
      setError(
        reason instanceof MartApiError ? reason.message : "Could not load return requests.",
      );
    } finally {
      setLoadingReturns(false);
    }
  }, []);

  const loadFinance = useCallback(
    async (page: number) => {
      if (!isSuperadmin) return;
      setLoadingFinance(true);
      setError(null);
      try {
        const [balRes, payRes] = await Promise.all([
          getBalance(),
          listPayments({ page, pageSize: 15 }),
        ]);
        setBalance(balRes);
        setPaymentsPage(payRes);
      } catch (reason) {
        setError(
          reason instanceof MartApiError
            ? reason.message
            : "Could not load Steadfast finance data.",
        );
      } finally {
        setLoadingFinance(false);
      }
    },
    [isSuperadmin],
  );

  useEffect(() => {
    let cancelled = false;
    void Promise.allSettled([pingSteadfast(), getOverview(), listReturnRequests()]).then(
      ([pingRes, ovRes, retRes]) => {
        if (cancelled) return;
        if (pingRes.status === "fulfilled") {
          setPing(pingRes.value);
        } else {
          setPing({
            configured: false,
            ok: false,
            balance: null,
            circuitOpen: false,
            circuitRetryAfterSeconds: 0,
            consecutiveAuthFailures: 0,
            error:
              pingRes.reason instanceof MartApiError
                ? pingRes.reason.message
                : "Could not reach Steadfast.",
          });
        }
        if (ovRes.status === "fulfilled") setOverview(ovRes.value);
        if (retRes.status === "fulfilled") {
          setReturns(retRes.value);
        } else {
          setError(
            retRes.reason instanceof MartApiError
              ? retRes.reason.message
              : "Could not load return requests.",
          );
        }
        setPinging(false);
        setLoadingOverview(false);
        setLoadingReturns(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const activeTab: HubTab = isSuperadmin ? tab : "returns";

  function handleSelectTab(nextTab: HubTab) {
    if (nextTab === "finance" && !isSuperadmin) return;
    setTab(nextTab);
    if (nextTab === "finance") {
      void loadFinance(payPageNum);
    }
  }

  function handleFinancePageChange(nextPage: number) {
    setPayPageNum(nextPage);
    void loadFinance(nextPage);
  }

  async function handleSyncLocations() {
    if (syncingLocations || !canWrite) return;
    setSyncingLocations(true);
    setError(null);
    setNotice(null);
    try {
      const res = await syncLocations();
      if (res.syncedCount > 0) {
        setNotice(
          `Synced ${res.syncedCount} delivery thanas across ${res.districtsCount} districts from Steadfast.`,
        );
      } else {
        setError(
          "Steadfast returned 0 delivery thanas. Existing saved locations were kept unchanged.",
        );
      }
    } catch (reason) {
      setError(
        reason instanceof MartApiError ? reason.message : "Could not sync delivery thanas.",
      );
    } finally {
      setSyncingLocations(false);
    }
  }

  async function handlePickupSubmit() {
    if (submittingPickup || !canWrite) return;
    setSubmittingPickup(true);
    setError(null);
    try {
      await createPickupRequest({
        address: pickupAddress.trim() || undefined,
        phone: pickupPhone.trim() || undefined,
        note: pickupNote.trim() || undefined,
      });
      setPickupOpen(false);
      setPickupAddress("");
      setPickupPhone("");
      setPickupNote("");
      setNotice("Steadfast rider pickup request submitted.");
    } catch (reason) {
      setError(
        reason instanceof MartApiError ? reason.message : "Could not submit pickup request.",
      );
    } finally {
      setSubmittingPickup(false);
    }
  }

  async function openPayoutDrawer(paymentId: string) {
    if (!isSuperadmin) return;
    setDrawerPaymentId(paymentId);
    setDrawerDetail(null);
    setLoadingDrawer(true);
    setError(null);
    try {
      const detail = await getPaymentDetail(paymentId);
      setDrawerDetail(detail);
    } catch (reason) {
      setError(
        reason instanceof MartApiError ? reason.message : "Could not load payout details.",
      );
      setDrawerPaymentId(null);
    } finally {
      setLoadingDrawer(false);
    }
  }

  async function handleReconcilePayout() {
    if (!drawerPaymentId || !drawerDetail || reconciling || !isSuperadmin) return;
    const pending = drawerDetail.pendingReconcileCount;
    if (
      pending > 0 &&
      !window.confirm(
        `Mark ${pending} matched order(s) from payout #${drawerPaymentId} as COD settled and update paid/due amounts?`,
      )
    ) {
      return;
    }
    setReconciling(true);
    setError(null);
    try {
      const res = await reconcilePayment(drawerPaymentId);
      setNotice(
        res.reconciledCount > 0
          ? `Reconciled ${res.reconciledCount} order(s) from payout #${res.paymentId} (${formatTaka(res.totalAmountApplied)} applied).`
          : `Payout #${res.paymentId} was already fully reconciled (${res.alreadyReconciledCount} order(s)).`,
      );
      const refreshed = await getPaymentDetail(drawerPaymentId);
      setDrawerDetail(refreshed);
      void loadFinance(payPageNum);
    } catch (reason) {
      setError(
        reason instanceof MartApiError ? reason.message : "Could not reconcile payout.",
      );
    } finally {
      setReconciling(false);
    }
  }

  const kpis = extractOverviewKpis(overview?.parcelStates ?? {});
  const totalActiveParcels =
    kpis.inReview.count + kpis.deliveryProcessing.count + kpis.codProcessing.count;
  const totalPendingCod =
    kpis.inReview.codAmount + kpis.deliveryProcessing.codAmount + kpis.codProcessing.codAmount;
  const liveBalance = balance?.currentBalance ?? overview?.balance ?? ping?.balance ?? null;
  const filteredReturns = returns.filter((r) => {
    if (returnFilter === "received") return r.isReturnReceived;
    if (returnFilter === "in_transit") return !r.isReturnReceived;
    return true;
  });
  const receivedCount = returns.filter((r) => r.isReturnReceived).length;

  return (
    <div className="min-w-0 space-y-5 pb-12">
      <AdminPageHeader
        title={tx("Courier Hub — Steadfast")}
        description={tx("Monitor Steadfast parcel states, verify physical warehouse returns, and reconcile COD payouts.")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {/* Live Connection Status Pill */}
            <button
              type="button"
              onClick={() => void loadHeaderAndOverview()}
              disabled={pinging}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition",
                ping?.circuitOpen
                  ? "border-rose-300 bg-rose-50 text-rose-700"
                  : ping?.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-800",
              )}
              title={tx("Click to re-test Steadfast connection")}
            >
              <RefreshCw className={cn("h-3.5 w-3.5", pinging && "animate-spin")} />
              {pinging
                ? tx("Checking Steadfast…")
                : ping?.circuitOpen
                  ? `Circuit Breaker Open (${ping.circuitRetryAfterSeconds}s)`
                  : ping?.ok
                    ? tx("Steadfast Connected")
                    : ping?.configured
                      ? tx("Steadfast Unreachable")
                      : tx("Not Configured")}
            </button>

            {canWrite ? (
              <>
                <button
                  type="button"
                  onClick={() => setPickupOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0b3d39] px-3.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#09322f]"
                >
                  <Truck className="h-3.5 w-3.5" />
                  {tx("Request Pickup")}
                </button>
                <button
                  type="button"
                  disabled={syncingLocations}
                  onClick={() => void handleSyncLocations()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
                >
                  <MapPin className="h-3.5 w-3.5 text-indigo-600" />
                  {syncingLocations ? tx("Syncing…") : tx("Sync Delivery Thanas")}
                </button>
              </>
            ) : null}
          </div>
        }
      />

      {/* 401 Circuit Breaker Critical Warning Banner */}
      {ping?.circuitOpen ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="font-bold">{tx("Steadfast 401 Circuit Breaker Tripped")}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-rose-700">
              {tx("Steadfast rejected API credentials")} {ping.consecutiveAuthFailures} {tx("times consecutively. Outbound API calls are paused for")} {ping.circuitRetryAfterSeconds}{tx("s to prevent a 60-minute IP lockout. Verify")} <code>STEADFAST_API_KEY</code> {tx("and")}{" "}
              <code>STEADFAST_SECRET_KEY</code> {tx("on the backend.")}
            </p>
          </div>
        </div>
      ) : null}

      {notice ? <AdminNotice tone="success">{notice}</AdminNotice> : null}
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </p>
      ) : null}

      {/* Live Pipeline & Balance Summary Banner */}
      <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-gradient-to-r from-[#0b3d39] via-teal-900 to-slate-900 p-4 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-200">
              {tx("Active Steadfast Pipeline")}
            </p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-2xl font-bold tabular-nums">
                {loadingOverview ? "…" : totalActiveParcels.toLocaleString("en-US")}
              </span>
              <span className="text-xs font-medium text-teal-100/80">
                {totalActiveParcels === 1 ? tx("parcel in transit/review") : tx("parcels in transit/review")}
              </span>
            </div>
          </div>

          <div className="hidden h-8 w-px bg-white/15 sm:block" />

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-200">
              {tx("Pending COD in Courier")}
            </p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums text-emerald-300">
              {loadingOverview ? "…" : formatTaka(totalPendingCod)}
            </p>
          </div>

          <div className="hidden h-8 w-px bg-white/15 sm:block" />

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-200">
              {tx("Current Balance (Payable)")}
            </p>
            <p className="mt-0.5 text-2xl font-bold tabular-nums">
              {loadingOverview
                ? "…"
                : liveBalance != null
                  ? formatTaka(Math.round(liveBalance))
                  : "—"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          {overview ? (
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-teal-100 ring-1 ring-white/15">
              {overview.cached ? tx("60s Cache") : tx("Live")}
            </span>
          ) : null}
          <button
            type="button"
            disabled={loadingOverview || pinging}
            onClick={() => void loadHeaderAndOverview()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/15 px-3 text-xs font-semibold text-white transition hover:bg-white/25 disabled:opacity-50"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", (loadingOverview || pinging) && "animate-spin")} />
            {tx("Refresh")}
          </button>
        </div>
      </section>

      {/* Top 4 Parcel State KPI Cards */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard
          label={tx("In Review")}
          count={kpis.inReview.count}
          codAmount={kpis.inReview.codAmount}
          loading={loadingOverview}
          accent="indigo"
          icon={<Clock className="h-4 w-4" />}
        />
        <KpiCard
          label={tx("Delivery Processing")}
          count={kpis.deliveryProcessing.count}
          codAmount={kpis.deliveryProcessing.codAmount}
          loading={loadingOverview}
          accent="teal"
          icon={<Truck className="h-4 w-4" />}
        />
        <KpiCard
          label={tx("COD Processing")}
          count={kpis.codProcessing.count}
          codAmount={kpis.codProcessing.codAmount}
          loading={loadingOverview}
          accent="amber"
          icon={<Wallet className="h-4 w-4" />}
        />
        <KpiCard
          label={tx("Return Requests")}
          count={kpis.returnRequests.count || returns.length}
          codAmount={kpis.returnRequests.codAmount}
          loading={loadingOverview}
          accent="rose"
          icon={<RotateCcw className="h-4 w-4" />}
        />
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <nav className="-mb-px flex gap-6" aria-label={tx("Courier Hub sections")}>
          <button
            type="button"
            onClick={() => handleSelectTab("returns")}
            className={cn(
              "inline-flex items-center gap-2 border-b-2 pb-3 text-sm font-semibold transition",
              activeTab === "returns"
                ? "border-[#0b3d39] text-[#0b3d39]"
                : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700",
            )}
          >
            <PackageCheck className="h-4 w-4" />
            {tx("Return Requests & Warehouse Check")}
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
              {returns.length}
            </span>
          </button>

          {isSuperadmin ? (
            <button
              type="button"
              onClick={() => handleSelectTab("finance")}
              className={cn(
                "inline-flex items-center gap-2 border-b-2 pb-3 text-sm font-semibold transition",
                activeTab === "finance"
                  ? "border-[#0b3d39] text-[#0b3d39]"
                  : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700",
              )}
            >
              <Wallet className="h-4 w-4" />
              {tx("Courier Finance & COD Reconciliation")}
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800 ring-1 ring-inset ring-amber-200">
                {tx("Superadmin")}
              </span>
            </button>
          ) : null}
        </nav>
      </div>

      {/* TAB 1: Return Requests & Warehouse Check */}
      {activeTab === "returns" ? (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "all", label: "All", count: returns.length },
                  { id: "received", label: "Return Received", count: receivedCount },
                  {
                    id: "in_transit",
                    label: "In Transit Back",
                    count: Math.max(returns.length - receivedCount, 0),
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setReturnFilter(f.id)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                    returnFilter === f.id
                      ? "bg-slate-900 text-white"
                      : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50",
                  )}
                >
                  {tx(f.label)} ({f.count})
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={loadingReturns}
              onClick={() => void loadReturns()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loadingReturns && "animate-spin")} />
              {tx("Refresh")}
            </button>
          </div>

          {loadingReturns ? (
            <div className="flex h-48 items-center justify-center" aria-busy="true">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-[#0b3d39]" />
            </div>
          ) : filteredReturns.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm text-slate-500">
              {tx("No Steadfast return requests match this filter.")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">{tx("Request / CID")}</th>
                    <th className="px-4 py-3 font-semibold">{tx("Invoice / Tracking")}</th>
                    <th className="px-4 py-3 font-semibold">{tx("Warehouse Receipt")}</th>
                    <th className="px-4 py-3 font-semibold">{tx("Reason")}</th>
                    <th className="px-4 py-3 text-right font-semibold">{tx("Updated")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReturns.map((item) => (
                    <tr
                      key={item.id}
                      className={cn(
                        "transition-colors hover:bg-slate-50/70",
                        item.isReturnReceived && "bg-emerald-50/30",
                      )}
                    >
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                        #{item.id}
                        {item.consignmentId ? (
                          <span className="mt-0.5 block text-[11px] font-normal text-slate-500">
                            {tx("CID:")} {item.consignmentId}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="font-semibold text-slate-800">
                          {item.invoice || "—"}
                        </span>
                        {item.trackingCode ? (
                          <span className="mt-0.5 block font-mono text-[11px] text-slate-500">
                            {item.trackingCode}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        {item.isReturnReceived ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {tx("Return Received · Ready to Restock")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                            <Clock className="h-3.5 w-3.5" />
                            {tx("In Transit to Warehouse (")}{item.status.replace(/_/g, " ")})
                          </span>
                        )}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-600">
                        {item.reason || "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-slate-500">
                        {item.createdAt ? formatDhakaDateTime(item.createdAt) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {/* TAB 2: Superadmin-Only Courier Finance & COD Reconciliation */}
      {activeTab === "finance" && isSuperadmin ? (
        <div className="space-y-4">
          {/* Live Balance Card */}
          <div className="flex flex-col gap-4 rounded-xl border border-teal-200 bg-gradient-to-r from-[#0b3d39] to-teal-900 p-5 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-200">
                {tx("Steadfast Current Balance (Unpaid COD Owed to Implesia Mart)")}
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums">
                {loadingFinance
                  ? tx("Loading…")
                  : balance?.currentBalance != null
                    ? formatTaka(Math.round(balance.currentBalance))
                    : "—"}
              </p>
            </div>
            <button
              type="button"
              disabled={loadingFinance}
              onClick={() => void loadFinance(payPageNum)}
              className="inline-flex h-9 items-center gap-1.5 self-start rounded-lg bg-white/15 px-3.5 text-xs font-semibold text-white backdrop-blur transition hover:bg-white/25 sm:self-center"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loadingFinance && "animate-spin")} />
              {tx("Refresh Balance & Payouts")}
            </button>
          </div>

          {/* Payouts History Table */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 px-4 py-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">{tx("Steadfast Payouts History")}</h2>
                <p className="text-xs text-slate-500">
                  {tx("Click any payout to inspect matched Implesia orders and reconcile COD settlement.")}
                </p>
              </div>
              {paymentsPage ? (
                <span className="text-xs font-medium text-slate-500">
                  {paymentsPage.total} {tx("payout(s)")}
                </span>
              ) : null}
            </div>

            {loadingFinance && !paymentsPage ? (
              <div className="flex h-48 items-center justify-center" aria-busy="true">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-[#0b3d39]" />
              </div>
            ) : !paymentsPage || paymentsPage.items.length === 0 ? (
              <div className="px-6 py-16 text-center text-sm text-slate-500">
                {tx("No Steadfast payouts found yet.")}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-semibold">{tx("Payout ID")}</th>
                        <th className="px-4 py-3 font-semibold">{tx("Method")}</th>
                        <th className="px-4 py-3 font-semibold">{tx("Status")}</th>
                        <th className="px-4 py-3 text-right font-semibold">{tx("Amount")}</th>
                        <th className="px-4 py-3 text-right font-semibold">{tx("Date")}</th>
                        <th className="px-4 py-3 text-right font-semibold">{tx("Action")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paymentsPage.items.map((p) => (
                        <tr
                          key={p.id}
                          className="cursor-pointer transition-colors hover:bg-slate-50"
                          onClick={() => void openPayoutDrawer(p.id)}
                        >
                          <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">
                            #{p.id}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{p.method}</td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold capitalize text-emerald-700 ring-1 ring-inset ring-emerald-200">
                              {p.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                            {p.amount != null ? formatTaka(Math.round(p.amount)) : "—"}
                          </td>
                          <td className="px-4 py-3 text-right text-xs text-slate-500">
                            {p.createdAt ? formatDhakaDateTime(p.createdAt) : "—"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void openPayoutDrawer(p.id);
                              }}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {tx("Inspect & Reconcile")}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {paymentsPage.pages > 1 ? (
                  <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs">
                    <span className="text-slate-500">
                      {tx("Page")} {paymentsPage.page} {tx("of")} {paymentsPage.pages}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={payPageNum <= 1}
                        onClick={() => handleFinancePageChange(Math.max(1, payPageNum - 1))}
                        className="rounded-lg border border-slate-200 px-3 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                      >
                        {tx("Previous")}
                      </button>
                      <button
                        type="button"
                        disabled={payPageNum >= paymentsPage.pages}
                        onClick={() => handleFinancePageChange(payPageNum + 1)}
                        className="rounded-lg border border-slate-200 px-3 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                      >
                        {tx("Next")}
                      </button>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </section>
        </div>
      ) : null}

      {/* Payout Detail & COD Reconciliation Drawer (Superadmin Only) */}
      {drawerPaymentId && isSuperadmin ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50"
          role="dialog"
          aria-modal="true"
          aria-label={`Payout #${drawerPaymentId} Details`}
        >
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {tx("Payout #")}{drawerPaymentId} {tx("— COD Reconciliation")}
                </h3>
                {drawerDetail ? (
                  <p className="mt-0.5 text-xs text-slate-500">
                    {tx("Pending reconcile:")}{" "}
                    <strong className="text-amber-700">
                      {drawerDetail.pendingReconcileCount}
                    </strong>{" "}
                    {tx("· Already reconciled:")}{" "}
                    <strong className="text-emerald-700">
                      {drawerDetail.alreadyReconciledCount}
                    </strong>{" "}
                    {tx("· Unmatched parcels:")}{" "}
                    <strong className="text-slate-700">
                      {drawerDetail.unmatchedParcels.length}
                    </strong>
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrawerPaymentId(null);
                  setDrawerDetail(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={tx("Close payout drawer")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {loadingDrawer ? (
                <div className="flex h-48 items-center justify-center" aria-busy="true">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-[#0b3d39]" />
                </div>
              ) : drawerDetail ? (
                <>
                  {/* Matched Orders */}
                  <div>
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      {tx("Matched Implesia Orders (")}{drawerDetail.matchedOrders.length})
                    </h4>
                    {drawerDetail.matchedOrders.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                        {tx("No Implesia orders matched the parcels in this payout.")}
                      </p>
                    ) : (
                      <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase text-slate-500">
                            <tr>
                              <th className="px-3 py-2 font-semibold">{tx("Order")}</th>
                              <th className="px-3 py-2 text-right font-semibold">{tx("Order Total")}</th>
                              <th className="px-3 py-2 text-right font-semibold">{tx("Due Now")}</th>
                              <th className="px-3 py-2 text-right font-semibold">{tx("Settled")}</th>
                              <th className="px-3 py-2 text-right font-semibold">{tx("Status")}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {drawerDetail.matchedOrders.map((ord) => (
                              <tr key={ord.orderId}>
                                <td className="px-3 py-2">
                                  <Link
                                    href={`/admin/orders/${ord.orderId}`}
                                    className="font-semibold text-indigo-700 hover:underline"
                                  >
                                    {ord.orderNumber}
                                  </Link>
                                  {ord.consignmentId ? (
                                    <span className="block font-mono text-[10px] text-slate-400">
                                      CID {ord.consignmentId}
                                    </span>
                                  ) : null}
                                </td>
                                <td className="px-3 py-2 text-right tabular-nums">
                                  {formatTaka(ord.orderTotal)}
                                </td>
                                <td className="px-3 py-2 text-right tabular-nums">
                                  {formatTaka(ord.dueBefore)}
                                </td>
                                <td className="px-3 py-2 text-right font-semibold tabular-nums text-emerald-700">
                                  {formatTaka(ord.settledAmount)}
                                </td>
                                <td className="px-3 py-2 text-right">
                                  {ord.alreadyReconciled ? (
                                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                                      {tx("Reconciled")}
                                    </span>
                                  ) : (
                                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
                                      {tx("Pending")}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Unmatched Parcels */}
                  {drawerDetail.unmatchedParcels.length > 0 ? (
                    <div>
                      <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        {tx("Unmatched Parcels (")}{drawerDetail.unmatchedParcels.length})
                      </h4>
                      <ul className="divide-y divide-amber-100 rounded-xl border border-amber-200 bg-amber-50/40 text-xs">
                        {drawerDetail.unmatchedParcels.map((p, idx) => (
                          <li
                            key={`${String(p.consignment_id ?? p.invoice ?? idx)}`}
                            className="flex items-center justify-between px-3 py-2"
                          >
                            <span className="font-mono text-slate-800">
                              {tx("Invoice:")} {String(p.invoice ?? "—")} {tx("· CID:")}{" "}
                              {String(p.consignment_id ?? "—")}
                            </span>
                            <span className="font-semibold tabular-nums text-slate-700">
                              {p.cod_amount != null
                                ? formatTaka(Math.round(Number(p.cod_amount) || 0))
                                : "—"}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>

            {/* Footer Action */}
            <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4">
              <button
                type="button"
                onClick={() => {
                  setDrawerPaymentId(null);
                  setDrawerDetail(null);
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {tx("Close")}
              </button>
              <button
                type="button"
                disabled={
                  reconciling ||
                  loadingDrawer ||
                  !drawerDetail ||
                  drawerDetail.pendingReconcileCount === 0
                }
                onClick={() => void handleReconcilePayout()}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#0b3d39] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#09322f] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {reconciling
                  ? tx("Reconciling…")
                  : drawerDetail && drawerDetail.pendingReconcileCount === 0
                    ? tx("All Matched Orders Reconciled")
                    : `Reconcile & Mark COD Paid (${drawerDetail?.pendingReconcileCount ?? 0})`}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Request Pickup Modal */}
      {pickupOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={tx("Request Steadfast Pickup")}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">{tx("Request Steadfast Pickup")}</h3>
              <button
                type="button"
                onClick={() => setPickupOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {tx("Leave address or phone blank to use your default backend pickup settings.")}
            </p>
            <div className="mt-3 space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                {tx("Pickup Address (optional)")}
                <input
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder={tx("Default warehouse pickup address")}
                  className={cn(adminFieldClass, "mt-1 h-9 text-xs")}
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                {tx("Phone (optional)")}
                <input
                  value={pickupPhone}
                  onChange={(e) => setPickupPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className={cn(adminFieldClass, "mt-1 h-9 text-xs")}
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                {tx("Note (optional)")}
                <textarea
                  rows={2}
                  value={pickupNote}
                  onChange={(e) => setPickupNote(e.target.value)}
                  placeholder={tx("e.g. Parcels packed and ready for rider pickup")}
                  className={cn(adminFieldClass, "mt-1 h-auto py-2 text-xs")}
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPickupOpen(false)}
                className="h-9 rounded-lg border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {tx("Cancel")}
              </button>
              <button
                type="button"
                disabled={submittingPickup}
                onClick={() => void handlePickupSubmit()}
                className="h-9 rounded-lg bg-[#0b3d39] px-4 text-xs font-semibold text-white hover:bg-[#09322f] disabled:opacity-50"
              >
                {submittingPickup ? tx("Submitting…") : tx("Request Pickup")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function KpiCard({
  label,
  count,
  codAmount,
  loading,
  accent,
  icon,
}: {
  label: string;
  count: number;
  codAmount: number;
  loading: boolean;
  accent: "indigo" | "teal" | "amber" | "rose";
  icon: React.ReactNode;
}) {
  const { tx } = useI18n();
  const iconColors = {
    indigo: "bg-indigo-50 text-indigo-700 ring-indigo-100",
    teal: "bg-teal-50 text-[#0b3d39] ring-teal-200/70",
    amber: "bg-amber-50 text-amber-700 ring-amber-200/70",
    rose: "bg-rose-50 text-rose-700 ring-rose-200/70",
  };
  const activeBorder = {
    indigo: "border-indigo-200 bg-indigo-50/20",
    teal: "border-teal-200 bg-teal-50/20",
    amber: "border-amber-200 bg-amber-50/20",
    rose: "border-rose-200 bg-rose-50/20",
  };
  const isActive = !loading && count > 0;
  return (
    <div
      className={cn(
        "rounded-xl border bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] transition",
        isActive ? activeBorder[accent] : "border-slate-200",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset",
            iconColors[accent],
          )}
        >
          {icon}
        </span>
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <p className="text-2xl font-bold tabular-nums text-slate-900">
          {loading ? "…" : count.toLocaleString("en-US")}
        </p>
        {!loading && codAmount > 0 ? (
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold tabular-nums text-emerald-800 ring-1 ring-inset ring-emerald-200">
            {formatTaka(codAmount)}
          </span>
        ) : null}
      </div>
      <p className="mt-1 text-[11px] font-medium tabular-nums text-slate-500">
        {loading
          ? tx("Loading…")
          : codAmount > 0
            ? `${tx("Pending COD:")} ${formatTaka(codAmount)}`
            : count === 1
              ? tx("1 parcel")
              : `${count} ${tx("parcels")}`}
      </p>
    </div>
  );
}
