import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import {
  getPublicStoreProducts,
  getPublicStorefrontResult,
} from "@/lib/mart-api/public-stores";
import { StoreErrorView } from "../_components/store-error-view";
import { StoreProductsCatalogView } from "./_components/store-products-catalog";

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPublicStorefrontResult(slug);
  if (result.status !== "ok") return { title: "Products" };
  return {
    title: `সকল পণ্য | ${result.store.brand_config.shop_name || result.store.slug}`,
  };
}

export default async function StoreAllProductsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await getPublicStorefrontResult(slug);
  if (result.status === "not_found") notFound();
  if (result.status === "redirect") permanentRedirect(`/s/${result.targetSlug}/products`);
  if (result.status === "error") {
    return <StoreErrorView httpStatus={result.httpStatus} reason={result.reason} />;
  }

  const productsRes = await getPublicStoreProducts(result.store.slug, {
    page: 1,
    pageSize: 60,
  });

  return (
    <StoreProductsCatalogView
      store={result.store}
      products={productsRes.items}
    />
  );
}
