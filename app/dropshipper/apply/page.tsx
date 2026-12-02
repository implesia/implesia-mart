"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useCustomerAuth } from "@/app/(client)/_providers/customer-auth-provider";
import { previewShopSlug } from "@/lib/dropshipper/helpers";
import {
  DropshipperApiError,
  applyDropshipper,
  getDropshipperMe,
  getMyNidSignedUrls,
  uploadDropshipperMedia,
  type DropshipperProfile,
  type DropshippingSettingsSummary,
  type PayoutMethod,
} from "@/lib/mart-api/dropshipper";
import { useI18n } from "@/lib/i18n/provider";

export default function DropshipperApplyPage() {
  const { tx, errorText } = useI18n();
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, customer } = useCustomerAuth();

  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [profile, setProfile] = useState<DropshipperProfile | null>(null);
  const [settings, setSettings] = useState<DropshippingSettingsSummary | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Form state
  const [shopName, setShopName] = useState("");
  const [shopPhone, setShopPhone] = useState("");
  const [applicantEmail, setApplicantEmail] = useState("");
  const [shopLogoUrl, setShopLogoUrl] = useState<string | null>(null);
  const [shopLogoPreview, setShopLogoPreview] = useState<string | null>(null);
  const [businessUrl, setBusinessUrl] = useState("");
  const [shopAddress, setShopAddress] = useState("");

  const [nidNumber, setNidNumber] = useState("");
  const [nidFrontToken, setNidFrontToken] = useState<string | null>(null);
  const [nidFrontPreview, setNidFrontPreview] = useState<string | null>(null);
  const [nidBackToken, setNidBackToken] = useState<string | null>(null);
  const [nidBackPreview, setNidBackPreview] = useState<string | null>(null);

  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod>("bkash");
  const [payoutAccountNumber, setPayoutAccountNumber] = useState("");
  const [payoutAccountName, setPayoutAccountName] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankBranch, setBankBranch] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const planParam = params.get("plan")?.trim().toLowerCase() || null;
    if (planParam) {
      queueMicrotask(() => setSelectedPlan(planParam));
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      router.replace("/login?next=/dropshipper/apply");
      return;
    }
    let active = true;
    async function loadMe() {
      setLoading(true);
      try {
        const res = await getDropshipperMe();
        if (!active) return;
        setSettings(res.settings);
        setProfile(res.profile);
        if (res.profile?.status === "approved") {
          router.replace("/dropshipper");
          return;
        }
        if (customer?.email) {
          setApplicantEmail(customer.email);
        }
        if (res.profile) {
          setShopName(res.profile.shopName);
          setShopPhone(res.profile.shopPhone);
          setShopLogoPreview(res.profile.shopLogoUrl);
          setBusinessUrl(res.profile.businessUrl);
          setShopAddress(res.profile.shopAddress);
          setNidNumber(res.profile.nidNumber);
          setPayoutMethod(res.profile.payoutMethod);
          setPayoutAccountNumber(res.profile.payoutAccountNumber);
          setPayoutAccountName(res.profile.payoutAccountName);
          setBankName(res.profile.bankName ?? "");
          setBankBranch(res.profile.bankBranch ?? "");
          if (res.profile.hasNidFront || res.profile.hasNidBack) {
            try {
              const signed = await getMyNidSignedUrls();
              if (active) {
                setNidFrontPreview(signed.nidFrontUrl);
                setNidBackPreview(signed.nidBackUrl);
              }
            } catch {
              /* Partner can re-upload NID photos if preview fails */
            }
          }
        } else if (customer) {
          setShopPhone(customer.phone ?? "");
          setPayoutAccountNumber(customer.phone ?? "");
          setPayoutAccountName(customer.fullName ?? "");
        }
      } catch (err) {
        if (active) {
          if (err instanceof DropshipperApiError) {
            setError(errorText(err.code, err.message));
          } else {
            setError(err instanceof Error ? err.message : tx("Failed to load application status."));
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadMe();
    return () => {
      active = false;
    };
  }, [authLoading, customer, errorText, isAuthenticated, router, tx]);

  async function handleUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    field: "shop_logo" | "nid_front" | "nid_back",
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField(field);
    setError("");
    try {
      const res = await uploadDropshipperMedia(file, field);
      if (field === "shop_logo") {
        setShopLogoUrl(res.url);
        setShopLogoPreview(res.previewUrl);
      } else if (field === "nid_front") {
        setNidFrontToken(res.uploadToken);
        setNidFrontPreview(res.previewUrl);
      } else {
        setNidBackToken(res.uploadToken);
        setNidBackPreview(res.previewUrl);
      }
    } catch (err) {
      if (err instanceof DropshipperApiError) {
        setError(errorText(err.code, err.message));
      } else {
        setError(err instanceof Error ? err.message : tx("Image upload failed."));
      }
    } finally {
      setUploadingField(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedEmail = applicantEmail.trim().toLowerCase();
    if (!cleanedEmail || !cleanedEmail.includes("@")) {
      setError(tx("ড্রপশিপার আবেদন করতে একটি বৈধ ইমেইল ঠিকানা আবশ্যক।"));
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const created = await applyDropshipper({
        shopName: shopName.trim(),
        shopPhone: shopPhone.trim(),
        email: cleanedEmail,
        shopSlug: previewShopSlug(shopName),
        shopLogoUrl: shopLogoUrl ?? undefined,
        businessUrl: businessUrl.trim(),
        shopAddress: shopAddress.trim(),
        nidNumber: nidNumber.trim(),
        nidFrontToken: nidFrontToken ?? undefined,
        nidBackToken: nidBackToken ?? undefined,
        payoutMethod,
        payoutAccountNumber: payoutAccountNumber.trim(),
        payoutAccountName: payoutAccountName.trim(),
        bankName: payoutMethod === "bank" ? bankName.trim() : null,
        bankBranch: payoutMethod === "bank" ? bankBranch.trim() : null,
      });
      setProfile(created);
    } catch (err) {
      if (err instanceof DropshipperApiError) {
        setError(errorText(err.code, err.message));
      } else {
        setError(err instanceof Error ? err.message : tx("Application submission failed."));
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-50 p-6">
        <div className="text-sm font-medium text-neutral-500">{tx("Loading Partner Onboarding...")}</div>
      </div>
    );
  }

  // Pending review view
  if (profile?.status === "pending") {
    return (
      <div className="min-h-screen bg-neutral-50 px-4 py-12">
        <div className="mx-auto max-w-xl rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
            <MaterialIcon name="hourglass_top" className="text-[28px]" />
          </div>
          <h1 className="text-xl font-bold text-neutral-900">{tx("Application Under Review")}</h1>
          <p className="text-sm text-neutral-600">
            {tx("Thank you for applying to the Implesia Mart Dropshipping Partner Program! Our team is verifying your KYC details for")}{" "}
            <span className="font-semibold text-neutral-900">{profile.shopName}</span>.
          </p>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-left text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-neutral-500">{tx("Shop Name")}</span>
              <span className="font-semibold text-neutral-900">{profile.shopName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">{tx("Shop Slug")}</span>
              <span className="font-mono text-neutral-800">/{profile.shopSlug}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">{tx("Helpline Phone")}</span>
              <span className="font-mono text-neutral-800">{profile.shopPhone}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">{tx("Payout Account")}</span>
              <span className="font-semibold uppercase text-neutral-800">
                {profile.payoutMethod} · {profile.payoutAccountNumber}
              </span>
            </div>
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/"
              className="rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50"
            >
              {tx("Back to Store")}
            </Link>
            <Link
              href="/dashboard/messages"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {tx("Contact Support")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 px-4 py-8 sm:py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
            >
              <MaterialIcon name="arrow_back" className="text-[15px]" />
              {tx("Back to Implesia Mart")}
            </Link>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-neutral-900">
              {tx("Become a Dropshipping Partner")}
            </h1>
            <p className="mt-1 text-sm text-neutral-600">
              {tx("Sell Implesia Mart wholesale products under your own white-label brand with zero inventory risk.")}
            </p>
            {selectedPlan ? (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#d6f7f5] px-3 py-1 text-xs font-bold text-[#0b5e56]">
                {tx("Selected Plan:")} <span className="capitalize">{selectedPlan}</span>
                <span className="font-normal text-[#0b5e56]/80">
                  {tx("(activate from Billing after approval)")}
                </span>
              </div>
            ) : null}
          </div>
          {settings ? (
            <div className="hidden rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-right sm:block">
              <p className="text-[11px] font-semibold text-indigo-700 uppercase">{tx("Payout Cycle")}</p>
              <p className="text-sm font-bold text-indigo-950">
                {tx("T+")}{settings.payoutUnlockDays} {tx("Days · Min ৳")}{settings.minWithdrawalAmount}
              </p>
            </div>
          ) : null}
        </div>

        {profile?.status === "rejected" ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <p className="font-bold">{tx("Previous Application Rejected")}</p>
            <p className="mt-1 text-xs">
              {tx("Reason:")} {profile.rejectionReason || tx("Please update your KYC details and reapply.")}
            </p>
          </div>
        ) : null}

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Section 1: Shop Identity */}
          <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                1
              </span>
              <div>
                <h2 className="text-sm font-bold text-neutral-900">{tx("Shop Identity (White-Label)")}</h2>
                <p className="text-xs text-neutral-500">
                  {tx("Printed automatically on your customer invoices and 4×6 courier labels.")}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("Shop Name *")}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={160}
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder={tx("e.g. Urban Attire BD")}
                />
                {shopName.trim() ? (
                  <p className="mt-1 text-[11px] text-neutral-500">
                    {tx("Storefront slug preview:")}{" "}
                    <span className="font-mono font-semibold text-indigo-600">
                      /{previewShopSlug(shopName)}
                    </span>
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("Shop Helpline Phone *")}
                </label>
                <input
                  type="tel"
                  required
                  minLength={6}
                  maxLength={32}
                  value={shopPhone}
                  onChange={(e) => setShopPhone(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder="01XXXXXXXXX"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("অ্যাকাউন্ট ইমেইল *")}
                </label>
                <input
                  type="email"
                  required
                  value={applicantEmail}
                  onChange={(e) => setApplicantEmail(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder="partner@example.com"
                />
                <p className="mt-1 text-[11px] text-neutral-500">
                  {tx("পাসওয়ার্ড রিসেট ও গুরুত্বপূর্ণ পার্টনার নোটিফিকেশনের জন্য ইমেইল আবশ্যক।")}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("Facebook Page / Website URL")}
                </label>
                <input
                  type="url"
                  value={businessUrl}
                  onChange={(e) => setBusinessUrl(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder="https://facebook.com/yourshop"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("Shop Logo (Optional)")}
                </label>
                <div className="flex items-center gap-3">
                  {shopLogoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={shopLogoPreview}
                      alt={tx("Shop Logo")}
                      className="h-10 w-10 rounded-lg border border-neutral-200 object-cover"
                    />
                  ) : null}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingField === "shop_logo"}
                    onChange={(e) => void handleUpload(e, "shop_logo")}
                    className="block w-full text-xs text-neutral-600 file:mr-2 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("Shop / Return Address")}
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={shopAddress}
                  onChange={(e) => setShopAddress(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder={tx("House, Road, Area, District")}
                />
              </div>
            </div>
          </section>

          {/* Section 2: KYC Verification */}
          <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                2
              </span>
              <div>
                <h2 className="text-sm font-bold text-neutral-900">{tx("KYC Verification")}</h2>
                <p className="text-xs text-neutral-500">
                  {tx("Your NID details are securely stored and visible only to verification staff.")}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("NID Number *")}
                </label>
                <input
                  type="text"
                  required
                  minLength={10}
                  maxLength={40}
                  value={nidNumber}
                  onChange={(e) => setNidNumber(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder={tx("10, 13, or 17 digit National ID number")}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("NID Front Photo")}
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploadingField === "nid_front"}
                  onChange={(e) => void handleUpload(e, "nid_front")}
                  className="block w-full text-xs text-neutral-600 file:mr-2 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-neutral-700"
                />
                {nidFrontPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={nidFrontPreview}
                    alt={tx("NID Front")}
                    className="mt-2 h-24 w-full rounded-lg border border-neutral-200 object-cover"
                  />
                ) : null}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("NID Back Photo")}
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploadingField === "nid_back"}
                  onChange={(e) => void handleUpload(e, "nid_back")}
                  className="block w-full text-xs text-neutral-600 file:mr-2 file:rounded-lg file:border-0 file:bg-neutral-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-neutral-700"
                />
                {nidBackPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={nidBackPreview}
                    alt={tx("NID Back")}
                    className="mt-2 h-24 w-full rounded-lg border border-neutral-200 object-cover"
                  />
                ) : null}
              </div>
              <p className="sm:col-span-2 text-[11px] text-neutral-500">
                {tx("JPG, PNG, or WEBP up to 5 MB. NID photos are stored privately and never exposed via public links.")}
              </p>
            </div>
          </section>

          {/* Section 3: Payout Account */}
          <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                3
              </span>
              <div>
                <h2 className="text-sm font-bold text-neutral-900">{tx("Payout Account")}</h2>
                <p className="text-xs text-neutral-500">
                  {tx("Where your unlocked profits will be transferred upon withdrawal.")}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("Payout Method *")}
                </label>
                <select
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value as PayoutMethod)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="bkash">{tx("bKash")}</option>
                  <option value="nagad">{tx("Nagad")}</option>
                  <option value="rocket">{tx("Rocket")}</option>
                  <option value="bank">{tx("Bank Transfer")}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("Account Number *")}
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  maxLength={64}
                  value={payoutAccountNumber}
                  onChange={(e) => setPayoutAccountNumber(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder={tx("01XXXXXXXXX or Bank A/C")}
                />
              </div>
              <div className={payoutMethod === "bank" ? "" : "sm:col-span-2"}>
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("Account Holder Name *")}
                </label>
                <input
                  type="text"
                  required
                  value={payoutAccountName}
                  onChange={(e) => setPayoutAccountName(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder={tx("Full legal name")}
                />
              </div>
              {payoutMethod === "bank" ? (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-neutral-700">
                      {tx("Bank Name *")}
                    </label>
                    <input
                      type="text"
                      required
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                      placeholder={tx("e.g. Dutch-Bangla Bank")}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-neutral-700">
                      {tx("Branch Name")}
                    </label>
                    <input
                      type="text"
                      value={bankBranch}
                      onChange={(e) => setBankBranch(e.target.value)}
                      className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                      placeholder={tx("e.g. Dhanmondi Branch")}
                    />
                  </div>
                </>
              ) : null}
            </div>
          </section>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || uploadingField !== null}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting
                ? tx("Submitting...")
                : profile?.status === "rejected"
                  ? tx("Update & Reapply")
                  : tx("Submit Partner Application")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
