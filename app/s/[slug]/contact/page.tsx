import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { getPublicStorefrontResult } from "@/lib/mart-api/public-stores";
import { StoreErrorView } from "../_components/store-error-view";
import { StoreContactView } from "./_components/store-contact-view";

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPublicStorefrontResult(slug);
  if (result.status !== "ok") return { title: "Contact Us" };
  return {
    title: `যোগাযোগ | ${result.store.brand_config.shop_name || result.store.slug}`,
  };
}

export default async function StoreContactPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getPublicStorefrontResult(slug);
  if (result.status === "not_found") notFound();
  if (result.status === "redirect") permanentRedirect(`/s/${result.targetSlug}/contact`);
  if (result.status === "error") {
    return <StoreErrorView httpStatus={result.httpStatus} reason={result.reason} />;
  }
  return <StoreContactView store={result.store} />;
}
