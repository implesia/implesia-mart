"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useCustomerAuth } from "@/app/(client)/_providers/customer-auth-provider";
import { StoreTurnstile } from "@/app/s/[slug]/_components/store-turnstile";
import { previewShopSlug } from "@/lib/dropshipper/helpers";
import {
  NID_CLEAR_PHOTO_BN,
  NID_CLEAR_PHOTO_EN,
  NID_IMAGE_ACCEPT,
  buildNidCheckSubmission,
  emptyNidOcrCapture,
  nidOcrProgressLabel,
  nidReuploadLabel,
  typedNidErrorMessage,
  validateNidImageFile,
  validateTypedNid,
  withNidOcrSide,
  type NidCheckSubmission,
  type NidOcrCapture,
} from "@/lib/dropshipper/nid-check";
import { recognizeNidImage } from "@/lib/dropshipper/nid-ocr";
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
import {
  DROPSHIPPER_STATUS_REALTIME_EVENTS,
  isDropshipperStatusRealtimeEvent,
  resolveApplyFormSubmit,
  validateDropshipperPayoutStep,
} from "@/lib/dropshipper/ux-helpers";
import { useI18n } from "@/lib/i18n/provider";
import { useDebouncedRealtimeRefresh } from "@/lib/realtime/use-realtime";
import { shouldWaitForTurnstileToken, waitForTurnstileToken } from "@/lib/turnstile";

const APPLY_DRAFT_KEY = "im_dropshipper_apply_draft_v1";

