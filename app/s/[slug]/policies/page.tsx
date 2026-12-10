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
  if (result.status !== "ok") return { title: "Policies" };
  return {
    title: `Return & Privacy Policy | ${result.store.brand_config.shop_name || result.store.slug}`,
  };
}

export default async function StorePoliciesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getPublicStorefrontResult(slug);
  if (result.status === "not_found") notFound();
  if (result.status === "redirect") permanentRedirect(`/s/${result.targetSlug}/policies`);
  if (result.status === "error") {
    return <StoreErrorView httpStatus={result.httpStatus} reason={result.reason} />;
  }
  const store = result.store;

  const shopName = store.brand_config.shop_name || store.slug;
  const returnPolicy =
    store.pages_config?.return_policy?.trim() ||
    "Please inspect your parcel in front of the delivery rider. Defective or wrong items can be reported within 3 days of delivery for a quick replacement.";
  const privacyPolicy =
    store.pages_config?.privacy_policy?.trim() ||
    `${shopName} collects your name, mobile number, and delivery address solely to confirm and ship your Cash on Delivery orders securely.`;

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-10 sm:px-6">
      <Link
        href={`/s/${store.slug}`}
        className="text-xs font-bold hover:underline"
        style={{ color: "var(--ds-primary)" }}
      >
        ← Back to {shopName}
      </Link>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="text-xl font-black tracking-tight text-slate-950">
          Return &amp; Replacement Policy
        </h1>
        <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
          {returnPolicy}
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h2 className="text-xl font-black tracking-tight text-slate-950">Privacy Policy</h2>
        <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
          {privacyPolicy}
        </div>
      </section>
    </div>
  );
}
