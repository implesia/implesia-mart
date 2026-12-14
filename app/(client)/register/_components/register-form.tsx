"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { StoreTurnstile } from "@/app/s/[slug]/_components/store-turnstile";
import { MaterialIcon } from "../../_components/common/material-icon";
import { useCustomerAuth } from "../../_providers/customer-auth-provider";
import {
  isDropshipperApplyNext,
  resolveSignupDestination,
  type SignupIntent,
} from "@/lib/dropshipper-storefront/nav-injection";
import { useI18n } from "@/lib/i18n/provider";
import { MartApiError } from "@/lib/mart-api/products";
import {
  shouldWaitForTurnstileToken,
  waitForTurnstileToken,
} from "@/lib/turnstile";

const BD_PHONE_REGEX = /^(?:\+?880|880)?01[3-9]\d{8}$/;

type RegisterFormProps = {
  /** Read on the server at request time via `readTurnstileSiteKey()` so Worker runtime env works. */
  turnstileSiteKey?: string;
};

function RegisterFormInner({ turnstileSiteKey = "" }: RegisterFormProps) {
  const siteKey = turnstileSiteKey.trim();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next");
  const initialIntent: SignupIntent =
    searchParams.get("intent") === "dropshipper" ||
    isDropshipperApplyNext(rawNext)
      ? "dropshipper"
      : "buyer";

  const { register, isAuthenticated, isLoading } = useCustomerAuth();
  const { t, errorText, tx, locale } = useI18n();
  const isBn = locale !== "en";

  const [intent, setIntent] = useState<SignupIntent>(initialIntent);
  const nextUrl = resolveSignupDestination(intent, rawNext);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [passwordError, setPasswordError] = useState("");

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

  // Redirect if already logged in
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace(nextUrl);
    }
  }, [isLoading, isAuthenticated, router, nextUrl]);

  function validatePhone(val: string): boolean {
    const cleaned = val.replace(/[\s\-\(\)\.]/g, "");
    if (!cleaned) {
      setPhoneError(t("auth.phoneRequired"));
      return false;
    }
    if (!BD_PHONE_REGEX.test(cleaned)) {
      setPhoneError(t("auth.phoneInvalid"));
      return false;
    }
    setPhoneError("");
    return true;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (!fullName.trim()) {
      setError(t("auth.nameRequired"));
      return;
    }

    if (!validatePhone(phone)) {
      return;
    }

    if (intent === "dropshipper" && !email.trim()) {
      setError(
        isBn
          ? "ড্রপশিপার আবেদন করতে ইমেইল ঠিকানা আবশ্যক।"
          : "An email address is required for dropshipper signup.",
      );
      return;
    }

    if (password.length < 6) {
      setPasswordError(t("auth.passwordShort"));
      return;
    }

    if (password !== confirmPassword) {
      setPasswordError(t("auth.passwordMismatch"));
      return;
    }

    setPasswordError("");
    setBusy(true);
    setError("");

    try {
      let token = turnstileTokenRef.current;
      if (shouldWaitForTurnstileToken(siteKey, token)) {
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
      await register({
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        password,
        turnstileToken: token || undefined,
      });
      router.push(nextUrl);
      router.refresh();
    } catch (err) {
      setBusy(false);
      turnstileResetRef.current?.();
      if (err instanceof MartApiError) {
        setError(errorText(err.code, err.message));
      } else {
        setError(t("auth.registerFailed"));
      }
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-neutral-200/90 bg-white p-6 shadow-sm sm:p-8 dark:border-white/10 dark:bg-[#141c1b]">
      {/* Header */}
      <div className="text-center">
        <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400 dark:ring-emerald-800/60">
          <MaterialIcon name="person_add" className="text-[26px]" />
        </div>
        <h1 className="text-xl font-bold tracking-tight text-neutral-950 sm:text-2xl dark:text-white">
          {t("auth.registerTitle")}
        </h1>
        <p className="mt-1 text-xs text-neutral-500 sm:text-sm dark:text-neutral-400">
          {t("auth.registerSubtitle")}
        </p>
      </div>

      {/* Phase 5B: Two-Path Intent Switcher */}
      <div
        role="group"
        aria-label={isBn ? "অ্যাকাউন্টের ধরন" : "Account purpose"}
        className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-neutral-100 p-1 dark:bg-white/5"
      >
        <button
          type="button"
          onClick={() => setIntent("buyer")}
          className={`rounded-lg px-2.5 py-2 text-xs font-bold transition ${
            intent === "buyer"
              ? "bg-white text-neutral-950 shadow-xs dark:bg-neutral-800 dark:text-white"
              : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400"
          }`}
        >
          {isBn ? "আমি কিনতে চাই" : "I want to buy"}
        </button>
        <button
          type="button"
          onClick={() => setIntent("dropshipper")}
          className={`rounded-lg px-2.5 py-2 text-xs font-bold transition ${
            intent === "dropshipper"
              ? "bg-[#0b5e56] text-white shadow-xs"
              : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400"
          }`}
        >
          {isBn ? "আমি ড্রপশিপার হতে চাই" : "I want to dropship"}
        </button>
      </div>

      {intent === "dropshipper" ? (
        <div className="mt-3 rounded-xl border border-[#2bc0b5]/50 bg-[#d6f7f5]/40 px-3.5 py-2.5 text-xs text-[#0b5e56]">
          {isBn
            ? "অ্যাকাউন্ট তৈরির পর সরাসরি ড্রপশিপার আবেদন ফর্মে চলে যাবেন (ইমেইল আবশ্যক)।"
            : "After signup, you will continue directly to the dropshipper application form (email required)."}
        </div>
      ) : null}

      {/* Error Alert */}
      {error ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700 ring-1 ring-rose-200/70 dark:bg-rose-950/40 dark:text-rose-300 dark:ring-rose-800/60"
        >
          <MaterialIcon name="error" className="mt-0.5 text-[18px] shrink-0" />
          <span className="leading-relaxed">{error}</span>
        </div>
      ) : null}

      {/* Form */}
      <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
        {/* Full Name */}
        <div>
          <label
            htmlFor="reg-name"
            className="mb-1.5 block text-xs font-semibold text-neutral-800 dark:text-neutral-200"
          >
            {t("auth.fullName")} <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-neutral-400">
              <MaterialIcon name="badge" className="text-[18px]" />
            </span>
            <input
              id="reg-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={tx("e.g. মোঃ সাকিব হাসান")}
              required
              autoFocus
              className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50/50 pr-3.5 pl-9 text-sm text-neutral-900 shadow-2xs outline-none transition placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-100 dark:border-white/15 dark:bg-white/5 dark:text-white dark:focus:border-emerald-400 dark:focus:ring-emerald-950/50"
            />
          </div>
        </div>

        {/* Phone Number */}
        <div>
          <label
            htmlFor="reg-phone"
            className="mb-1.5 block text-xs font-semibold text-neutral-800 dark:text-neutral-200"
          >
            {t("auth.phone")} <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-neutral-400">
              <MaterialIcon name="call" className="text-[18px]" />
            </span>
            <input
              id="reg-phone"
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (phoneError) setPhoneError("");
              }}
              onBlur={(e) => validatePhone(e.target.value)}
              placeholder="01712345678"
              required
              autoComplete="tel"
              className={`h-11 w-full rounded-xl border bg-neutral-50/50 pr-3.5 pl-9 text-sm text-neutral-900 shadow-2xs outline-none transition placeholder:text-neutral-400 focus:bg-white focus:ring-2 ${
                phoneError
                  ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100 dark:border-rose-500"
                  : "border-neutral-200 focus:border-emerald-600 focus:ring-emerald-100 dark:border-white/15 dark:bg-white/5 dark:text-white dark:focus:border-emerald-400"
              }`}
            />
          </div>
          {phoneError ? (
            <p className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
              {phoneError}
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-neutral-400">
              {tx("সরাসরি ১১ ডিজিটের ফোন নম্বর (013, 014, 017, 018, 019 ইত্যাদি)")}
            </p>
          )}
        </div>

        {/* Email (Recommended) */}
        <div>
          <label
            htmlFor="reg-email"
            className="mb-1.5 flex items-center justify-between text-xs font-semibold text-neutral-800 dark:text-neutral-200"
          >
            <span>{t("auth.email")}</span>
            <span className="font-medium text-emerald-700 text-[11px] dark:text-emerald-400">
              {tx("সুপারিশকৃত")}
            </span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-neutral-400">
              <MaterialIcon name="mail" className="text-[18px]" />
            </span>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={tx("name@example.com")}
              autoComplete="email"
              className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50/50 pr-3.5 pl-9 text-sm text-neutral-900 shadow-2xs outline-none transition placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-100 dark:border-white/15 dark:bg-white/5 dark:text-white dark:focus:border-emerald-400 dark:focus:ring-emerald-950/50"
            />
          </div>
          <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
            {tx("ইমেইল যুক্ত রাখলে পাসওয়ার্ড ভুলে গেলে নিজেই রিসেট করতে পারবেন।")}
          </p>
        </div>

        {/* Password */}
        <div>
          <label
            htmlFor="reg-password"
            className="mb-1.5 block text-xs font-semibold text-neutral-800 dark:text-neutral-200"
          >
            {t("auth.password")} <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-neutral-400">
              <MaterialIcon name="lock" className="text-[18px]" />
            </span>
            <input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (passwordError) setPasswordError("");
              }}
              placeholder={tx("কমপক্ষে ৬ অক্ষর (Min 6 characters)")}
              required
              autoComplete="new-password"
              className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50/50 pr-10 pl-9 text-sm text-neutral-900 shadow-2xs outline-none transition placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-100 dark:border-white/15 dark:bg-white/5 dark:text-white dark:focus:border-emerald-400 dark:focus:ring-emerald-950/50"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              title={showPassword ? "Hide password" : "Show password"}
            >
              <MaterialIcon
                name={showPassword ? "visibility_off" : "visibility"}
                className="text-[18px]"
              />
            </button>
          </div>
        </div>

        {/* Confirm Password */}
        <div>
          <label
            htmlFor="reg-confirm-password"
            className="mb-1.5 block text-xs font-semibold text-neutral-800 dark:text-neutral-200"
          >
            {t("auth.confirmPassword")} <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-neutral-400">
              <MaterialIcon name="lock_reset" className="text-[18px]" />
            </span>
            <input
              id="reg-confirm-password"
              type={showConfirm ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (passwordError) setPasswordError("");
              }}
              placeholder={tx("পুনরায় পাসওয়ার্ডটি লিখুন")}
              required
              autoComplete="new-password"
              className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50/50 pr-10 pl-9 text-sm text-neutral-900 shadow-2xs outline-none transition placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-100 dark:border-white/15 dark:bg-white/5 dark:text-white dark:focus:border-emerald-400 dark:focus:ring-emerald-950/50"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              title={showConfirm ? "Hide password" : "Show password"}
            >
              <MaterialIcon
                name={showConfirm ? "visibility_off" : "visibility"}
                className="text-[18px]"
              />
            </button>
          </div>
          {passwordError ? (
            <p className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
              {passwordError}
            </p>
          ) : null}
        </div>

        {siteKey ? (
          <StoreTurnstile
            siteKey={siteKey}
            onToken={handleTurnstileToken}
            bindReset={bindTurnstileReset}
          />
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 font-semibold text-sm text-white shadow-sm transition hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 disabled:bg-neutral-300 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:disabled:bg-neutral-700"
        >
          {busy ? (
            <>
              <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white dark:border-neutral-900/30 dark:border-t-neutral-900" />
              <span>{t("auth.registering")}</span>
            </>
          ) : (
            <span>{t("auth.register")}</span>
          )}
        </button>
      </form>

      {/* Switch to Login */}
      <div className="mt-6 border-t border-neutral-100 pt-5 text-center text-xs text-neutral-600 dark:border-white/10 dark:text-neutral-400">
        <span>{t("auth.haveAccount")} </span>
        <Link
          href={`/login${nextUrl !== "/dashboard" ? `?next=${encodeURIComponent(nextUrl)}` : ""}`}
          className="font-bold text-emerald-700 hover:underline dark:text-emerald-400"
        >
          {t("auth.signIn")}
        </Link>
      </div>
    </div>
  );
}

export function RegisterForm({ turnstileSiteKey = "" }: RegisterFormProps) {
  const { tx } = useI18n();
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md rounded-2xl border border-neutral-200/90 bg-white p-8 text-center text-sm text-neutral-500 shadow-sm dark:border-white/10 dark:bg-[#141c1b]">
          {tx("Loading...")}
        </div>
      }
    >
      <RegisterFormInner turnstileSiteKey={turnstileSiteKey} />
    </Suspense>
  );
}
