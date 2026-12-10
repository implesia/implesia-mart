import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { mediaUrl } from "@/lib/mart-api/media-url";
import {
  getPublicStorefrontResult,
  getPublicStoreProduct,
  getPublicStoreProducts,
  getPublicStoreReviews,
} from "@/lib/mart-api/public-stores";
import { absoluteUrl, trimDescription } from "@/lib/seo";

import { StoreErrorView } from "../../_components/store-error-view";
import { StoreProductDetail } from "./_components/store-product-detail";

export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

type ProductPageParams = {
  params: Promise<{ slug: string; productSlug: string }>;
};

export async function generateMetadata({
  params,
}: ProductPageParams): Promise<Metadata> {
  const { slug, productSlug } = await params;
  const storeResult = await getPublicStorefrontResult(slug);
  if (storeResult.status === "error") {
    return {
      title: "Store Temporarily Unavailable",
      robots: { index: false, follow: false },
    };
  }
  if (storeResult.status !== "ok") {
    return {
      title: "Product Not Found",
      robots: { index: false, follow: false },
    };
  }
  const store = storeResult.store;
  const product = await getPublicStoreProduct(store.slug, productSlug);

  if (!product) {
    return {
      title: "Product Not Found",
      robots: { index: false, follow: false },
    };
  }

  const shopName = store.brand_config.shop_name || store.slug;
  const description = trimDescription(
    product.description || product.subtitle || `${product.title} at ${shopName}`,
  );
  const rawImage = product.image_src ? mediaUrl(product.image_src) : "";
  const image = rawImage
    ? /^https?:\/\//i.test(rawImage)
      ? rawImage
      : absoluteUrl(rawImage)
    : "";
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
    twitter: {
      card: "summary_large_image",
      title: `${product.title} | ${shopName}`,
      description,
      ...(image ? { images: [image] } : {}),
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
  const storeResult = await getPublicStorefrontResult(slug);

  if (storeResult.status === "not_found") {
    notFound();
  }
  if (storeResult.status === "redirect") {
    permanentRedirect(`/s/${storeResult.targetSlug}/products/${encodeURIComponent(productSlug)}`);
  }
  if (storeResult.status === "error") {
    return <StoreErrorView httpStatus={storeResult.httpStatus} reason={storeResult.reason} />;
  }

  const store = storeResult.store;
  const [product, allProductsRes, reviewsRes] = await Promise.all([
    getPublicStoreProduct(store.slug, productSlug),
    getPublicStoreProducts(store.slug, { page: 1, pageSize: 12 }),
    getPublicStoreReviews(store.slug, { productSlug, limit: 12 }),
  ]);
  if (!product) {
    notFound();
  }
  const relatedProducts = allProductsRes.items
    .filter((p) => p.product_id !== product.product_id)
    .slice(0, 4);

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
      <StoreProductDetail
        product={product}
        relatedProducts={relatedProducts}
        reviews={reviewsRes.items}
      />
    </>
  );
}
