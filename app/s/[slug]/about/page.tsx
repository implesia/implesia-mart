import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";

import { getPublicStorefrontResult } from "@/lib/mart-api/public-stores";
import { StoreErrorView } from "../_components/store-error-view";

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPublicStorefrontResult(slug);
  if (result.status !== "ok") return { title: "About" };
  return {
    title: `About ${result.store.brand_config.shop_name || result.store.slug}`,
  };
}

export default async function StoreAboutPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getPublicStorefrontResult(slug);
  if (result.status === "not_found") notFound();
  if (result.status === "redirect") permanentRedirect(`/s/${result.targetSlug}/about`);
  if (result.status === "error") {
    return <StoreErrorView httpStatus={result.httpStatus} reason={result.reason} />;
  }
  const store = result.store;

  const shopName = store.brand_config.shop_name || store.slug;
  const content =
    store.pages_config?.about?.trim() ||
    store.footer_config?.about_text?.trim() ||
    store.brand_config.tagline?.trim() ||
    `${shopName} delivers curated products nationwide across Bangladesh with fast Cash on Delivery and responsive customer support.`;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link
        href={`/s/${store.slug}`}
        className="text-xs font-bold hover:underline"
        style={{ color: "var(--ds-primary)" }}
      >
        ← Back to {shopName}
      </Link>
      <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="text-2xl font-black tracking-tight text-slate-950">About {shopName}</h1>
        <div className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">
          {content}
        </div>
      </div>
    </div>
  );
}
