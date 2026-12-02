"use client";

import Link from "next/link";
import { Suspense, useCallback, useRef, useState, type FormEvent } from "react";

import { Container } from "../_components/common/container";
import { MaterialIcon } from "../_components/common/material-icon";
import { StoreTurnstile } from "@/app/s/[slug]/_components/store-turnstile";
import { useI18n } from "@/lib/i18n/provider";
import { forgotCustomerPassword } from "@/lib/mart-api/customer";
import { MartApiError } from "@/lib/mart-api/products";

const TURNSTILE_SITE_KEY = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "").trim();

function ForgotPasswordForm() {
  const { tx, errorText } = useI18n();

  const [identifier, setIdentifier] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string>("");
  const turnstileResetRef = useRef<(() => void) | null>(null);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleTurnstileToken = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  const handleBindReset = useCallback((reset: (() => void) | null) => {
    turnstileResetRef.current = reset;
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const cleaned = identifier.trim();
    if (cleaned.length < 3) {
      setError(tx("আপনার মোবাইল নম্বর অথবা ইমেইল ঠিকানা লিখুন।"));
      return;
    }
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setError(tx("নিরাপত্তা যাচাই সম্পন্ন করুন।"));
      return;
    }

    setBusy(true);
    setError("");
    try {
      await forgotCustomerPassword(cleaned, turnstileToken || null);
      setSubmitted(true);
    } catch (err) {
      if (err instanceof MartApiError) {
        setError(errorText(err.code, err.message));
      } else {
        setError(tx("অনুরোধটি পাঠানো যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।"));
      }
      turnstileResetRef.current?.();
      setTurnstileToken("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-neutral-200/90 bg-white p-6 shadow-sm sm:p-8 dark:border-white/10 dark:bg-[#141c1b]">
      <div className="text-center">
        <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400 dark:ring-emerald-800/60">
          <MaterialIcon name="lock_reset" className="text-[26px]" />
        </div>
        <h1 className="text-xl font-bold tracking-tight text-neutral-950 sm:text-2xl dark:text-white">
          {tx("পাসওয়ার্ড রিসেট করুন")}
        </h1>
        <p className="mt-1 text-xs text-neutral-500 sm:text-sm dark:text-neutral-400">
          {tx("আপনার অ্যাকাউন্টের ইমেইল বা মোবাইল নম্বর লিখুন। ইমেইল যুক্ত থাকলে রিসেট লিংক পাঠানো হবে।")}
        </p>
      </div>

      {submitted ? (
        <div
          role="status"
          className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/90 p-4 text-sm text-emerald-950 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-100"
        >
          <div className="flex items-start gap-2.5">
            <MaterialIcon
              name="mark_email_read"
              className="mt-0.5 shrink-0 text-[20px] text-emerald-600 dark:text-emerald-400"
            />
            <div className="space-y-1.5 text-xs leading-relaxed">
              <p className="font-bold">
                {tx("রিসেট অনুরোধ গ্রহণ করা হয়েছে")}
              </p>
              <p>
                {tx(
                  "আপনার দেওয়া তথ্যের সাথে মিলে এমন অ্যাকাউন্টে ইমেইল যুক্ত থাকলে, আমরা একটি পাসওয়ার্ড রিসেট লিংক পাঠিয়েছি। ইনবক্স ও স্প্যাম ফোল্ডার দেখুন।",
                )}
              </p>
            </div>
          </div>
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
              htmlFor="forgot-identifier"
              className="mb-1.5 block text-xs font-semibold text-neutral-800 dark:text-neutral-200"
            >
              {tx("মোবাইল নম্বর অথবা ইমেইল")}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-neutral-400">
                <MaterialIcon name="mail" className="text-[18px]" />
              </span>
              <input
                id="forgot-identifier"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={tx("01712345678 or name@example.com")}
                required
                autoFocus
                autoComplete="username"
                className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50/50 pr-3.5 pl-9 text-sm text-neutral-900 shadow-2xs outline-none transition placeholder:text-neutral-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-100 dark:border-white/15 dark:bg-white/5 dark:text-white dark:focus:border-emerald-400 dark:focus:ring-emerald-950/50"
              />
            </div>
          </div>

          {TURNSTILE_SITE_KEY ? (
            <div className="pt-1">
              <StoreTurnstile
                siteKey={TURNSTILE_SITE_KEY}
                onToken={handleTurnstileToken}
                bindReset={handleBindReset}
              />
            </div>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 text-sm font-semibold text-white shadow-sm transition hover:bg-neutral-800 disabled:bg-neutral-300 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 dark:disabled:bg-neutral-700"
          >
            {busy ? (
              <>
                <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white dark:border-neutral-900/30 dark:border-t-neutral-900" />
                <span>{tx("পাঠানো হচ্ছে...")}</span>
              </>
            ) : (
              <span>{tx("রিসেট লিংক পাঠান")}</span>
            )}
          </button>
        </form>
      )}

      {/* Guidance for users without an email on file */}
      <div className="mt-5 rounded-xl border border-amber-200/80 bg-amber-50/80 p-3.5 text-xs text-amber-950 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200">
        <p className="font-semibold">
          {tx("অ্যাকাউন্টে ইমেইল যুক্ত করা নেই?")}
        </p>
        <p className="mt-1 leading-relaxed text-amber-900/90 dark:text-amber-200/90">
          {tx(
            "আপনার অ্যাকাউন্টে ইমেইল যুক্ত না থাকলে হোয়াটসঅ্যাপ বা ফোনে আমাদের সাপোর্ট টিমের সাথে যোগাযোগ করুন — যাচাই করে আমরা সাহায্য করব।",
          )}
        </p>
        <Link
          href="/contact-us"
          className="mt-2 inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline dark:text-emerald-400"
        >
          <MaterialIcon name="support_agent" className="text-[16px]" />
          <span>{tx("সাপোর্ট ও হোয়াটসঅ্যাপ যোগাযোগ")}</span>
        </Link>
      </div>

      <div className="mt-5 border-t border-neutral-100 pt-4 text-center text-xs text-neutral-600 dark:border-white/10 dark:text-neutral-400">
        <Link
          href="/login"
          className="font-bold text-emerald-700 hover:underline dark:text-emerald-400"
        >
          {tx("লগইন পেজে ফিরে যান")}
        </Link>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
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
          <ForgotPasswordForm />
        </Suspense>
      </Container>
    </main>
  );
}
