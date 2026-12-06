"use client";

export default function PublicStorefrontError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 py-12 text-slate-900">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm space-y-4">
        <h1 className="text-lg font-bold text-slate-900">
          স্টোরটি সাময়িকভাবে লোড করা যায়নি
        </h1>
        <p className="text-xs text-slate-600">
          ইন্টারনেট সংযোগ বা সাময়িক ত্রুটির কারণে পেজটি দেখানো যাচ্ছে না। অনুগ্রহ করে আবার চেষ্টা
          করুন।
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-xl bg-[#0b5e56] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#094c45]"
        >
          আবার চেষ্টা করুন (Try Again)
        </button>
      </div>
    </main>
  );
}
