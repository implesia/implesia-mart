import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { mediaUrl } from "@/lib/mart-api/media-url";
import {
  getPublicStorefront,
  getPublicStoreProduct,
} from "@/lib/mart-api/public-stores";
import { absoluteUrl, trimDescription } from "@/lib/seo";

import { StoreProductDetail } from "./_components/store-product-detail";

export const dynamic = "force-dynamic";

type ProductPageParams = {
  params: Promise<{ slug: string; productSlug: string }>;
};

export async function generateMetadata({
  params,
}: ProductPageParams): Promise<Metadata> {
  const { slug, productSlug } = await params;
  const [store, product] = await Promise.all([
    getPublicStorefront(slug),
    getPublicStoreProduct(slug, productSlug),
  ]);

  if (!store || !product) {
    return {
      title: "Product Not Found",
      robots: { index: false, follow: false },
    };
  }

  const shopName = store.brand_config.shop_name || store.slug;
  const description = trimDescription(
    product.description || product.subtitle || `${product.title} at ${shopName}`,
  );
  const image = product.image_src ? mediaUrl(product.image_src) : "";
  const url = absoluteUrl(`/s/${store.slug}/products/${product.slug}`);

  return {
    title: product.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      siteName: shopName,
      url,
      title: `${product.title} | ${shopName}`,
      description,
      ...(image ? { images: [{ url: image, alt: product.title }] } : {}),
    },
    other: {
      "og:type": "product",
      "product:price:amount": String(product.selling_price),
      "product:price:currency": "BDT",
    },
  };
}

export default async function DropshipperStoreProductPage({
  params,
}: ProductPageParams) {
  const { slug, productSlug } = await params;
  const [store, product] = await Promise.all([
    getPublicStorefront(slug),
    getPublicStoreProduct(slug, productSlug),
  ]);

  if (!store || !product) {
    notFound();
  }

  const shopName = store.brand_config.shop_name || store.slug;
  const image = product.image_src ? mediaUrl(product.image_src) : undefined;
  const url = absoluteUrl(`/s/${store.slug}/products/${product.slug}`);

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: trimDescription(product.description || product.subtitle || product.title),
    ...(image ? { image: [image] } : {}),
    brand: {
      "@type": "Brand",
      name: shopName,
    },
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "BDT",
      price: product.selling_price,
      availability: product.in_stock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      seller: {
        "@type": "Organization",
        name: shopName,
      },
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <StoreProductDetail product={product} />
    </>
  );
}
