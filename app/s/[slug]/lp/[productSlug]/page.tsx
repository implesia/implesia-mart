import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { connection } from "next/server";

import { isStoreFeatureAllowed } from "@/lib/dropshipper-storefront/funnel";
import { mediaUrl } from "@/lib/mart-api/media-url";
import {
  getPublicStorefrontResult,
  getPublicStoreProduct,
} from "@/lib/mart-api/public-stores";
import { readTurnstileSiteKey } from "@/lib/turnstile";

import { StoreErrorView } from "../../_components/store-error-view";
import { LandingFunnelView } from "./_components/landing-funnel-view";

export const dynamic = "force-dynamic";

type FunnelPageProps = {
  params: Promise<{ slug: string; productSlug: string }>;
};

export async function generateMetadata({ params }: FunnelPageProps): Promise<Metadata> {
  const { slug, productSlug } = await params;
  const storeResult = await getPublicStorefrontResult(slug);
  if (storeResult.status === "error") {
    return { title: "Store Temporarily Unavailable", robots: { index: false, follow: false } };
  }
  if (storeResult.status !== "ok") return { title: "Product Not Found" };
  const store = storeResult.store;
  if (!isStoreFeatureAllowed(store, "allow_landing_funnel")) {
    return { title: "Product Not Found", robots: { index: false, follow: false } };
  }
  const product = await getPublicStoreProduct(store.slug, productSlug);
  if (!product) return { title: "Product Not Found" };
  const shopName = store.brand_config.shop_name || store.slug;
  const ogImg = product.image_src ? mediaUrl(product.image_src) : "";
  return {
    title: `${product.title} — Cash on Delivery | ${shopName}`,
    description:
      product.subtitle ||
      `Order ${product.title} at ৳${product.selling_price} with nationwide Cash on Delivery from ${shopName}.`,
    ...(ogImg ? { openGraph: { images: [{ url: ogImg, alt: product.title }] } } : {}),
  };
}

export default async function StoreSingleProductLandingPage({ params }: FunnelPageProps) {
  await connection();
  const turnstileSiteKey = readTurnstileSiteKey();
  const { slug, productSlug } = await params;
  const storeResult = await getPublicStorefrontResult(slug);

  if (storeResult.status === "not_found") {
    notFound();
  }
  if (storeResult.status === "redirect") {
    permanentRedirect(`/s/${storeResult.targetSlug}/lp/${encodeURIComponent(productSlug)}`);
  }
  if (storeResult.status === "error") {
    return <StoreErrorView httpStatus={storeResult.httpStatus} reason={storeResult.reason} />;
  }

  const store = storeResult.store;
  const product = await getPublicStoreProduct(store.slug, productSlug);
  if (!product) {
    notFound();
  }

  // Plan Feature Gate: Starter plan gracefully redirects to standard product page
  if (!isStoreFeatureAllowed(store, "allow_landing_funnel")) {
    redirect(`/s/${store.slug}/products/${product.slug}`);
  }

  return (
    <LandingFunnelView
      store={store}
      product={product}
      turnstileSiteKey={turnstileSiteKey}
    />
  );
}
