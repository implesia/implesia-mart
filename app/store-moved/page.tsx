import Link from "next/link";

import { buildStoreBaseUrl } from "@/lib/dropshipper-storefront/base-url";

type StoreMovedProps = {
  searchParams: Promise<{ slug?: string; host?: string }>;
};

export default async function StoreMovedPage({ searchParams }: StoreMovedProps) {
  const { slug, host } = await searchParams;
  const cleanSlug = (slug ?? "").trim().replace(/[^a-z0-9-]/gi, "");
  const fallbackUrl = cleanSlug ? buildStoreBaseUrl(cleanSlug) : "/";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 text-slate-900">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600 text-xl font-bold">
          !
        </div>
        <h1 className="text-lg font-bold text-slate-900">
          এই স্টোরের ঠিকানা পরিবর্তিত হয়েছে
        </h1>
        <p className="text-sm text-slate-600">
          {host ? (
            <>
              <span className="font-mono font-semibold text-slate-800">{host}</span> কাস্টম
              ডোমেইনটি বর্তমানে সাময়িকভাবে স্থগিত রয়েছে। তবে স্টোরটি এখনো চালু আছে!
            </>
          ) : (
            "এই কাস্টম ডোমেইনটি সাময়িকভাবে স্থগিত রয়েছে, তবে স্টোরটি নিচের লিংকে চালু আছে।"
          )}
        </p>
        <p className="text-xs text-slate-500">
          This custom domain is temporarily suspended. You can continue shopping at the store&apos;s
          main address below.
        </p>
        <div className="pt-2">
          <Link
            href={fallbackUrl}
            className="inline-flex items-center justify-center rounded-xl bg-[#0b5e56] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#094c45]"
          >
            স্টোরে প্রবেশ করুন (Visit Store)
          </Link>
        </div>
      </div>
    </main>
  );
}
