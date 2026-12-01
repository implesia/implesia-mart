import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";

import { isStoreFeatureAllowed } from "@/lib/dropshipper-storefront/funnel";
import { mediaUrl } from "@/lib/mart-api/media-url";
import {
  getPublicStoreProduct,
  getPublicStorefront,
} from "@/lib/mart-api/public-stores";
import { readTurnstileSiteKey } from "@/lib/turnstile";

import { LandingFunnelView } from "./_components/landing-funnel-view";

type FunnelPageProps = {
  params: Promise<{ slug: string; productSlug: string }>;
};

export async function generateMetadata({ params }: FunnelPageProps): Promise<Metadata> {
  const { slug, productSlug } = await params;
  const [store, product] = await Promise.all([
    getPublicStorefront(slug),
    getPublicStoreProduct(slug, productSlug),
  ]);
  if (!store || !product) return { title: "Product Not Found" };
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
  const [store, product] = await Promise.all([
    getPublicStorefront(slug),
    getPublicStoreProduct(slug, productSlug),
  ]);

  if (!store || !product) {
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
