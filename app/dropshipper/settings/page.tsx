"use client";

import { useState } from "react";

import {
  updateDropshipperProfile,
  uploadDropshipperMedia,
  type PayoutMethod,
} from "@/lib/mart-api/dropshipper";

import { useDropshipperPortal } from "../_components/dropshipper-shell";
import { useI18n } from "@/lib/i18n/provider";

export default function DropshipperSettingsPage() {
  const { tx } = useI18n();
  const { profile, reloadProfile } = useDropshipperPortal();

  const [shopName, setShopName] = useState(profile.shopName);
  const [shopPhone, setShopPhone] = useState(profile.shopPhone);
  const [shopLogoUrl, setShopLogoUrl] = useState<string | undefined>(undefined);
  const [shopLogoPreview, setShopLogoPreview] = useState<string | null>(profile.shopLogoUrl);
  const [businessUrl, setBusinessUrl] = useState(profile.businessUrl);
  const [shopAddress, setShopAddress] = useState(profile.shopAddress);

  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>(profile.payoutMethod);
  const [payoutAccountNumber, setPayoutAccountNumber] = useState(profile.payoutAccountNumber);
  const [payoutAccountName, setPayoutAccountName] = useState(profile.payoutAccountName);
  const [bankName, setBankName] = useState(profile.bankName ?? "");
  const [bankBranch, setBankBranch] = useState(profile.bankBranch ?? "");
  const [autoForwardOrders, setAutoForwardOrders] = useState(profile.autoForwardOrders);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const res = await uploadDropshipperMedia(file, "shop_logo");
      setShopLogoUrl(res.url ?? undefined);
      setShopLogoPreview(res.previewUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logo upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      await updateDropshipperProfile({
        shopName: shopName.trim(),
        shopPhone: shopPhone.trim(),
        ...(shopLogoUrl !== undefined ? { shopLogoUrl } : {}),
        businessUrl: businessUrl.trim(),
        shopAddress: shopAddress.trim(),
        payoutMethod,
        payoutAccountNumber: payoutAccountNumber.trim(),
        payoutAccountName: payoutAccountName.trim(),
        bankName: payoutMethod === "bank" ? bankName.trim() : null,
        bankBranch: payoutMethod === "bank" ? bankBranch.trim() : null,
        autoForwardOrders,
      });
      reloadProfile();
      setSavedMsg("Shop branding and payout settings saved.");
      setTimeout(() => setSavedMsg(""), 3500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">{tx("Shop &amp; Payout Settings")}</h1>
        <p className="text-xs text-slate-500">
          {tx("Updates here apply to all future white-label invoices, 4×6 courier labels, and payout requests.")}
        </p>
      </div>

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

      <form onSubmit={handleSave} className="space-y-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900">{tx("White-Label Branding")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Shop Name *")}</label>
              <input
                type="text"
                required
                minLength={2}
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {tx("Shop Helpline Phone *")}
              </label>
              <input
                type="tel"
                required
                minLength={6}
                value={shopPhone}
                onChange={(e) => setShopPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("Shop Logo")}</label>
              <div className="flex items-center gap-3">
                {shopLogoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={shopLogoPreview}
                    alt={shopName}
                    className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                  />
                ) : null}
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={(e) => void handleLogoUpload(e)}
                  className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {tx("Facebook Page / Website URL")}
              </label>
              <input
                type="url"
                value={businessUrl}
                onChange={(e) => setBusinessUrl(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {tx("Shop Address")}
              </label>
              <input
                type="text"
                value={shopAddress}
                onChange={(e) => setShopAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900">{tx("Payout Account Details")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {tx("Payout Method *")}
              </label>
              <select
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value as PayoutMethod)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="bkash">{tx("bKash")}</option>
                <option value="nagad">{tx("Nagad")}</option>
                <option value="rocket">{tx("Rocket")}</option>
                <option value="bank">{tx("Bank Transfer")}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {tx("Account Number *")}
              </label>
              <input
                type="text"
                required
                minLength={4}
                value={payoutAccountNumber}
                onChange={(e) => setPayoutAccountNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div className={payoutMethod === "bank" ? "" : "sm:col-span-2"}>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {tx("Account Holder Name")}
              </label>
              <input
                type="text"
                value={payoutAccountName}
                onChange={(e) => setPayoutAccountName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            {payoutMethod === "bank" ? (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {tx("Bank Name")}
                  </label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {tx("Branch Name")}
                  </label>
                  <input
                    type="text"
                    value={bankBranch}
                    onChange={(e) => setBankBranch(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </>
            ) : null}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-slate-900">{tx("Order Fulfillment Workflow")}</h2>
          <label className="flex items-start gap-3 rounded-xl border border-[#2bc0b5]/40 bg-[#d6f7f5]/35 p-3.5 text-xs">
            <input
              type="checkbox"
              checked={autoForwardOrders}
              onChange={(e) => setAutoForwardOrders(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#0b5e56]"
            />
            <span>
              <strong className="text-[#0b5e56]">
                {tx("Auto-Forward Store Orders to Implesia Warehouse")}
              </strong>
              <span className="mt-0.5 block text-slate-600">
                {tx("When disabled (recommended), orders from your live storefront stay in &ldquo;Pending Confirmation&rdquo; so you can call the buyer and run Steadfast Fraud Check before clicking &ldquo;Confirm &amp; Send to Implesia&rdquo;.")}
              </span>
            </span>
          </label>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || uploading}
            className="rounded-xl bg-[#0b5e56] px-6 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#094c45] disabled:opacity-50"
          >
            {saving ? tx("Saving...") : tx("Save Settings")}
          </button>
        </div>
      </form>
    </div>
  );
}
