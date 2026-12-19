"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import {
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import {
  buildPlansUrl,
  parsePlansTabParam,
  plansHeadingForTab,
  type PlansTab,
} from "@/lib/admin/dropshipping-query";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  approveAdminPlanPayment,
  getAdminDropshippingSettings,
  listAdminDropshipperPlans,
  listAdminPlanPayments,
  rejectAdminPlanPayment,
  updateAdminDropshipperPlan,
  updateAdminDropshippingSettings,
  type AdminDropshipperPlan,
  type AdminPlanPaymentRequest,
  type DropshippingSettings,
} from "@/lib/mart-api/admin-dropshipping";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

const FEATURE_FLAGS: Array<{
  key: keyof Pick<
    AdminDropshipperPlan,
    | "allow_landing_funnel"
    | "allow_incomplete_recovery"
    | "allow_capi_and_gtm"
    | "allow_ad_profit_analytics"
    | "allow_custom_domain"
    | "allow_own_courier_api"
    | "allow_priority_support"
    | "hide_powered_by"
  >;
  label: string;
}> = [
  { key: "allow_landing_funnel", label: "1-Page Landing Funnels" },
  { key: "allow_incomplete_recovery", label: "Incomplete Checkout Recovery" },
  { key: "allow_capi_and_gtm", label: "Meta CAPI & GTM" },
  { key: "allow_ad_profit_analytics", label: "Ad-Spend & True Net Profit Analytics" },
  { key: "allow_custom_domain", label: "Custom Domain" },
  { key: "allow_own_courier_api", label: "Own Courier API" },
  { key: "allow_priority_support", label: "Priority Support" },
  { key: "hide_powered_by", label: 'Hide "Powered by Implesia"' },
];

