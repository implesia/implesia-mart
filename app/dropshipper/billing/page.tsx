"use client";

import { useEffect, useState } from "react";
import { Check, Minus } from "lucide-react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  createManualPlanPayment,
  getMySubscription,
  listMyManualPlanPayments,
  listPartnerBillingPlans,
  setSubscriptionAutoRenew,
  subscribePlanWithWallet,
  type DropshipperPlan,
  type EffectivePlan,
  type PlanPaymentRequest,
} from "@/lib/mart-api/dropshipper-hybrid";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { BillingHistoryCard } from "../_components/billing-history-card";
import { useDropshipperPortal } from "../_components/dropshipper-shell";
import { useI18n } from "@/lib/i18n/provider";

export default function DropshipperBillingPage() {
  const { tx } = useI18n();
  const { profile, reloadProfile } = useDropshipperPortal();

  const [plans, setPlans] = useState<DropshipperPlan[]>([]);
  const [effective, setEffective] = useState<EffectivePlan | null>(null);
  const [payments, setPayments] = useState<PlanPaymentRequest[]>([]);
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const [loading, setLoading] = useState(true);
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [togglingAutoRenew, setTogglingAutoRenew] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Manual bKash / Bangla QR modal
  const [manualPlan, setManualPlan] = useState<DropshipperPlan | null>(null);
  const [payMethod, setPayMethod] = useState<"bkash" | "nagad" | "rocket" | "bangla_qr" | "bank">(
    "bkash",
  );
  const [senderNumber, setSenderNumber] = useState("");
  const [trxId, setTrxId] = useState("");
  const [submittingManual, setSubmittingManual] = useState(false);

  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [pList, sub, reqs] = await Promise.all([
          listPartnerBillingPlans(),
          getMySubscription(),
          listMyManualPlanPayments(),
        ]);
        if (!active) return;
        setPlans([...pList].sort((a, b) => a.sort_order - b.sort_order));
        setEffective(sub);
        setPayments(reqs);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load billing.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [reloadTick]);

  async function handleWalletSubscribe(plan: DropshipperPlan) {
    setBusyPlanId(plan.id);
    setError("");
    setSuccessMsg("");
    try {
      const updated = await subscribePlanWithWallet({
        plan_id: plan.id,
        billing_cycle: cycle,
        auto_renew: true,
      });
      setEffective(updated);
      setSuccessMsg(`${plan.name} plan activated instantly from your wallet!`);
      reloadProfile();
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Wallet payment failed.");
    } finally {
      setBusyPlanId(null);
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!manualPlan) return;
    setSubmittingManual(true);
    setError("");
    setSuccessMsg("");
    try {
      await createManualPlanPayment({
        plan_id: manualPlan.id,
        billing_cycle: cycle,
        payment_method: payMethod,
        sender_number: senderNumber.trim(),
        transaction_id: trxId.trim(),
      });
      setManualPlan(null);
      setSenderNumber("");
      setTrxId("");
      setSuccessMsg(
        "Manual payment request submitted! Admin will verify your TrxID and activate your plan shortly.",
      );
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit payment request.");
    } finally {
      setSubmittingManual(false);
    }
  }

  async function handleAutoRenewToggle(next: boolean) {
    setTogglingAutoRenew(true);
    setError("");
    try {
      const updated = await setSubscriptionAutoRenew(next);
      setEffective(updated);
      reloadProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update auto-renew.");
    } finally {
      setTogglingAutoRenew(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {tx("Subscription &amp; Plans")}
          </h1>
          <p className="text-xs text-slate-500">
            {tx("Upgrade instantaneously from your Dropshipper Wallet or via bKash / Nagad / Bangla QR. Your Implesia dropship orders and payouts are never locked.")}
          </p>
        </div>

        {/* Billing Cycle Toggle */}
        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setCycle("monthly")}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-bold transition",
              cycle === "monthly" ? "bg-[#0b5e56] text-white" : "text-slate-600",
            )}
          >
            {tx("Monthly")}
          </button>
          <button
            type="button"
            onClick={() => setCycle("yearly")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition",
              cycle === "yearly" ? "bg-[#0b5e56] text-white" : "text-slate-600",
            )}
          >
            {tx("Yearly")}
            <span className="rounded-full bg-[#2bc0b5]/25 px-1.5 py-0.5 text-[10px]">
              {tx("Save 2 Mo")}
            </span>
          </button>
        </div>
      </div>

      {successMsg ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {successMsg}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Account Hold / Grace Warning */}
      {profile.status === "suspended" ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <p className="font-bold">{tx("Account On Hold")}</p>
          <p className="mt-0.5">
            {profile.rejectionReason ||
              tx("Your account is currently on hold. Contact support or settle any pending balance.")}
          </p>
        </div>
      ) : null}

      {/* Active Subscription Summary */}
      {effective ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#2bc0b5]/50 bg-[#d6f7f5]/40 p-4">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-slate-500">{tx("Current Active Plan")}</p>
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold text-[#0b5e56]">{effective.plan.name}</span>
              {effective.in_grace_period ? (
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-700">
                  {tx("3-Day Grace Period")}
                </span>
              ) : null}
            </div>
            <p className="text-xs text-slate-600">
              {tx("Wallet Available:")} <strong>{formatTaka(profile.availableBalance)}</strong>
              {effective.days_remaining !== null
                ? ` · ${effective.days_remaining} ${tx("day(s) remaining")}`
                : ` · ${tx("Free Forever")}`}
            </p>
          </div>

          {effective.subscription ? (
            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                disabled={togglingAutoRenew}
                checked={effective.subscription.auto_renew}
                onChange={(e) => void handleAutoRenewToggle(e.target.checked)}
                className="h-4 w-4 accent-[#0b5e56]"
              />
              {tx("Auto-Renew from Wallet")}
            </label>
          ) : null}
        </section>
      ) : null}

      {/* 3 Dynamic Plan Cards */}
      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500">{tx("Loading plans...")}</div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = effective?.plan.slug === plan.slug;
            const price = cycle === "yearly" ? plan.yearly_price : plan.monthly_price;
            const isFree = price === 0;
            const canWalletPay = profile.availableBalance >= price;

            return (
              <div
                key={plan.id}
                className={cn(
                  "flex flex-col rounded-2xl border bg-white p-5 shadow-2xs",
                  isCurrent ? "border-[#0b5e56] ring-1 ring-[#0b5e56]/20" : "border-slate-200",
                )}
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-slate-900">{plan.name}</h2>
                  {isCurrent ? (
                    <span className="rounded-full bg-[#d6f7f5] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#0b5e56]">
                      {tx("Current Plan")}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 min-h-[32px] text-xs text-slate-500">{plan.description}</p>

                <div className="mt-4 flex items-baseline gap-1 border-b border-slate-100 pb-4">
                  <span className="text-2xl font-black text-slate-900">
                    ৳{price.toLocaleString("en-US")}
                  </span>
                  <span className="text-xs text-slate-500">
                    {isFree ? tx("/ forever") : cycle === "yearly" ? tx("/ year") : tx("/ month")}
                  </span>
                </div>

                <ul className="mt-4 flex-1 space-y-2 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-[#0b5e56]" />
                    <span>
                      {plan.max_external_products === null
                        ? tx("Unlimited External Products")
                        : `${plan.max_external_products} External Products`}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-[#0b5e56]" />
                    <span>
                      {plan.max_monthly_offline_orders === null
                        ? tx("Unlimited Offline Orders / mo")
                        : `${plan.max_monthly_offline_orders} Offline Orders / mo`}
                    </span>
                  </li>
                  {(
                    [
                      ["1-Page Landing Funnels", plan.allow_landing_funnel],
                      ["Incomplete Checkout Recovery", plan.allow_incomplete_recovery],
                      ["Meta CAPI & GTM", plan.allow_capi_and_gtm],
                      ["Hide Powered-By Badge", plan.hide_powered_by],
                    ] as const
                  ).map(([label, enabled]) => (
                    <li key={label} className="flex items-center gap-2">
                      {enabled ? (
                        <Check className="h-3.5 w-3.5 text-[#0b5e56]" />
                      ) : (
                        <Minus className="h-3.5 w-3.5 text-slate-300" />
                      )}
                      <span className={enabled ? "" : "text-slate-400"}>{label}</span>
                    </li>
                  ))}
                </ul>

                {!isFree ? (
                  <div className="mt-5 space-y-2">
                    <button
                      type="button"
                      disabled={busyPlanId === plan.id || !canWalletPay}
                      onClick={() => void handleWalletSubscribe(plan)}
                      className="w-full rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#094c45] disabled:opacity-45"
                    >
                      {busyPlanId === plan.id
                        ? tx("Processing...")
                        : canWalletPay
                          ? `1-Click Pay from Wallet (৳${price})`
                          : `Insufficient Wallet (৳${profile.availableBalance})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setManualPlan(plan)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:border-[#0b5e56] hover:text-[#0b5e56]"
                    >
                      {tx("Pay via bKash / Nagad / Bangla QR")}
                    </button>
                  </div>
                ) : (
                  <div className="mt-5 rounded-xl bg-slate-50 px-3 py-2 text-center text-xs font-semibold text-slate-500">
                    {tx("Included Free Forever")}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Payment History */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900">{tx("Manual Upgrade Payment History")}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold text-slate-500">
                <th className="px-4 py-2.5">{tx("Date")}</th>
                <th className="px-4 py-2.5">{tx("Plan")}</th>
                <th className="px-4 py-2.5">{tx("Method &amp; TrxID")}</th>
                <th className="px-4 py-2.5 text-right">{tx("Amount")}</th>
                <th className="px-4 py-2.5">{tx("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                    {tx("No manual payment requests yet.")}
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 text-xs text-slate-500">
                      {formatDhakaDateTime(p.created_at)}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-bold text-slate-900">
                      {p.plan_name}{" "}
                      <span className="font-normal text-slate-500">({p.billing_cycle})</span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700">
                      {p.payment_method.toUpperCase()} · {p.transaction_id}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs font-bold tabular-nums text-slate-900">
                      {formatTaka(p.amount)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase",
                          p.status === "approved"
                            ? "bg-emerald-100 text-emerald-800"
                            : p.status === "rejected"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-amber-100 text-amber-800",
                        )}
                      >
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Phase 4B: Unified Partner Purchase & Payment History (matches Admin) */}
      <BillingHistoryCard reloadKey={reloadTick} />

      {/* Manual Payment Modal */}
      {manualPlan ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setManualPlan(null)}
        >
          <form
            onSubmit={handleManualSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {tx("Upgrade to")} {manualPlan.name} ({cycle})
                </h3>
                <p className="text-xs text-slate-500">
                  {tx("Amount:")}{" "}
                  <strong className="text-[#0b5e56]">
                    {formatTaka(
                      cycle === "yearly" ? manualPlan.yearly_price : manualPlan.monthly_price,
                    )}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualPlan(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Payment Method")}
                </label>
                <select
                  value={payMethod}
                  onChange={(e) =>
                    setPayMethod(
                      e.target.value as "bkash" | "nagad" | "rocket" | "bangla_qr" | "bank",
                    )
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#0b5e56] focus:outline-none"
                >
                  <option value="bkash">{tx("bKash")}</option>
                  <option value="nagad">{tx("Nagad")}</option>
                  <option value="rocket">{tx("Rocket")}</option>
                  <option value="bangla_qr">{tx("Bangla QR")}</option>
                  <option value="bank">{tx("Bank Transfer")}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Sender Mobile / Account Number *")}
                </label>
                <input
                  type="text"
                  required
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#0b5e56] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Transaction ID (TrxID) *")}
                </label>
                <input
                  type="text"
                  required
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder={tx("e.g. BKA987654321")}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#0b5e56] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setManualPlan(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={submittingManual}
                className="rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-bold text-white hover:bg-[#094c45] disabled:opacity-50"
              >
                {submittingManual ? tx("Submitting...") : tx("Submit TrxID")}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
