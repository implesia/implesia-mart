import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { getPublicStorefrontResult } from "@/lib/mart-api/public-stores";
import { StorePoliciesBody } from "../_components/store-static-pages";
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
  return <StorePoliciesBody store={result.store} />;
}
