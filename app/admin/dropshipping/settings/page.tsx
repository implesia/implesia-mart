"use client";

import { useEffect, useState } from "react";

import {
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import {
  getAdminDropshippingSettings,
  updateAdminDropshippingSettings,
  type DropshippingSettings,
  type RtoChargeMode,
} from "@/lib/mart-api/admin-dropshipping";

export default function AdminDropshippingSettingsPage() {
  const { canRead, canWrite } = useAdminPermissions("dropshipping");
  const [form, setForm] = useState<DropshippingSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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

  if (!canRead) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-600">
        You do not have permission to view Dropshipping Settings.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Dropshipping Rules & Settings"
        description="Configure seller trust limits, T+N payout maturity, negative wallet caps, RTO deductions, and platform fees."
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
          Loading settings...
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          {/* Program Toggle */}
          <section className="rounded-xl border border-neutral-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900">
                  Enable Dropshipping Program
                </h2>
                <p className="text-xs text-neutral-500">
                  When disabled, dropshippers cannot place new orders or request withdrawals.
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
                  {form.enabled ? "Enabled" : "Disabled"}
                </span>
              </label>
            </div>
          </section>

          {/* Trust & Risk Controls */}
          <section className="rounded-xl border border-neutral-200/90 bg-white p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">
                Seller Trust &amp; Risk Limits
              </h2>
              <p className="text-xs text-neutral-500">
                Protect against fake COD orders and unmanaged RTO exposure.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  New Seller Max Active Orders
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
                  Trusted Delivery Threshold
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
                  Auto-promotes seller from New to Trusted after N deliveries.
                </p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  Negative Wallet Limit (BDT, ≤ 0)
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
                  Orders are blocked if available balance drops below this (e.g. -200).
                </p>
              </div>
            </div>
          </section>

          {/* Payouts & RTO */}
          <section className="rounded-xl border border-neutral-200/90 bg-white p-5 shadow-xs space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">
                Payout Maturity, RTO &amp; Fees
              </h2>
              <p className="text-xs text-neutral-500">
                Controls T+N profit unlock, Steadfast COD check, RTO deduction, and platform fees.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  Payout Unlock Days (T+N)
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
                  Min Withdrawal Amount (BDT)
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
                  RTO Charge Mode
                </label>
                <select
                  disabled={!canWrite}
                  value={form.rtoChargeMode}
                  onChange={(e) =>
                    setForm({ ...form, rtoChargeMode: e.target.value as RtoChargeMode })
                  }
                  className={adminFieldClass}
                >
                  <option value="order_shipping">Exact Order Shipping Charge</option>
                  <option value="fixed">Fixed RTO Fee</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-700">
                  RTO Fixed Fee (BDT)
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
                  Platform Fee (%)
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
                  Packaging Fee Flat (BDT)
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
                Require Steadfast COD settlement reconciliation before unlocking pending profits
              </label>
            </div>
          </section>

          {canWrite ? (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className={adminButtonClass.primary}
              >
                {saving ? "Saving..." : "Save Dropshipping Settings"}
              </button>
            </div>
          ) : null}
        </form>
      )}
    </div>
  );
}