function AdminDropshippingPlansInner() {
  const { tx } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { canRead, canWrite } = useAdminPermissions("dropshipping");

  const tab = parsePlansTabParam(searchParams.get("tab"));
  const heading = plansHeadingForTab(tab);

  function switchTab(nextTab: PlansTab) {
    router.replace(buildPlansUrl(nextTab), { scroll: false });
  }

  const [plans, setPlans] = useState<AdminDropshipperPlan[]>([]);
  const [payments, setPayments] = useState<AdminPlanPaymentRequest[]>([]);
  const [dsSettings, setDsSettings] = useState<DropshippingSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<"pending" | "approved" | "rejected" | "all">(
    "pending",
  );
  const [loading, setLoading] = useState(true);
  const [savingPlanId, setSavingPlanId] = useState<string | null>(null);
  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);
  const [rejectModal, setRejectModal] = useState<{
    payment: AdminPlanPaymentRequest;
    reason: string;
  } | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [pList, payList, settingsObj] = await Promise.all([
          listAdminDropshipperPlans(),
          listAdminPlanPayments(paymentStatus === "all" ? undefined : paymentStatus),
          getAdminDropshippingSettings().catch(() => null),
        ]);
        if (!active) return;
        setPlans([...pList].sort((a, b) => a.sort_order - b.sort_order));
        setPayments(payList);
        if (settingsObj) setDsSettings(settingsObj);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load plans data.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canRead, paymentStatus, reloadTick]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }

  function updatePlanLocal(id: string, patch: Partial<AdminDropshipperPlan>) {
    setPlans((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }

  async function handleSaveLaunchSettings() {
    if (!dsSettings) return;
    setSavingSettings(true);
    setError("");
    try {
      const updated = await updateAdminDropshippingSettings({
        launchFreeMode: dsSettings.launchFreeMode,
        launchNoticeDays: dsSettings.launchNoticeDays,
        subscriptionGraceDays: dsSettings.subscriptionGraceDays,
      });
      setDsSettings(updated);
      showToast(tx("Saved launch mode & grace period settings!"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update launch settings.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSavePlan(plan: AdminDropshipperPlan) {
    setSavingPlanId(plan.id);
    setError("");
    try {
      await updateAdminDropshipperPlan(plan.id, {
        name: plan.name,
        name_bn: plan.name_bn ?? "",
        description: plan.description,
        description_bn: plan.description_bn ?? "",
        monthly_price: plan.monthly_price_tbd ? null : (plan.monthly_price ?? 0),
        yearly_price: plan.yearly_price_tbd ? null : (plan.yearly_price ?? 0),
        monthly_price_tbd: Boolean(plan.monthly_price_tbd),
        yearly_price_tbd: Boolean(plan.yearly_price_tbd),
        max_external_products: plan.max_external_products,
        max_monthly_offline_orders: plan.max_monthly_offline_orders,
        max_templates: plan.max_templates ?? null,
        allow_landing_funnel: plan.allow_landing_funnel,
        allow_incomplete_recovery: plan.allow_incomplete_recovery,
        allow_capi_and_gtm: plan.allow_capi_and_gtm,
        allow_ad_profit_analytics: Boolean(plan.allow_ad_profit_analytics),
        allow_custom_domain: plan.allow_custom_domain,
        allow_own_courier_api: plan.allow_own_courier_api,
        allow_priority_support: Boolean(plan.allow_priority_support),
        hide_powered_by: plan.hide_powered_by,
        is_public: plan.is_public ?? true,
        highlight_badge: plan.highlight_badge || null,
        is_active: plan.is_active,
      });
      showToast(`Saved ${plan.name} plan live!`);
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update plan.");
    } finally {
      setSavingPlanId(null);
    }
  }

  async function handleApprovePayment(payment: AdminPlanPaymentRequest) {
    setBusyPaymentId(payment.id);
    setError("");
    try {
      await approveAdminPlanPayment(payment.id, "Approved via Admin Plans Desk");
      showToast(`Approved ${payment.plan_name} upgrade (${payment.transaction_id}).`);
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed.");
    } finally {
      setBusyPaymentId(null);
    }
  }

  async function handleRejectSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectModal) return;
    setBusyPaymentId(rejectModal.payment.id);
    setError("");
    try {
      await rejectAdminPlanPayment(rejectModal.payment.id, rejectModal.reason.trim());
      setRejectModal(null);
      showToast("Rejected manual payment submission.");
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rejection failed.");
    } finally {
      setBusyPaymentId(null);
    }
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-600">
        {tx("You do not have permission to manage Dropshipping Plans.")}
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-4 pb-10">
      <AdminPageHeader
        title={tx(heading.title)}
        description={tx(heading.description)}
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

      {/* Main Tabs */}
      <div className="grid w-full grid-cols-2 rounded-xl border border-neutral-200 bg-white p-1 shadow-xs sm:inline-flex sm:w-auto">
        <button
          type="button"
          onClick={() => switchTab("plans")}
          className={cn(
            "rounded-lg px-3 py-1.5 text-center text-xs font-bold transition sm:px-4",
            tab === "plans"
              ? "bg-neutral-900 text-white"
              : "text-neutral-600 hover:text-neutral-900",
          )}
        >
          {tx("Plans Editor (")}{plans.length})
        </button>
        <button
          type="button"
          onClick={() => switchTab("payments")}
          className={cn(
            "rounded-lg px-3 py-1.5 text-center text-xs font-bold transition sm:px-4",
            tab === "payments"
              ? "bg-neutral-900 text-white"
              : "text-neutral-600 hover:text-neutral-900",
          )}
        >
          {tx("Plan Payments Queue (")}{payments.length})
        </button>
      </div>

      {loading ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500">
          {tx("Loading...")}
        </div>
      ) : tab === "plans" ? (
        <div className="space-y-5">
          {/* Launch Mode ("Free for all") & Grace Period Controls */}
          {dsSettings ? (
            <section className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-extrabold text-neutral-900">
                    {tx("Launch Mode (Free For All) & Grace Period")}
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-600">
                    {tx("When ON, every approved partner gets all Pro features free and paid plans are hidden from public pricing. Turning OFF starts the notice countdown before soft-downgrade.")}
                  </p>
                  {dsSettings.launchFreeEndsAt ? (
                    <p className="mt-1 text-xs font-semibold text-amber-800">
                      {tx("Notice countdown active until:")}{" "}
                      {formatDhakaDateTime(dsSettings.launchFreeEndsAt)}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-end gap-3 text-xs">
                  <label className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 font-semibold text-neutral-800">
                    <input
                      type="checkbox"
                      disabled={!canWrite}
                      checked={dsSettings.launchFreeMode}
                      onChange={(e) =>
                        setDsSettings({ ...dsSettings, launchFreeMode: e.target.checked })
                      }
                      className="h-4 w-4 accent-indigo-600"
                    />
                    {tx("Launch Free Mode ON")}
                  </label>
                  <div>
                    <label className="mb-1 block font-semibold text-neutral-700">
                      {tx("Notice Days")}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      disabled={!canWrite}
                      value={dsSettings.launchNoticeDays}
                      onChange={(e) =>
                        setDsSettings({
                          ...dsSettings,
                          launchNoticeDays: Math.max(1, Number(e.target.value) || 14),
                        })
                      }
                      className={cn(adminFieldClass, "w-24")}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-neutral-700">
                      {tx("Grace Days")}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      disabled={!canWrite}
                      value={dsSettings.subscriptionGraceDays}
                      onChange={(e) =>
                        setDsSettings({
                          ...dsSettings,
                          subscriptionGraceDays: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className={cn(adminFieldClass, "w-24")}
                    />
                  </div>
                  {canWrite ? (
                    <button
                      type="button"
                      disabled={savingSettings}
                      onClick={() => void handleSaveLaunchSettings()}
                      className={adminButtonClass.primary}
                    >
                      {savingSettings ? tx("Saving...") : tx("Save Launch Settings")}
                    </button>
                  ) : null}
                </div>
              </div>
            </section>
          ) : null}

          <div className="grid gap-5 lg:grid-cols-3">
            {plans.map((plan) => (
              <section
                key={plan.id}
                className="flex flex-col space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                  <div>
                    <span className="font-mono text-[11px] font-bold uppercase text-indigo-600">
                      {plan.slug}
                    </span>
                    <h2 className="text-base font-extrabold text-neutral-900">{plan.name}</h2>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1 text-xs font-semibold text-neutral-600">
                      <input
                        type="checkbox"
                        disabled={!canWrite}
                        checked={plan.is_public ?? true}
                        onChange={(e) => updatePlanLocal(plan.id, { is_public: e.target.checked })}
                      />
                      {tx("Public")}
                    </label>
                    <label className="flex items-center gap-1 text-xs font-semibold text-neutral-600">
                      <input
                        type="checkbox"
                        disabled={!canWrite}
                        checked={plan.is_active}
                        onChange={(e) => updatePlanLocal(plan.id, { is_active: e.target.checked })}
                      />
                      {tx("Active")}
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="mb-1 block font-semibold text-neutral-700">
                      {tx("Bangla Name")}
                    </label>
                    <input
                      type="text"
                      disabled={!canWrite}
                      value={plan.name_bn ?? ""}
                      onChange={(e) => updatePlanLocal(plan.id, { name_bn: e.target.value })}
                      className={adminFieldClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-neutral-700">
                      {tx("Highlight Badge")}
                    </label>
                    <input
                      type="text"
                      disabled={!canWrite}
                      placeholder={tx("e.g. Popular")}
                      value={plan.highlight_badge ?? ""}
                      onChange={(e) =>
                        updatePlanLocal(plan.id, { highlight_badge: e.target.value || null })
                      }
                      className={adminFieldClass}
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="font-semibold text-neutral-700">
                        {tx("Monthly Price (৳)")}
                      </label>
                      <label className="flex items-center gap-1 text-[10px] font-semibold text-amber-700">
                        <input
                          type="checkbox"
                          disabled={!canWrite}
                          checked={Boolean(plan.monthly_price_tbd)}
                          onChange={(e) =>
                            updatePlanLocal(plan.id, {
                              monthly_price_tbd: e.target.checked,
                              monthly_price: e.target.checked ? null : (plan.monthly_price ?? 0),
                            })
                          }
                        />
                        {tx("TBD")}
                      </label>
                    </div>
                    <input
                      type="number"
                      min={0}
                      disabled={!canWrite || Boolean(plan.monthly_price_tbd)}
                      placeholder={plan.monthly_price_tbd ? tx("Coming soon") : "0"}
                      value={plan.monthly_price_tbd ? "" : (plan.monthly_price ?? 0)}
                      onChange={(e) =>
                        updatePlanLocal(plan.id, {
                          monthly_price: Math.max(0, Number(e.target.value) || 0),
                          monthly_price_tbd: false,
                        })
                      }
                      className={adminFieldClass}
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="font-semibold text-neutral-700">
                        {tx("Yearly Price (৳)")}
                      </label>
                      <label className="flex items-center gap-1 text-[10px] font-semibold text-amber-700">
                        <input
                          type="checkbox"
                          disabled={!canWrite}
                          checked={Boolean(plan.yearly_price_tbd)}
                          onChange={(e) =>
                            updatePlanLocal(plan.id, {
                              yearly_price_tbd: e.target.checked,
                              yearly_price: e.target.checked ? null : (plan.yearly_price ?? 0),
                            })
                          }
                        />
                        {tx("TBD")}
                      </label>
                    </div>
                    <input
                      type="number"
                      min={0}
                      disabled={!canWrite || Boolean(plan.yearly_price_tbd)}
                      placeholder={plan.yearly_price_tbd ? tx("Coming soon") : "0"}
                      value={plan.yearly_price_tbd ? "" : (plan.yearly_price ?? 0)}
                      onChange={(e) =>
                        updatePlanLocal(plan.id, {
                          yearly_price: Math.max(0, Number(e.target.value) || 0),
                          yearly_price_tbd: false,
                        })
                      }
                      className={adminFieldClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-neutral-700">
                      {tx("Max Templates")}
                    </label>
                    <input
                      type="number"
                      min={1}
                      disabled={!canWrite}
                      placeholder={tx("Unlimited")}
                      value={plan.max_templates ?? ""}
                      onChange={(e) =>
                        updatePlanLocal(plan.id, {
                          max_templates:
                            e.target.value.trim() === ""
                              ? null
                              : Math.max(1, Number(e.target.value)),
                        })
                      }
                      className={adminFieldClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-neutral-700">
                      {tx("Max External Products")}
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={!canWrite}
                      placeholder={tx("Unlimited")}
                      value={plan.max_external_products ?? ""}
                      onChange={(e) =>
                        updatePlanLocal(plan.id, {
                          max_external_products:
                            e.target.value.trim() === ""
                              ? null
                              : Math.max(0, Number(e.target.value)),
                        })
                      }
                      className={adminFieldClass}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="mb-1 block font-semibold text-neutral-700">
                      {tx("Max Offline Orders/Mo")}
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={!canWrite}
                      placeholder={tx("Unlimited")}
                      value={plan.max_monthly_offline_orders ?? ""}
                      onChange={(e) =>
                        updatePlanLocal(plan.id, {
                          max_monthly_offline_orders:
                            e.target.value.trim() === ""
                              ? null
                              : Math.max(0, Number(e.target.value)),
                        })
                      }
                      className={adminFieldClass}
                    />
                  </div>
                </div>

                <div className="space-y-2 border-t border-neutral-100 pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                    {tx("Feature Gates")}
                  </p>
                  {FEATURE_FLAGS.map((f) => (
                    <label
                      key={f.key}
                      className="flex items-center justify-between text-xs font-medium text-neutral-700"
                    >
                      <span>{tx(f.label)}</span>
                      <input
                        type="checkbox"
                        disabled={!canWrite}
                        checked={Boolean(plan[f.key])}
                        onChange={(e) => updatePlanLocal(plan.id, { [f.key]: e.target.checked })}
                        className="h-4 w-4 accent-indigo-600"
                      />
                    </label>
                  ))}
                </div>

                {canWrite ? (
                  <button
                    type="button"
                    disabled={savingPlanId === plan.id}
                    onClick={() => void handleSavePlan(plan)}
                    className={cn(adminButtonClass.primary, "mt-auto w-full")}
                  >
                    {savingPlanId === plan.id ? tx("Saving...") : `Save ${plan.name} Plan`}
                  </button>
                ) : null}
              </section>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(["pending", "approved", "rejected", "all"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setPaymentStatus(s)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition",
                  paymentStatus === s
                    ? "bg-neutral-900 text-white"
                    : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200",
                )}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xs">
            {/* Mobile Cards (<md) */}
            <div className="divide-y divide-neutral-100 md:hidden">
              {payments.length === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-neutral-500">
                  {tx("No manual plan payment requests found.")}
                </div>
              ) : (
                payments.map((p) => (
                  <div key={p.id} className="space-y-2 p-3.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-neutral-900">
                          {p.plan_name}{" "}
                          <span className="font-normal capitalize text-neutral-500">
                            ({p.billing_cycle})
                          </span>
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          {formatDhakaDateTime(p.created_at)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold tabular-nums text-neutral-900">
                          {formatTaka(p.amount)}
                        </p>
                        <span
                          className={cn(
                            "mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                            p.status === "approved"
                              ? "bg-emerald-50 text-emerald-700"
                              : p.status === "rejected"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-amber-50 text-amber-800",
                          )}
                        >
                          {p.status}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-lg border border-neutral-100 bg-neutral-50/70 p-2 font-mono text-[11px] text-neutral-700">
                      <p className="font-bold uppercase">{p.payment_method}</p>
                      <p className="break-all">
                        {p.sender_number} {tx("· TrxID:")} {p.transaction_id}
                      </p>
                      {p.has_duplicate_trx_id ? (
                        <span className="mt-1 inline-flex rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-sans text-[10px] font-bold text-rose-700">
                          {tx("Duplicate TrxID")}
                        </span>
                      ) : null}
                    </div>

                    {canWrite && p.status === "pending" ? (
                      <div className="flex justify-end gap-1.5 pt-0.5">
                        <button
                          type="button"
                          disabled={busyPaymentId === p.id}
                          onClick={() => void handleApprovePayment(p)}
                          className={adminButtonClass.primary}
                        >
                          {tx("Approve")}
                        </button>
                        <button
                          type="button"
                          disabled={busyPaymentId === p.id}
                          onClick={() => setRejectModal({ payment: p, reason: "" })}
                          className="inline-flex h-9 items-center justify-center rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          {tx("Reject")}
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[48rem] text-left text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50/80 text-xs font-semibold text-neutral-600">
                    <th className="px-4 py-2.5">{tx("Submitted")}</th>
                    <th className="px-4 py-2.5">{tx("Plan & Cycle")}</th>
                    <th className="px-4 py-2.5">{tx("Payment Method / TrxID")}</th>
                    <th className="px-4 py-2.5 text-right">{tx("Amount")}</th>
                    <th className="px-4 py-2.5">{tx("Status")}</th>
                    <th className="px-4 py-2.5 text-right">{tx("Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-xs text-neutral-500">
                        {tx("No manual plan payment requests found.")}
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => (
                      <tr key={p.id} className="hover:bg-neutral-50/70">
                        <td className="px-4 py-2.5 text-xs text-neutral-500">
                          {formatDhakaDateTime(p.created_at)}
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          <p className="font-bold text-neutral-900">{p.plan_name}</p>
                          <p className="capitalize text-neutral-500">{p.billing_cycle}</p>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-neutral-700">
                          <p className="font-bold uppercase">{p.payment_method}</p>
                          <p className="flex flex-wrap items-center gap-1.5">
                            <span>
                              {p.sender_number} {tx("· TrxID:")} {p.transaction_id}
                            </span>
                            {p.has_duplicate_trx_id ? (
                              <span className="inline-flex rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-sans text-[10px] font-bold text-rose-700">
                                {tx("Duplicate TrxID")}
                              </span>
                            ) : null}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs font-bold tabular-nums text-neutral-900">
                          {formatTaka(p.amount)}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase",
                              p.status === "approved"
                                ? "bg-emerald-50 text-emerald-700"
                                : p.status === "rejected"
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-amber-50 text-amber-800",
                            )}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {canWrite && p.status === "pending" ? (
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={busyPaymentId === p.id}
                                onClick={() => void handleApprovePayment(p)}
                                className={adminButtonClass.primary}
                              >
                                {tx("Approve")}
                              </button>
                              <button
                                type="button"
                                disabled={busyPaymentId === p.id}
                                onClick={() => setRejectModal({ payment: p, reason: "" })}
                                className="inline-flex h-9 items-center justify-center rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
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
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {rejectModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleRejectSubmit}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-bold text-neutral-900">{tx("Reject Plan Payment")}</h3>
            <p className="text-xs text-neutral-600">
              {tx("TrxID:")} <strong className="font-mono">{rejectModal.payment.transaction_id}</strong>
            </p>
            <textarea
              rows={3}
              required
              minLength={3}
              value={rejectModal.reason}
              onChange={(e) => setRejectModal({ ...rejectModal, reason: e.target.value })}
              className={adminFieldClass}
              placeholder={tx("Explain why the TrxID could not be verified...")}
            />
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
                disabled={busyPaymentId !== null}
                className="inline-flex h-9 items-center rounded-lg bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700"
              >
                {tx("Confirm Reject")}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export default function AdminDropshippingPlansPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">
          Loading...
        </div>
      }
    >
      <AdminDropshippingPlansInner />
    </Suspense>
  );
}
