import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { PreviewStoreFrame } from "../_components/preview-frame";
import {
  loadPreviewStore,
  loadPreviewStoreProduct,
  type PreviewStoreData,
} from "../_lib/load-preview-store";
import { StorefrontSectionRenderer } from "@/app/s/[slug]/_components/section-renderer";
import {
  StoreAboutBody,
  StoreFaqsBody,
  StorePoliciesBody,
} from "@/app/s/[slug]/_components/store-static-pages";
import { StoreCheckoutView } from "@/app/s/[slug]/checkout/_components/store-checkout-view";
import { StoreContactView } from "@/app/s/[slug]/contact/_components/store-contact-view";
import { LandingFunnelView } from "@/app/s/[slug]/lp/[productSlug]/_components/landing-funnel-view";
import { StoreOrderStatusView } from "@/app/s/[slug]/order-status/_components/store-order-status-view";
import { StoreProductDetail } from "@/app/s/[slug]/products/[productSlug]/_components/store-product-detail";
import { StoreProductsCatalogView } from "@/app/s/[slug]/products/_components/store-products-catalog";
import { StoreWarrantyClaimView } from "@/app/s/[slug]/warranty-claim/_components/store-warranty-claim-view";
import { isStoreFeatureAllowed } from "@/lib/dropshipper-storefront/funnel";
import { getPublicStoreReviews } from "@/lib/mart-api/public-stores";
import { readTurnstileSiteKey } from "@/lib/turnstile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Storefront Draft Preview" },
  robots: { index: false, follow: false },
};

function firstQuery(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function previewProductPath(slug: string, productSlug: string, token: string): string {
  const qs = token ? `?token=${encodeURIComponent(token)}` : "";
  return `/preview/store/${slug}/products/${encodeURIComponent(productSlug)}${qs}`;
}

async function PreviewSubroute({
  route,
  data,
  token,
  orderNumber,
}: {
  route: string;
  data: PreviewStoreData;
  token: string;
  orderNumber: string;
}) {
  const { store, products, reviews } = data;

  if (route === "products") {
    return <StoreProductsCatalogView store={store} products={products.items} />;
  }

  if (route.startsWith("products/")) {
    const productSlug = route.slice("products/".length);
    if (!productSlug || productSlug.includes("/")) notFound();
    const product = await loadPreviewStoreProduct(store.slug, productSlug, token || undefined);
    if (!product) notFound();
    const related = products.items.filter((item) => item.product_id !== product.product_id).slice(0, 4);
    const productReviews = await getPublicStoreReviews(store.slug, { productSlug, limit: 12 }).catch(
      () => ({ items: [], total: 0, average_rating: 0 }),
    );
    return (
      <StoreProductDetail
        product={product}
        relatedProducts={related}
        reviews={productReviews.items}
      />
    );
  }

  if (route === "about") return <StoreAboutBody store={store} />;
  if (route === "faqs") return <StoreFaqsBody store={store} />;
  if (route === "policies") return <StorePoliciesBody store={store} />;
  if (route === "contact") return <StoreContactView store={store} />;

  if (route === "checkout") {
    return <StoreCheckoutView turnstileSiteKey={readTurnstileSiteKey()} />;
  }

  if (route === "order-status") {
    return <StoreOrderStatusView initialOrder={orderNumber} initialToken="" />;
  }

  if (route === "warranty-claim") {
    return <StoreWarrantyClaimView initialOrder={orderNumber} initialToken="" />;
  }

  if (route.startsWith("lp/")) {
    const productSlug = route.slice("lp/".length);
    if (!productSlug || productSlug.includes("/")) notFound();
    const product = await loadPreviewStoreProduct(store.slug, productSlug, token || undefined);
    if (!product) notFound();
    if (!isStoreFeatureAllowed(store, "allow_landing_funnel")) {
      redirect(previewProductPath(store.slug, product.slug, token));
    }
    return (
      <LandingFunnelView
        store={store}
        product={product}
        turnstileSiteKey={readTurnstileSiteKey()}
      />
    );
  }

  if (route.startsWith("p/")) {
    const pageSlug = route.slice("p/".length).trim().toLowerCase();
    if (!pageSlug || pageSlug.includes("/")) notFound();
    const version = store.published_version;
    const page = version?.pages.find((item) => item.path === `/p/${pageSlug}`);
    if (!version || !page) notFound();
    return (
      <StorefrontSectionRenderer
        store={store}
        version={version}
        products={products.items}
        reviews={reviews}
        pageKey={page.page_key}
      />
    );
  }

  notFound();
}

export default async function PreviewStoreSubpathPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; subpath: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug, subpath } = await params;
  const query = await searchParams;
  const token = firstQuery(query.token).trim();
  const data = await loadPreviewStore(slug, token);
  if (!data) notFound();

  const route = subpath.map((part) => decodeURIComponent(part)).join("/");
  const orderNumber = firstQuery(query.number).trim() || firstQuery(query.order).trim();

  return (
    <PreviewStoreFrame store={data.store} token={token}>
      <PreviewSubroute route={route} data={data} token={token} orderNumber={orderNumber} />
    </PreviewStoreFrame>
  );
}
