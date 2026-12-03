"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";

import { Container } from "../_components/common/container";
import { MaterialIcon } from "../_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import {
  resetCustomerPassword,
  validateResetPasswordToken,
} from "@/lib/mart-api/customer";
import { MartApiError } from "@/lib/mart-api/products";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = (searchParams.get("token") ?? "").trim();
  const { t, tx, errorText } = useI18n();

  const [checking, setChecking] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function check() {
      if (!token) {
        setTokenValid(false);
        setChecking(false);
        return;
      }
      setChecking(true);
      const res = await validateResetPasswordToken(token);
      if (!active) return;
      setTokenValid(res.valid);
      setChecking(false);
    }
    void check();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (newPassword.length < 6) {
      setError(t("auth.passwordShort"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t("auth.passwordMismatch"));
      return;
    }

    setBusy(true);
    setError("");
    try {
      await resetCustomerPassword(token, newPassword);
      setDone(true);
    } catch (err) {
      if (err instanceof MartApiError) {
        setError(errorText(err.code, err.message));
        if (err.code === "invalid_or_expired_token") {
          setTokenValid(false);
        }
      } else {
        setError(tx("পাসওয়ার্ড পরিবর্তন করা যায়নি। আবার চেষ্টা করুন।"));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-neutral-200/90 bg-white p-6 shadow-sm sm:p-8 dark:border-white/10 dark:bg-[#141c1b]">
      <div className="text-center">
        <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400 dark:ring-emerald-800/60">
          <MaterialIcon name="password" className="text-[26px]" />
        </div>
        <h1 className="text-xl font-bold tracking-tight text-neutral-950 sm:text-2xl dark:text-white">
          {tx("নতুন পাসওয়ার্ড সেট করুন")}
        </h1>
      </div>

      {checking ? (
        <div className="mt-6 flex items-center justify-center gap-2 py-6 text-sm text-neutral-500 dark:text-neutral-400">
          <span className="size-4 animate-spin rounded-full border-2 border-neutral-300 border-t-emerald-600" />
          <span>{tx("রিসেট লিংক যাচাই করা হচ্ছে...")}</span>
        </div>
      ) : done ? (
        <div className="mt-6 space-y-4">
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-4 text-xs leading-relaxed text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-100"
          >
            <p className="font-bold">
              {tx("পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!")}
            </p>
            <p className="mt-1">
              {tx(
                "নিরাপত্তার জন্য আপনার আগের সব সেশন লগআউট করা হয়েছে। এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।",
              )}
            </p>
          </div>
          <Link
            href="/login"
            className="flex h-11 w-full items-center justify-center rounded-xl bg-neutral-950 text-sm font-semibold text-white shadow-sm transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
          >
            {tx("নতুন পাসওয়ার্ড দিয়ে লগইন করুন")}
          </Link>
        </div>
      ) : !tokenValid ? (
        <div className="mt-6 space-y-4">
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <p className="font-bold">
              {tx("রিসেট লিংকটি অবৈধ বা মেয়াদোত্তীর্ণ")}
            </p>
            <p className="mt-1">
              {tx("এই লিংকটি ইতিমধ্যে ব্যবহৃত হয়েছে অথবা মেয়াদ শেষ হয়ে গেছে। নতুন করে রিসেট লিংক নিন।")}
            </p>
          </div>
          <Link
            href="/forgot-password"
            className="flex h-11 w-full items-center justify-center rounded-xl bg-neutral-950 text-sm font-semibold text-white shadow-sm transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
          >
            {tx("নতুন রিসেট লিংক নিন")}
          </Link>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700 ring-1 ring-rose-200/70 dark:bg-rose-950/40 dark:text-rose-300 dark:ring-rose-800/60"
            >
              <MaterialIcon name="error" className="mt-0.5 shrink-0 text-[18px]" />
              <span className="leading-relaxed">{error}</span>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="reset-new-password"
              className="mb-1.5 block text-xs font-semibold text-neutral-800 dark:text-neutral-200"
            >
              {tx("নতুন পাসওয়ার্ড")}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-neutral-400">
                <MaterialIcon name="lock" className="text-[18px]" />
              </span>
              <input
                id="reset-new-password"
                type={showPassword ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={6}
                maxLength={72}
                autoComplete="new-password"
                className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50/50 pr-10 pl-9 text-sm text-neutral-900 shadow-2xs outline-none transition placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-100 dark:border-white/15 dark:bg-white/5 dark:text-white dark:focus:border-emerald-400"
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
            <p className="mt-1 text-[11px] text-neutral-400">
              {tx("কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।")}
            </p>
          </div>

          <div>
            <label
              htmlFor="reset-confirm-password"
              className="mb-1.5 block text-xs font-semibold text-neutral-800 dark:text-neutral-200"
            >
              {tx("পাসওয়ার্ড নিশ্চিত করুন")}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-neutral-400">
                <MaterialIcon name="lock" className="text-[18px]" />
              </span>
              <input
                id="reset-confirm-password"
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={6}
                maxLength={72}
                autoComplete="new-password"
                className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50/50 pr-3.5 pl-9 text-sm text-neutral-900 shadow-2xs outline-none transition placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-100 dark:border-white/15 dark:bg-white/5 dark:text-white dark:focus:border-emerald-400"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 text-sm font-semibold text-white shadow-sm transition hover:bg-neutral-800 disabled:bg-neutral-300 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:disabled:bg-neutral-700"
          >
            {busy ? (
              <>
                <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white dark:border-neutral-900/30 dark:border-t-neutral-900" />
                <span>{tx("আপডেট হচ্ছে...")}</span>
              </>
            ) : (
              <span>{tx("নতুন পাসওয়ার্ড সংরক্ষণ করুন")}</span>
            )}
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  const { tx } = useI18n();
  return (
    <main className="flex min-h-[75vh] w-full items-center justify-center bg-[#f8f9fa] px-4 py-12 dark:bg-[#0e1514]">
      <Container className="flex justify-center">
        <Suspense
          fallback={
            <div className="w-full max-w-md rounded-2xl border border-neutral-200/90 bg-white p-8 text-center text-sm text-neutral-500 shadow-sm dark:border-white/10 dark:bg-[#141c1b]">
              {tx("Loading...")}
            </div>
          }
        >
          <ResetPasswordForm />
        </Suspense>
      </Container>
    </main>
  );
}
