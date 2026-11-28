import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";

import {
  getStoreDeliveryRates,
  getStoreProduct,
  getStoreProductById,
} from "@/lib/mart-api/catalog";
import { getPublicPaymentSettings } from "@/lib/mart-api/payment-settings";
import { getPublicSiteContact } from "@/lib/mart-api/site-contact";
import { parseProductRef, productPath } from "@/lib/mart-api/product-url";
import { productJsonLd, STORE_CURRENCY } from "@/lib/product-structured-data";
import { absoluteUrl, pageMetadata, productSeo, SITE_NAME } from "@/lib/seo";

import { JsonLd } from "../../_components/common/json-ld";
import { PaymentQrProvider } from "../../_providers/payment-qr-provider";
import { SiteContactProvider } from "../../_providers/site-contact-provider";
import { ProductDetailLayout } from "../_components/product-detail-view";

// Render per request: the Workers KV fetch/ISR cache hit its daily write limit and
// kept serving stale CMS data (old image URLs). CMS reads go straight to the API.
export const dynamic = "force-dynamic";

/**
 * `/products/{id}` is the canonical URL. A legacy `/products/{slug}` (old links,
 * blog content, search results) answers 308 to the id URL. Unknown, unpublished or
 * malformed refs are 404. The id route never redirects elsewhere, so no loops.
 */
const lookupProduct = cache(async (ref: string) => {
  const parsed = parseProductRef(ref);
  if (parsed.kind === "invalid") notFound();
  if (parsed.kind === "slug") {
    const bySlug = await getStoreProduct(parsed.slug);
    if (!bySlug) notFound();
    return { product: bySlug, redirectTo: productPath(bySlug) };
  }
  const product = await getStoreProductById(parsed.id);
  if (!product) notFound();
  return {
    product,
    redirectTo: parsed.canonical ? null : productPath(product),
  };
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ref: string }>;
}): Promise<Metadata> {
  const { ref } = await params;
  const { product } = await lookupProduct(ref);

  const seo = productSeo(product);

  return pageMetadata({
    title: seo.title,
    description: seo.description,
    path: productPath(product),
    keywords: seo.keywords,
    product: { price: product.price, currency: STORE_CURRENCY },
    images: product.imageSrc
      ? [
          {
            url: product.imageSrc,
            alt: product.imageAlt,
            width: 900,
            height: 900,
          },
        ]
      : undefined,
  });
}

export default async function ProductDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ ref: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { ref } = await params;
  const [{ product, redirectTo }, contact, rates, payment] = await Promise.all([
    lookupProduct(ref),
    getPublicSiteContact(),
    getStoreDeliveryRates(),
    getPublicPaymentSettings(),
  ]);

  if (redirectTo) {
    const query = await searchParams;
    const sp = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (Array.isArray(value)) {
        for (const item of value) sp.append(key, item);
      } else if (typeof value === "string") {
        sp.set(key, value);
      }
    }
    const qs = sp.toString();
    permanentRedirect(qs ? `${redirectTo}?${qs}` : redirectTo);
  }

  const productUrl = absoluteUrl(productPath(product));
  const seo = productSeo(product);
  const structuredProduct = productJsonLd({
    product,
    name: seo.name,
    description: seo.description,
    url: productUrl,
    brand: SITE_NAME,
    rates,
    now: new Date(),
    toAbsolute: absoluteUrl,
  });
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: product.breadcrumbs.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      item: item.href ? absoluteUrl(item.href) : productUrl,
    })),
  };

  return (
    <>
      <JsonLd data={structuredProduct} />
      <JsonLd data={breadcrumbJsonLd} />
      <SiteContactProvider contact={contact}>
        <PaymentQrProvider qrSrc={payment.qrSrc}>
          <ProductDetailLayout product={product} rates={rates} />
        </PaymentQrProvider>
      </SiteContactProvider>
    </>
  );
}
