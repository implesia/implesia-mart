"use client";

import Link from "next/link";

export default function StorefrontEditorError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm space-y-4 my-10">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 text-xl font-bold">
        !
      </div>
      <h2 className="text-base font-bold text-slate-900">
        স্টোর এডিটর লোড করতে সমস্যা হয়েছে
      </h2>
      <p className="text-xs text-slate-600">
        নেটওয়ার্ক বা সাময়িক সমস্যার কারণে পেজটি লোড করা যায়নি। আপনার সেভ করা ড্রাফট নিরাপদ আছে।
      </p>
      {error?.message ? (
        <p className="rounded-lg bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-500 break-words">
          {error.message}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-bold text-white hover:bg-[#094c45]"
        >
          আবার চেষ্টা করুন (Retry)
        </button>
        <Link
          href="/dropshipper"
          className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          ড্যাশবোর্ডে ফিরুন
        </Link>
      </div>
    </div>
  );
}
