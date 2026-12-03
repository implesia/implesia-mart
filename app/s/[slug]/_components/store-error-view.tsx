"use client";

import Link from "next/link";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";

export function StoreErrorView({
  httpStatus,
  reason,
}: {
  httpStatus?: number;
  reason?: string;
}) {
  return (
    <div className="force-light flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 text-slate-900">
      <div
        role="alert"
        className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <MaterialIcon name="cloud_off" className="text-[28px]" />
        </div>
        <h1 className="text-lg font-bold text-slate-900">
          দোকানটি এই মুহূর্তে লোড করা যাচ্ছে না
        </h1>
        <p className="text-sm text-slate-600">
          সার্ভারের সাথে সাময়িক সংযোগ বিচ্ছিন্ন হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।
          <span className="mt-1 block text-xs text-slate-500">
            This storefront is temporarily unavailable due to a server or network issue. Please try
            again.
          </span>
        </p>
        {httpStatus ? (
          <p className="font-mono text-[11px] text-slate-400">
            Status: HTTP {httpStatus}
          </p>
        ) : reason === "timeout" ? (
          <p className="font-mono text-[11px] text-slate-400">Request timed out</p>
        ) : null}
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <MaterialIcon name="refresh" className="text-[16px]" />
            আবার চেষ্টা করুন / Try Again
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            হোম পেজে ফিরুন / Home
          </Link>
        </div>
      </div>
    </div>
  );
}
