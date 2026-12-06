"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import {
  DROPSHIPPING_SETTING_HELPERS,
  evaluateAutoSuspendRisk,
} from "@/lib/mart-api/admin-dropship-automation";
import {
  getAdminDropshippingSettings,
  updateAdminDropshippingSettings,
  type DropshippingSettings,
  type RtoChargeMode,
} from "@/lib/mart-api/admin-dropshipping";
import { useI18n } from "@/lib/i18n/provider";

export default function AdminDropshippingSettingsPage() {
  const { tx, locale } = useI18n();
  const help = (key: string) => {
    const entry = DROPSHIPPING_SETTING_HELPERS[key];
    if (!entry) return "";
    return locale === "bn" ? entry.bn : entry.en;
  };
  const { canRead, canWrite } = useAdminPermissions("dropshipping");
  const [form, setForm] = useState<DropshippingSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [riskCheckMsg, setRiskCheckMsg] = useState("");
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const data = await getAdminDropshippingSettings();
        if (active) setForm(data);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load settings.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [canRead]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form || !canWrite) return;
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      const updated = await updateAdminDropshippingSettings({
        enabled: form.enabled,
        registrationFee: form.registrationFee,
        newSellerMaxActiveOrders: form.newSellerMaxActiveOrders,
        trustedDeliveryThreshold: form.trustedDeliveryThreshold,
        negativeWalletLimit: form.negativeWalletLimit,
        payoutUnlockDays: form.payoutUnlockDays,
        requireCodReconciled: form.requireCodReconciled,
        minWithdrawalAmount: form.minWithdrawalAmount,
        rtoChargeMode: form.rtoChargeMode,
        rtoFixedFee: form.rtoFixedFee,
        platformFeePercent: form.platformFeePercent,
        packagingFeeFlat: form.packagingFeeFlat,
        autoForwardEligibleMinDelivered: form.autoForwardEligibleMinDelivered,
        autoForwardEligibleMaxRtoPercent: form.autoForwardEligibleMaxRtoPercent,
        autoSuspendEnabled: form.autoSuspendEnabled,
        autoSuspendMinOrders: form.autoSuspendMinOrders,
        autoSuspendMaxRtoPercent: form.autoSuspendMaxRtoPercent,
        newPartnerCallConfirmOrders: form.newPartnerCallConfirmOrders,
        riskMinFinishedParcels: form.riskMinFinishedParcels,
        riskHighSuccessBelowPct: form.riskHighSuccessBelowPct,
        riskMediumSuccessBelowPct: form.riskMediumSuccessBelowPct,
        riskOwnDbRtoHighCount: form.riskOwnDbRtoHighCount,
        riskOwnDbRtoMediumCount: form.riskOwnDbRtoMediumCount,
        riskVelocity24hLimit: form.riskVelocity24hLimit,
        riskRequireAdvanceOnHigh: form.riskRequireAdvanceOnHigh,
        riskCacheRetentionHours: form.riskCacheRetentionHours,
        payoutWeekdays: form.payoutWeekdays,
        payoutCutoffHourDhaka: form.payoutCutoffHourDhaka,
        payoutHolidays: form.payoutHolidays,
        payoutAccountChangeCooldownHours: form.payoutAccountChangeCooldownHours,
      });
      setForm(updated);
      setSavedMsg("Dropshipping rules updated successfully.");
      setTimeout(() => setSavedMsg(""), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDryRunRiskCheck() {
    setRiskCheckMsg("");
    setError("");
    try {
      const res = await evaluateAutoSuspendRisk(true);
      if (!res.enabled) {
        setRiskCheckMsg("Auto-suspend is currently OFF. No partners would be suspended.");
      } else {
        setRiskCheckMsg(
          `Dry-run checked ${res.evaluated_count} approved partner(s): ${res.suspended_partner_ids.length} would be suspended.`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Risk check failed.");
    }
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-600">
        {tx("You do not have permission to view Dropshipping Settings.")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title={tx("Dropshipping Rules & Settings")}
        description={tx("Configure seller trust limits, T+N payout maturity, negative wallet caps, RTO deductions, and platform fees.")}
        action={
          <Link href="/admin/dropshipping/pricing" className={adminButtonClass.secondary}>
            {tx("Bulk Pricing Rules & Undo")}
          </Link>
        }
      />

      {savedMsg ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          {savedMsg}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {loading || !form ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">
          {tx("Loading settings...")}
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          {/* Program Toggle */}
          <section className="rounded-xl border border-neutral-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900">
                  {tx("Enable Dropshipping Program")}
                </h2>
                <p className="text-xs text-neutral-500">
                  {tx("When disabled, dropshippers cannot place new orders or request withdrawals.")}
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  disabled={!canWrite}
                  checked={form.enabled}
                  onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                  className="h-4 w-4 rounded border-neutral-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="text-xs font-semibold text-neutral-800">
                  {form.enabled ? tx("Enabled") : tx("Disabled")}
                </span>
              </label>
            </div>
          </section>

          {/* Trust & Risk Controls */}
          <section className="rounded-xl border border-neutral-200/90 bg-white p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">
                {tx("Seller Trust &amp; Risk Limits")}
              </h2>
              <p className="text-xs text-neutral-500">
                {tx("Protect against fake COD orders and unmanaged RTO exposure.")}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("New Seller Max Active Orders")}
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  disabled={!canWrite}
                  value={form.newSellerMaxActiveOrders}
                  onChange={(e) =>
                    setForm({ ...form, newSellerMaxActiveOrders: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Trusted Delivery Threshold")}
                </label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  disabled={!canWrite}
                  value={form.trustedDeliveryThreshold}
                  onChange={(e) =>
                    setForm({ ...form, trustedDeliveryThreshold: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
                <p className="mt-1 text-[11px] text-neutral-500">
                  {tx("Auto-promotes seller from New to Trusted after N deliveries.")}
                </p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Negative Wallet Limit (BDT, ≤ 0)")}
                </label>
                <input
                  type="number"
                  max={0}
                  min={-1000000}
                  disabled={!canWrite}
                  value={form.negativeWalletLimit}
                  onChange={(e) =>
                    setForm({ ...form, negativeWalletLimit: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
                <p className="mt-1 text-[11px] text-neutral-500">
                  {tx("Orders are blocked if available balance drops below this (e.g. -200).")}
                </p>
              </div>
            </div>
          </section>

          {/* Payouts & RTO */}
          <section className="rounded-xl border border-neutral-200/90 bg-white p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">
                {tx("Payout Maturity, RTO &amp; Fees")}
              </h2>
              <p className="text-xs text-neutral-500">
                {tx("Controls T+N profit unlock, Steadfast COD check, RTO deduction, and platform fees.")}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Payout Unlock Days (T+N)")}
                </label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  disabled={!canWrite}
                  value={form.payoutUnlockDays}
                  onChange={(e) =>
                    setForm({ ...form, payoutUnlockDays: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Min Withdrawal Amount (BDT)")}
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={!canWrite}
                  value={form.minWithdrawalAmount}
                  onChange={(e) =>
                    setForm({ ...form, minWithdrawalAmount: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("RTO Charge Mode")}
                </label>
                <select
                  disabled={!canWrite}
                  value={form.rtoChargeMode}
                  onChange={(e) =>
                    setForm({ ...form, rtoChargeMode: e.target.value as RtoChargeMode })
                  }
                  className={adminFieldClass}
                >
                  <option value="order_shipping">{tx("Exact Order Shipping Charge")}</option>
                  <option value="fixed">{tx("Fixed RTO Fee")}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("RTO Fixed Fee (BDT)")}
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={!canWrite}
                  value={form.rtoFixedFee}
                  onChange={(e) =>
                    setForm({ ...form, rtoFixedFee: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Platform Fee (%)")}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  disabled={!canWrite}
                  value={form.platformFeePercent}
                  onChange={(e) =>
                    setForm({ ...form, platformFeePercent: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Packaging Fee Flat (BDT)")}
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={!canWrite}
                  value={form.packagingFeeFlat}
                  onChange={(e) =>
                    setForm({ ...form, packagingFeeFlat: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <input
                id="require-cod-reconciled"
                type="checkbox"
                disabled={!canWrite}
                checked={form.requireCodReconciled}
                onChange={(e) =>
                  setForm({ ...form, requireCodReconciled: e.target.checked })
                }
                className="h-4 w-4 rounded border-neutral-300 text-indigo-600 focus:ring-indigo-500"
              />
              <label
                htmlFor="require-cod-reconciled"
                className="text-xs font-medium text-neutral-800"
              >
                {tx("Require Steadfast COD settlement reconciliation before unlocking pending profits")}
              </label>
            </div>
            <p className="text-[11px] text-neutral-500">{help("requireCodReconciled")}</p>
          </section>

          {/* Phase 6A: Auto-Transfer Eligibility, Auto-Suspend & Order Desk Risk */}
          <section className="rounded-xl border border-neutral-200/90 bg-white p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900">
                  {tx("Automation, Eligibility & Risk Controls")}
                </h2>
                <p className="text-xs text-neutral-500">
                  {tx("Advisory eligibility indicator (never turns Auto Order Transfer ON automatically), optional auto-suspend, and new-partner call-to-confirm flags.")}
                </p>
              </div>
              {/* Fixed Payout Schedule (Phase 2 / F5) */}
          <section className="space-y-4 rounded-xl border border-neutral-200/90 bg-white p-5 shadow-xs">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">
                {tx("Fixed Payout Schedule & Security")}
              </h2>
              <p className="text-xs text-neutral-500">
                {tx(
                  "Configure fixed payout weekdays, Asia/Dhaka cutoff hour, holidays to skip, and account-change cooldown.",
                )}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Payout Weekdays (CSV)")}
                </label>
                <input
                  type="text"
                  disabled={!canWrite}
                  value={form.payoutWeekdays}
                  onChange={(e) => setForm({ ...form, payoutWeekdays: e.target.value })}
                  placeholder="mon,thu"
                  className={adminFieldClass}
                />
                <p className="mt-1 text-[11px] text-neutral-500">
                  {tx("e.g. mon,thu or sun,wed")}
                </p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Cutoff Hour (Asia/Dhaka, 0–23)")}
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  disabled={!canWrite}
                  value={form.payoutCutoffHourDhaka}
                  onChange={(e) =>
                    setForm({ ...form, payoutCutoffHourDhaka: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Holidays to Skip (YYYY-MM-DD CSV)")}
                </label>
                <input
                  type="text"
                  disabled={!canWrite}
                  value={form.payoutHolidays}
                  onChange={(e) => setForm({ ...form, payoutHolidays: e.target.value })}
                  placeholder="2026-12-16,2026-12-25"
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Account Change Cooldown (Hours)")}
                </label>
                <input
                  type="number"
                  min={0}
                  max={720}
                  disabled={!canWrite}
                  value={form.payoutAccountChangeCooldownHours}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      payoutAccountChangeCooldownHours: Number(e.target.value),
                    })
                  }
                  className={adminFieldClass}
                />
              </div>
            </div>
          </section>

          {canWrite ? (
                <button
                  type="button"
                  onClick={() => void handleDryRunRiskCheck()}
                  className={adminButtonClass.secondary}
                >
                  {tx("Dry-Run Risk Check")}
                </button>
              ) : null}
            </div>

            {riskCheckMsg ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                {riskCheckMsg}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Eligible Min Delivered Orders")}
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={!canWrite}
                  value={form.autoForwardEligibleMinDelivered}
                  onChange={(e) =>
                    setForm({ ...form, autoForwardEligibleMinDelivered: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
                <p className="mt-1 text-[11px] text-neutral-500">
                  {help("autoForwardEligibleMinDelivered")}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Eligible Max RTO (%)")}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  disabled={!canWrite}
                  value={form.autoForwardEligibleMaxRtoPercent}
                  onChange={(e) =>
                    setForm({ ...form, autoForwardEligibleMaxRtoPercent: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
                <p className="mt-1 text-[11px] text-neutral-500">
                  {help("autoForwardEligibleMaxRtoPercent")}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("New Partner Call-to-Confirm First N Orders")}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  disabled={!canWrite}
                  value={form.newPartnerCallConfirmOrders}
                  onChange={(e) =>
                    setForm({ ...form, newPartnerCallConfirmOrders: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
                <p className="mt-1 text-[11px] text-neutral-500">
                  {help("newPartnerCallConfirmOrders")}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Auto-Suspend Min Completed Orders")}
                </label>
                <input
                  type="number"
                  min={1}
                  disabled={!canWrite}
                  value={form.autoSuspendMinOrders}
                  onChange={(e) =>
                    setForm({ ...form, autoSuspendMinOrders: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
                <p className="mt-1 text-[11px] text-neutral-500">{help("autoSuspendMinOrders")}</p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Auto-Suspend Max RTO (%)")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  disabled={!canWrite}
                  value={form.autoSuspendMaxRtoPercent}
                  onChange={(e) =>
                    setForm({ ...form, autoSuspendMaxRtoPercent: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
                <p className="mt-1 text-[11px] text-neutral-500">
                  {help("autoSuspendMaxRtoPercent")}
                </p>
              </div>

              <div className="flex flex-col justify-center">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-neutral-800">
                  <input
                    type="checkbox"
                    disabled={!canWrite}
                    checked={form.autoSuspendEnabled}
                    onChange={(e) => setForm({ ...form, autoSuspendEnabled: e.target.checked })}
                    className="h-4 w-4 rounded border-neutral-300 text-rose-600 focus:ring-rose-500"
                  />
                  {tx("Enable Auto-Suspend Threshold (Default OFF)")}
                </label>
                <p className="mt-1 text-[11px] text-neutral-500">{help("autoSuspendEnabled")}</p>
              </div>
            </div>
          </section>

          {/* Fake-Order / Return-Risk Check (F1) */}
          <section className="space-y-4 rounded-xl border border-neutral-200/90 bg-white p-5 shadow-xs">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">
                {tx("Fake-Order & Return-Risk Check")}
              </h2>
              <p className="text-xs text-neutral-500">
                {tx(
                  "Tune risk scoring thresholds and optional high-risk advance delivery charge enforcement without redeploying.",
                )}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Min Finished Parcels to Score")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  disabled={!canWrite}
                  value={form.riskMinFinishedParcels}
                  onChange={(e) =>
                    setForm({ ...form, riskMinFinishedParcels: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("High Risk Below Success (%)")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  disabled={!canWrite}
                  value={form.riskHighSuccessBelowPct}
                  onChange={(e) =>
                    setForm({ ...form, riskHighSuccessBelowPct: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Medium Risk Below Success (%)")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  disabled={!canWrite}
                  value={form.riskMediumSuccessBelowPct}
                  onChange={(e) =>
                    setForm({ ...form, riskMediumSuccessBelowPct: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Own-DB High Risk Returns (>=)")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  disabled={!canWrite}
                  value={form.riskOwnDbRtoHighCount}
                  onChange={(e) =>
                    setForm({ ...form, riskOwnDbRtoHighCount: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Own-DB Medium Risk Returns (>=)")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  disabled={!canWrite}
                  value={form.riskOwnDbRtoMediumCount}
                  onChange={(e) =>
                    setForm({ ...form, riskOwnDbRtoMediumCount: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("24h Order Velocity Limit")}
                </label>
                <input
                  type="number"
                  min={2}
                  max={50}
                  disabled={!canWrite}
                  value={form.riskVelocity24hLimit}
                  onChange={(e) =>
                    setForm({ ...form, riskVelocity24hLimit: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  {tx("Courier Cache Retention (Hours)")}
                </label>
                <input
                  type="number"
                  min={1}
                  max={720}
                  disabled={!canWrite}
                  value={form.riskCacheRetentionHours}
                  onChange={(e) =>
                    setForm({ ...form, riskCacheRetentionHours: Number(e.target.value) })
                  }
                  className={adminFieldClass}
                />
              </div>
              <div className="flex flex-col justify-center">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-neutral-800">
                  <input
                    type="checkbox"
                    disabled={!canWrite}
                    checked={form.riskRequireAdvanceOnHigh}
                    onChange={(e) =>
                      setForm({ ...form, riskRequireAdvanceOnHigh: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-neutral-300 text-rose-600 focus:ring-rose-500"
                  />
                  {tx("Require Advance Delivery Charge on High Risk (Default OFF)")}
                </label>
                <p className="mt-1 text-[11px] text-neutral-500">
                  {tx(
                    "When ON, high-risk orders need advance payment or an audited admin override before confirming/forwarding.",
                  )}
                </p>
              </div>
            </div>
          </section>

          {canWrite ? (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className={adminButtonClass.primary}
              >
                {saving ? tx("Saving...") : tx("Save Dropshipping Settings")}
              </button>
            </div>
          ) : null}
        </form>
      )}
    </div>
  );
}
