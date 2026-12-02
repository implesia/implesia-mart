"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { Container } from "../_components/common/container";
import { MaterialIcon } from "../_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import { verifyCustomerEmail } from "@/lib/mart-api/customer";
import { MartApiError } from "@/lib/mart-api/products";

function VerifyEmailView() {
  const searchParams = useSearchParams();
  const token = (searchParams.get("token") ?? "").trim();
  const { tx, errorText } = useI18n();

  const [state, setState] = useState<"loading" | "success" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    async function run() {
      if (!token) {
        setState("error");
        setErrorMsg(tx("ভেরিফিকেশন লিংকটি অসম্পূর্ণ বা অবৈধ।"));
        return;
      }
      try {
        await verifyCustomerEmail(token);
        if (active) setState("success");
      } catch (err) {
        if (!active) return;
        setState("error");
        if (err instanceof MartApiError) {
          setErrorMsg(errorText(err.code, err.message));
        } else {
          setErrorMsg(tx("ভেরিফিকেশন লিংকটি অবৈধ বা মেয়াদোত্তীর্ণ।"));
        }
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [token, tx, errorText]);

  return (
    <div className="w-full max-w-md rounded-2xl border border-neutral-200/90 bg-white p-6 text-center shadow-sm sm:p-8 dark:border-white/10 dark:bg-[#141c1b]">
      {state === "loading" ? (
        <div className="space-y-3 py-6">
          <span className="mx-auto block size-8 animate-spin rounded-full border-2 border-neutral-300 border-t-emerald-600" />
          <p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
            {tx("আপনার ইমেইল যাচাই করা হচ্ছে...")}
          </p>
        </div>
      ) : state === "success" ? (
        <div className="space-y-4">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400">
            <MaterialIcon name="verified" className="text-[28px]" />
          </div>
          <h1 className="text-xl font-bold text-neutral-950 dark:text-white">
            {tx("ইমেইল সফলভাবে যাচাই হয়েছে!")}
          </h1>
          <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
            {tx("এখন আপনি প্রয়োজনে ইমেইলের মাধ্যমে সহজেই পাসওয়ার্ড রিসেট করতে পারবেন।")}
          </p>
          <Link
            href="/dashboard"
            className="flex h-11 w-full items-center justify-center rounded-xl bg-neutral-950 text-sm font-semibold text-white shadow-sm transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-950"
          >
            {tx("ড্যাশবোর্ডে যান")}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200/60 dark:bg-rose-950/40 dark:text-rose-400">
            <MaterialIcon name="error" className="text-[28px]" />
          </div>
          <h1 className="text-xl font-bold text-neutral-950 dark:text-white">
            {tx("ইমেইল যাচাই করা যায়নি")}
          </h1>
          <p className="text-xs leading-relaxed text-rose-700 dark:text-rose-300">
            {errorMsg}
          </p>
          <Link
            href="/dashboard/profile"
            className="flex h-11 w-full items-center justify-center rounded-xl bg-neutral-950 text-sm font-semibold text-white shadow-sm transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-950"
          >
            {tx("প্রোফাইল থেকে নতুন লিংক পাঠান")}
          </Link>
        </div>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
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
          <VerifyEmailView />
        </Suspense>
      </Container>
    </main>
  );
}