export function DropshipperApplyForm({
  turnstileSiteKey = "",
}: {
  turnstileSiteKey?: string;
}) {
  const { tx, errorText, locale } = useI18n();
  const isBn = locale !== "en";
  const router = useRouter();
  const {
    isAuthenticated,
    isLoading: authLoading,
    customer,
    dropshipperStatus,
    refreshSession,
  } = useCustomerAuth();

  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draftRestored, setDraftRestored] = useState(false);
  const [profile, setProfile] = useState<DropshipperProfile | null>(null);
  const [settings, setSettings] = useState<DropshippingSettingsSummary | null>(null);

  const turnstileTokenRef = useRef("");
  const turnstileResetRef = useRef<(() => void) | null>(null);
  const turnstileWaitersRef = useRef<Array<(token: string) => void>>([]);

  const handleTurnstileToken = useCallback((token: string) => {
    turnstileTokenRef.current = token;
    if (token && turnstileWaitersRef.current.length > 0) {
      const pending = turnstileWaitersRef.current.splice(0);
      for (const resolve of pending) resolve(token);
    }
  }, []);

  const bindTurnstileReset = useCallback((reset: (() => void) | null) => {
    turnstileResetRef.current = reset;
  }, []);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Form state
  const [shopName, setShopName] = useState("");
  const [shopPhone, setShopPhone] = useState("");
  const [applicantEmail, setApplicantEmail] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [shopLogoUrl, setShopLogoUrl] = useState<string | null>(null);
  const [shopLogoPreview, setShopLogoPreview] = useState<string | null>(null);
  const [businessUrl, setBusinessUrl] = useState("");
  const [shopAddress, setShopAddress] = useState("");

  const [nidNumber, setNidNumber] = useState("");
  const [nidFrontToken, setNidFrontToken] = useState<string | null>(null);
  const [nidFrontPreview, setNidFrontPreview] = useState<string | null>(null);
  const [nidBackToken, setNidBackToken] = useState<string | null>(null);
  const [nidBackPreview, setNidBackPreview] = useState<string | null>(null);
  const [nidCheck, setNidCheck] = useState<NidCheckSubmission | null>(null);
  const [nidOcrRunning, setNidOcrRunning] = useState(false);
  const [nidOcrProgress, setNidOcrProgress] = useState(0);
  const nidFrontInputRef = useRef<HTMLInputElement>(null);
  const nidNumberRef = useRef("");
  const nidOcrCaptureRef = useRef<NidOcrCapture>(emptyNidOcrCapture());
  const nidOcrPendingRef = useRef<Promise<void>[]>([]);

  useEffect(() => {
    nidNumberRef.current = nidNumber;
  }, [nidNumber]);

  const [payoutMethod, setPayoutMethod] = useState<PayoutMethod | "">("");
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
    if (!authLoading && isAuthenticated && dropshipperStatus === "approved") {
      router.replace("/dropshipper");
    }
  }, [authLoading, dropshipperStatus, isAuthenticated, router]);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      router.replace("/login?next=/dropshipper/apply");
      return;
    }
    if (dropshipperStatus === "approved") {
      router.replace("/dropshipper");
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
          void refreshSession();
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
        } else {
          // Restore saved draft from localStorage if present
          let restored = false;
          try {
            const raw = window.localStorage.getItem(APPLY_DRAFT_KEY);
            if (raw) {
              const d = JSON.parse(raw) as Record<string, string>;
              if (d.shopName) setShopName(d.shopName);
              if (d.shopPhone) setShopPhone(d.shopPhone);
              if (d.applicantEmail) setApplicantEmail(d.applicantEmail);
              if (d.businessUrl) setBusinessUrl(d.businessUrl);
              if (d.shopAddress) setShopAddress(d.shopAddress);
              if (d.nidNumber) setNidNumber(d.nidNumber);
              if (
                d.payoutMethod === "bkash" ||
                d.payoutMethod === "nagad" ||
                d.payoutMethod === "rocket" ||
                d.payoutMethod === "bank"
              ) {
                setPayoutMethod(d.payoutMethod);
              }
              if (d.payoutAccountNumber) setPayoutAccountNumber(d.payoutAccountNumber);
              if (d.payoutAccountName) setPayoutAccountName(d.payoutAccountName);
              if (d.bankName) setBankName(d.bankName);
              if (d.bankBranch) setBankBranch(d.bankBranch);
              restored = Boolean(d.shopName || d.nidNumber || d.payoutAccountNumber);
            }
          } catch {
            /* ignore draft parse errors */
          }
          if (restored) {
            setDraftRestored(true);
          }
          if (customer) {
            setShopPhone((prev) => prev || customer.phone || "");
            setPayoutAccountName((prev) => prev || customer.fullName || "");
          }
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
  }, [authLoading, customer, dropshipperStatus, errorText, isAuthenticated, refreshSession, router, tx]);

  // Realtime sync: notify applicant immediately on approval or rejection (no reload required)
  const syncStatusRealtime = useCallback(() => {
    void getDropshipperMe()
      .then((res) => {
        setSettings(res.settings);
        setProfile(res.profile);
        if (res.profile?.status === "approved") {
          void refreshSession();
          router.replace("/dropshipper");
        }
      })
      .catch(() => undefined);
  }, [refreshSession, router]);

  useDebouncedRealtimeRefresh(
    "customer",
    DROPSHIPPER_STATUS_REALTIME_EVENTS,
    syncStatusRealtime,
    {
      enabled: isAuthenticated && !authLoading,
      delayMs: 200,
      filter: isDropshipperStatusRealtimeEvent,
    },
  );

  // Auto-save text draft locally (never stores NID photos/tokens)
  useEffect(() => {
    if (loading || profile?.status === "pending" || profile?.status === "approved") return;
    try {
      window.localStorage.setItem(
        APPLY_DRAFT_KEY,
        JSON.stringify({
          shopName,
          shopPhone,
          applicantEmail,
          businessUrl,
          shopAddress,
          nidNumber,
          payoutMethod,
          payoutAccountNumber,
          payoutAccountName,
          bankName,
          bankBranch,
        }),
      );
    } catch {
      /* ignore quota/private-mode errors */
    }
  }, [
    loading,
    profile?.status,
    shopName,
    shopPhone,
    applicantEmail,
    businessUrl,
    shopAddress,
    nidNumber,
    payoutMethod,
    payoutAccountNumber,
    payoutAccountName,
    bankName,
    bankBranch,
  ]);

  function handleNextStep() {
    setError("");
    if (step === 1) {
      if (shopName.trim().length < 2) {
        setError(isBn ? "শপের নাম লিখুন (কমপক্ষে ২ অক্ষর)।" : "Please enter your shop name.");
        return;
      }
      if (shopPhone.trim().length < 6) {
        setError(isBn ? "সঠিক ফোন নম্বর দিন।" : "Please enter a valid shop phone number.");
        return;
      }
      const cleanedEmail = applicantEmail.trim().toLowerCase();
      if (!cleanedEmail || !cleanedEmail.includes("@")) {
        setError(tx("ড্রপশিপার আবেদন করতে একটি বৈধ ইমেইল ঠিকানা আবশ্যক।"));
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (validateTypedNid(nidNumber)) {
        setError(typedNidErrorMessage(isBn ? "bn" : "en"));
        return;
      }
      setStep(3);
    }
  }

  function publishNidCheck(typed = nidNumberRef.current) {
    setNidCheck(buildNidCheckSubmission(nidOcrCaptureRef.current, typed));
  }

  function trackNidOcr(task: Promise<void>) {
    nidOcrPendingRef.current.push(task);
    setNidOcrRunning(true);
    void task.finally(() => {
      nidOcrPendingRef.current = nidOcrPendingRef.current.filter((item) => item !== task);
      if (nidOcrPendingRef.current.length === 0) {
        setNidOcrRunning(false);
        setNidOcrProgress(0);
      }
    });
  }

  async function waitForNidOcr() {
    const pending = nidOcrPendingRef.current.slice();
    if (pending.length === 0) return;
    await Promise.all(pending);
  }

  async function handleUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    field: "shop_logo" | "nid_front" | "nid_back",
  ) {
    const input = e.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const nidSide = field === "nid_front" ? "front" : field === "nid_back" ? "back" : null;
    if (nidSide) {
      const guard = validateNidImageFile(file);
      if (guard) {
        setError(errorText(guard));
        return;
      }
    }
    setUploadingField(field);
    setError("");
    const work = (async () => {
      const ocrPromise = nidSide
        ? recognizeNidImage(file, {
            onProgress: (progress) => setNidOcrProgress(progress),
          })
        : null;
      let uploaded = false;
      try {
        const res = await uploadDropshipperMedia(file, field);
        uploaded = true;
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
        setUploadingField((current) => (current === field ? null : current));
      }
      if (ocrPromise && nidSide) {
        const ocr = await ocrPromise;
        if (uploaded) {
          nidOcrCaptureRef.current = withNidOcrSide(
            nidOcrCaptureRef.current,
            nidSide,
            ocr,
            new Date().toISOString(),
          );
          publishNidCheck();
        }
      }
    })();
    if (nidSide) trackNidOcr(work);
    else void work;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const submitDecision = resolveApplyFormSubmit(step);
    if (!submitDecision.allowSubmit) {
      handleNextStep();
      return;
    }
    const cleanedEmail = applicantEmail.trim().toLowerCase();
    if (!cleanedEmail || !cleanedEmail.includes("@")) {
      setError(tx("ড্রপশিপার আবেদন করতে একটি বৈধ ইমেইল ঠিকানা আবশ্যক।"));
      setStep(1);
      return;
    }
    if (validateTypedNid(nidNumberRef.current)) {
      setError(typedNidErrorMessage(isBn ? "bn" : "en"));
      setStep(2);
      return;
    }
    const payoutErr = validateDropshipperPayoutStep({
      payoutMethod,
      payoutAccountNumber,
      payoutAccountName,
      bankName,
      locale: isBn ? "bn" : "en",
    });
    if (payoutErr) {
      setError(payoutErr);
      setStep(3);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      let token = turnstileTokenRef.current;
      if (shouldWaitForTurnstileToken(turnstileSiteKey, token)) {
        token = await waitForTurnstileToken(
          () => turnstileTokenRef.current,
          (cb) => {
            turnstileWaitersRef.current.push(cb);
            return () => {
              const idx = turnstileWaitersRef.current.indexOf(cb);
              if (idx >= 0) turnstileWaitersRef.current.splice(idx, 1);
            };
          },
        );
      }
      await waitForNidOcr();
      const created = await applyDropshipper({
        shopName: shopName.trim(),
        shopPhone: shopPhone.trim(),
        email: cleanedEmail,
        contactEmail: contactEmail.trim() || undefined,
        shopSlug: previewShopSlug(shopName),
        shopLogoUrl: shopLogoUrl ?? undefined,
        businessUrl: businessUrl.trim(),
        shopAddress: shopAddress.trim(),
        nidNumber: nidNumberRef.current.trim(),
        nidFrontToken: nidFrontToken ?? undefined,
        nidBackToken: nidBackToken ?? undefined,
        nidCheck: buildNidCheckSubmission(nidOcrCaptureRef.current, nidNumberRef.current),
        payoutMethod: payoutMethod as PayoutMethod,
        payoutAccountNumber: payoutAccountNumber.trim(),
        payoutAccountName: payoutAccountName.trim(),
        bankName: payoutMethod === "bank" ? bankName.trim() : null,
        bankBranch: payoutMethod === "bank" ? bankBranch.trim() : null,
        turnstileToken: token || undefined,
      });
      try {
        window.localStorage.removeItem(APPLY_DRAFT_KEY);
      } catch {
        /* ignore */
      }
      setProfile(created);
    } catch (err) {
      turnstileResetRef.current?.();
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

  if (dropshipperStatus === "approved" || profile?.status === "approved") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-50 p-6">
        <div className="text-sm font-medium text-neutral-500">
          {tx("Redirecting to your Partner Portal...")}
        </div>
      </div>
    );
  }

  const reviewTimeText = isBn
    ? settings?.approvalReviewTimeBn || "২৪–৪৮ ঘণ্টার মধ্যে অ্যাডমিন যাচাই"
    : settings?.approvalReviewTimeEn || "Admin review within 24–48 hours";

  // Pending review view
  if (profile?.status === "pending") {
    return (
      <div className="min-h-screen bg-neutral-50 px-4 py-12">
        <div className="mx-auto max-w-xl rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8 shadow-sm text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
            <MaterialIcon name="hourglass_top" className="text-[28px]" />
          </div>
          <h1 className="text-xl font-bold text-neutral-900">{tx("Application Under Review")}</h1>
          <p className="text-sm text-neutral-600">
            {tx("Thank you for applying to the Implesia Mart Dropshipping Partner Program! Our team is verifying your KYC details for")}{" "}
            <span className="font-semibold text-neutral-900">{profile.shopName}</span>.
          </p>

          {/* Review Time Pill */}
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-1.5 text-xs font-bold text-amber-900">
            <MaterialIcon name="schedule" className="text-[16px]" />
            {reviewTimeText}
          </div>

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

          {/* Next Steps */}
          <div className="rounded-xl border border-[#2bc0b5]/40 bg-[#d6f7f5]/30 p-4 text-left text-xs space-y-2">
            <p className="font-bold text-[#0b5e56]">
              {isBn ? "এরপর কী হবে?" : "What happens next?"}
            </p>
            <ol className="list-decimal space-y-1 pl-4 text-neutral-700">
              <li>
                {isBn
                  ? `আমাদের টিম আপনার NID ও পেআউট তথ্য যাচাই করবে (${reviewTimeText})।`
                  : `Our team verifies your NID and payout details (${reviewTimeText}).`}
              </li>
              <li>
                {isBn
                  ? "অনুমোদন হলেই নোটিফিকেশন পাবেন এবং আপনার পার্টনার পোর্টাল চালু হয়ে যাবে।"
                  : "Once approved, you will receive a notification and your partner portal unlocks."}
              </li>
              <li>
                {isBn
                  ? "এরপর ক্যাটালগ থেকে প্রোডাক্ট যোগ করে নিজের স্টোর লাইভ করতে পারবেন।"
                  : "Then add products from the catalog, set your prices, and launch your store."}
              </li>
            </ol>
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
              className="rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094c45]"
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
            ) : (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                <MaterialIcon name="info" className="text-[14px] text-[#0b5e56]" />
                {tx("Starts on Starter (Free) by default — you can upgrade to Growth or Business from Billing after approval.")}
              </div>
            )}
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

        {draftRestored ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
            {isBn
              ? "আপনার আগের সংরক্ষিত ড্রাফট লোড করা হয়েছে।"
              : "Your saved application draft has been restored."}
          </div>
        ) : null}

        {/* Phase 5B: 3-Step Progress Bar */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-neutral-700">
            <span>
              {isBn ? `ধাপ ${step} / 3` : `Step ${step} of 3`}
            </span>
            <span className="text-[11px] font-medium text-neutral-500">
              {isBn ? "ড্রাফট স্বয়ংক্রিয়ভাবে সংরক্ষিত হয়" : "Draft auto-saved"}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
            <div
              className="h-full rounded-full bg-[#0b5e56] transition-all duration-300"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
            {(
              [
                { n: 1 as const, label: isBn ? "১. শপ ও ইমেইল" : "1. Shop & Email" },
                { n: 2 as const, label: isBn ? "২. NID যাচাই" : "2. NID KYC" },
                { n: 3 as const, label: isBn ? "৩. পেআউট" : "3. Payout" },
              ] as const
            ).map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => {
                  if (s.n < step) setStep(s.n);
                }}
                className={`rounded-lg px-2 py-1.5 text-center font-semibold transition ${
                  step === s.n
                    ? "bg-[#d6f7f5] text-[#0b5e56]"
                    : s.n < step
                      ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      : "bg-neutral-50 text-neutral-400"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Section 1: Shop Identity */}
          <section
            className={
              step === 1
                ? "rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs space-y-4"
                : "hidden"
            }
          >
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
                  readOnly={Boolean(customer?.email)}
                  value={applicantEmail}
                  onChange={(e) => {
                    if (!customer?.email) setApplicantEmail(e.target.value);
                  }}
                  className={
                    customer?.email
                      ? "w-full cursor-not-allowed rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-neutral-600"
                      : "w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  }
                  placeholder="partner@example.com"
                />
                <p className="mt-1 text-[11px] text-neutral-500">
                  {customer?.email
                    ? tx("লগইন ইমেইল এখান থেকে পরিবর্তন করা যাবে না। অ্যাকাউন্ট সেটিংস থেকে পরিবর্তন করুন।")
                    : tx("পাসওয়ার্ড রিসেট ও গুরুত্বপূর্ণ পার্টনার নোটিফিকেশনের জন্য ইমেইল আবশ্যক।")}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("Business Contact Email (Optional)")}
                </label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder="shop-support@example.com"
                />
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
          <section
            className={
              step === 2
                ? "rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs space-y-4"
                : "hidden"
            }
          >
            <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0b5e56] text-xs font-bold text-white">
                2
              </span>
              <div>
                <h2 className="text-sm font-bold text-neutral-900">{tx("KYC Verification")}</h2>
                <p className="text-xs text-neutral-500">
                  {tx("Your NID details are securely stored and visible only to verification staff.")}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#2bc0b5]/50 bg-[#d6f7f5]/35 p-3.5 text-xs text-neutral-700 space-y-1">
              <p className="font-bold text-[#0b5e56]">
                {isBn ? "কেন NID প্রয়োজন এবং কীভাবে সংরক্ষণ করা হয়?" : "Why is NID required & how is it protected?"}
              </p>
              <p className="leading-relaxed">
                {isBn
                  ? "ভুয়া COD অর্ডার প্রতিরোধ ও আপনার ওয়ালেট পেআউট সুরক্ষিত রাখতে একবার NID যাচাই করা হয়। আপনার NID ছবি সম্পূর্ণ প্রাইভেট স্টোরেজে রাখা হয় — কোনো পাবলিক লিংকে কখনোই প্রকাশ করা হয় না।"
                  : "One-time NID verification protects payouts and prevents fraudulent COD abuse. Your NID photos are stored in private non-public storage and are accessible only to authorized verification staff via short-lived signed links."}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("NID Number *")}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={17}
                  value={nidNumber}
                  onChange={(e) => {
                    const next = e.target.value.replace(/\D/g, "").slice(0, 17);
                    nidNumberRef.current = next;
                    setNidNumber(next);
                    publishNidCheck(next);
                  }}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder={tx("10, 13, or 17 digit National ID number")}
                />
                {validateTypedNid(nidNumber) ? (
                  <p className="mt-1 text-xs font-medium text-rose-700">
                    {typedNidErrorMessage(isBn ? "bn" : "en")}
                  </p>
                ) : null}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-neutral-700">
                  {tx("NID Front Photo")}
                </label>
                <input
                  ref={nidFrontInputRef}
                  type="file"
                  accept={NID_IMAGE_ACCEPT}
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
                  accept={NID_IMAGE_ACCEPT}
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
              {nidOcrRunning ? (
                <p className="sm:col-span-2 text-xs font-medium text-[#0b5e56]" role="status">
                  {nidOcrProgressLabel(isBn ? "bn" : "en")}
                  {nidOcrProgress > 0 ? ` ${Math.round(nidOcrProgress * 100)}%` : ""}
                </p>
              ) : null}
              {nidCheck && nidCheck.status !== "passed" ? (
                <div
                  className="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-950"
                  role="status"
                >
                  <p className="font-semibold">{isBn ? NID_CLEAR_PHOTO_BN : NID_CLEAR_PHOTO_EN}</p>
                  <button
                    type="button"
                    onClick={() => nidFrontInputRef.current?.click()}
                    className="mt-2 inline-flex items-center rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
                  >
                    {nidReuploadLabel(isBn ? "bn" : "en")}
                  </button>
                </div>
              ) : null}
            </div>
          </section>

          {/* Section 3: Payout Account */}
          <section
            className={
              step === 3
                ? "rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs space-y-4"
                : "hidden"
            }
          >
            <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0b5e56] text-xs font-bold text-white">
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
                  required
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value as PayoutMethod | "")}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">{tx("Select payout method")}</option>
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

          {step === 3 && turnstileSiteKey ? (
            <StoreTurnstile
              siteKey={turnstileSiteKey}
              onToken={handleTurnstileToken}
              bindReset={bindTurnstileReset}
            />
          ) : null}

          <div className="flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                key="apply-prev-step"
                type="button"
                onClick={() => {
                  setError("");
                  setStep((prev) => (prev === 3 ? 2 : 1));
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-xs font-bold text-neutral-700 hover:bg-neutral-50"
              >
                <MaterialIcon name="arrow_back" className="text-[16px]" />
                {isBn ? "আগের ধাপ" : "Back"}
              </button>
            ) : (
              <span />
            )}

            {step < 3 ? (
              <button
                key="apply-next-step"
                type="button"
                disabled={uploadingField !== null}
                onClick={handleNextStep}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b5e56] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#094c45] disabled:opacity-50"
              >
                {isBn ? "পরবর্তী ধাপ" : "Next Step"}
                <MaterialIcon name="arrow_forward" className="text-[16px]" />
              </button>
            ) : (
              <button
                key="apply-submit"
                type="submit"
                disabled={submitting || uploadingField !== null}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0b5e56] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#094c45] disabled:opacity-50"
              >
                {submitting
                  ? tx("Submitting...")
                  : profile?.status === "rejected"
                    ? tx("Update & Reapply")
                    : tx("Submit Partner Application")}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
