import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import {
  getPublicStoreProducts,
  getPublicStoreReviews,
  getPublicStorefrontResult,
} from "@/lib/mart-api/public-stores";
import { StorefrontSectionRenderer } from "../../_components/section-renderer";
import { StoreErrorView } from "../../_components/store-error-view";

export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; pageSlug: string }>;
}): Promise<Metadata> {
  const { slug, pageSlug } = await params;
  const result = await getPublicStorefrontResult(slug);
  if (result.status !== "ok") return { title: "Page" };
  const targetPath = `/p/${pageSlug.trim().toLowerCase()}`;
  const page = result.store.published_version?.pages.find((p) => p.path === targetPath);
  if (!page) return { title: result.store.brand_config.shop_name || result.store.slug };
  const seoTitle =
    typeof page.seo_config?.title === "string" && page.seo_config.title.trim()
      ? page.seo_config.title.trim()
      : page.title;
  const seoDesc =
    typeof page.seo_config?.description === "string" ? page.seo_config.description.trim() : "";
  return {
    title: `${seoTitle} | ${result.store.brand_config.shop_name || result.store.slug}`,
    ...(seoDesc ? { description: seoDesc } : {}),
  };
}

export default async function StoreCustomPage({
  params,
}: {
  params: Promise<{ slug: string; pageSlug: string }>;
}) {
  const { slug, pageSlug } = await params;
  const result = await getPublicStorefrontResult(slug);
  if (result.status === "not_found") notFound();
  if (result.status === "redirect") {
    permanentRedirect(`/s/${result.targetSlug}/p/${encodeURIComponent(pageSlug)}`);
  }
  if (result.status === "error") {
    return <StoreErrorView httpStatus={result.httpStatus} reason={result.reason} />;
  }

  const store = result.store;
  const version = store.published_version;
  const targetPath = `/p/${pageSlug.trim().toLowerCase()}`;
  const page = version?.pages.find((p) => p.path === targetPath);
  if (!version || !page) {
    notFound();
  }

  const [productsRes, reviewsRes] = await Promise.all([
    getPublicStoreProducts(store.slug, { page: 1, pageSize: 24 }).catch(() => ({
      items: [],
      total: 0,
      page: 1,
      page_size: 24,
      pages: 0,
    })),
    getPublicStoreReviews(store.slug, { limit: 6 }).catch(() => ({
      items: [],
      total: 0,
      average_rating: 0,
    })),
  ]);

  return (
    <StorefrontSectionRenderer
      store={store}
      version={version}
      products={productsRes.items}
      reviews={reviewsRes.items}
      pageKey={page.page_key}
    />
  );
}
