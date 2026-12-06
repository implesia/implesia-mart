import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { StorefrontSectionRenderer } from "@/app/s/[slug]/_components/section-renderer";
import { StoreCartProvider } from "@/app/s/[slug]/_components/store-cart-context";
import { StoreFooter, StoreHeader } from "@/app/s/[slug]/_components/store-chrome";
import { FlashDealTemplate } from "@/app/s/[slug]/_components/templates/flash-deal";
import { MinimalBoutiqueTemplate } from "@/app/s/[slug]/_components/templates/minimal-boutique";
import { ModernTechTemplate } from "@/app/s/[slug]/_components/templates/modern-tech";
import { proxyCustomerRequest } from "@/lib/auth/customer-bff";
import { storeThemeStyle } from "@/lib/dropshipper-storefront/theme";
import {
  getPublicStoreDraftPreview,
  getPublicStoreProducts,
  getPublicStoreReviews,
  type PublicStoreProductListResponse,
  type PublicStoreReviewItem,
  type PublicStorefront,
} from "@/lib/mart-api/public-stores";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Storefront Draft Preview" },
  robots: { index: false, follow: false },
};

async function loadPreviewData(
  slug: string,
  signedToken?: string,
): Promise<{
  store: PublicStorefront;
  products: PublicStoreProductListResponse;
  reviews: PublicStoreReviewItem[];
} | null> {
  const norm = slug.trim().toLowerCase();
  if (!norm) return null;

  // 1. Signed expiring draft preview token path (noindex, no-store)
  if (signedToken && signedToken.trim()) {
    const store = await getPublicStoreDraftPreview(norm, signedToken.trim());
    if (!store) return null;
    const [products, reviewsRes] = await Promise.all([
      getPublicStoreProducts(store.slug, { page: 1, pageSize: 60 }).catch(() => ({
        items: [],
        total: 0,
        page: 1,
        page_size: 60,
        pages: 0,
      })),
      getPublicStoreReviews(store.slug, { limit: 12 }).catch(() => ({
        items: [],
        total: 0,
        average_rating: 0,
      })),
    ]);
    return { store, products, reviews: reviewsRes.items };
  }

  // 2. Authenticated owner cookie preview path
  try {
    const { response } = await proxyCustomerRequest("/api/v1/dropshipper/store/preview", {
      method: "GET",
    });
    if (!response.ok) return null;
    const store = (await response.json()) as PublicStorefront;
    if (!store?.slug || store.slug.toLowerCase() !== norm) {
      return null;
    }

    const { response: prodRes } = await proxyCustomerRequest(
      "/api/v1/dropshipper/store/preview/products?page=1&page_size=60",
      { method: "GET" },
    );
    const products: PublicStoreProductListResponse = prodRes.ok
      ? ((await prodRes.json()) as PublicStoreProductListResponse)
      : { items: [], total: 0, page: 1, page_size: 60, pages: 0 };

    return { store, products, reviews: [] };
  } catch {
    return null;
  }
}

export default async function OwnerStorefrontPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { slug } = await params;
  const { token } = await searchParams;
  const data = await loadPreviewData(slug, token);
  if (!data) {
    notFound();
  }

  const { store, products, reviews } = data;
  const themeTokens = store.published_version?.style_tokens;
  const mergedTheme = {
    ...store.theme_config,
    ...(themeTokens?.primary_color ? { primary_color: themeTokens.primary_color } : {}),
    ...(themeTokens?.secondary_color ? { secondary_color: themeTokens.secondary_color } : {}),
    ...(themeTokens?.accent_color ? { accent_color: themeTokens.accent_color } : {}),
    ...(themeTokens?.button_color ? { button_color: themeTokens.button_color } : {}),
    ...(themeTokens?.button_text_color ? { button_text_color: themeTokens.button_text_color } : {}),
    ...(themeTokens?.header_bg ? { header_bg: themeTokens.header_bg } : {}),
    ...(themeTokens?.background_color ? { background_color: themeTokens.background_color } : {}),
  };

  return (
    <div
      style={{
        ...storeThemeStyle(mergedTheme),
        backgroundColor: "var(--ds-bg)",
      }}
      className="force-light flex min-h-screen flex-col text-slate-900"
    >
      {/* Owner-Only Preview Banner (never indexed, never public) */}
      <div className="sticky top-0 z-50 border-b border-amber-300 bg-amber-50 px-4 py-2 text-amber-950 shadow-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <MaterialIcon name="visibility" className="text-[16px] text-amber-700" />
            <span className="font-bold">ড্রাফট প্রিভিউ (Preview — Draft)</span>
            <span className="text-amber-800">
              এই প্রিভিউ লিংকটি সার্চ ইঞ্জিনে ইনডেক্স হয় না। পাবলিশ না করা পর্যন্ত লাইভ{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">/s/{store.slug}</code>{" "}
              পরিবর্তন হবে না।
            </span>
          </div>
          <Link
            href="/dropshipper/storefront"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1 text-[11px] font-bold text-white hover:bg-slate-800"
          >
            <MaterialIcon name="arrow_back" className="text-[14px]" />
            Studio-তে ফিরুন
          </Link>
        </div>
      </div>

      <StoreCartProvider store={store}>
        <StoreHeader />
        <main className="flex-1">
          {store.published_version ? (
            <StorefrontSectionRenderer
              store={store}
              version={store.published_version}
              products={products.items}
              reviews={reviews}
              pageKey="home"
            />
          ) : store.template_id === "minimal_boutique" ? (
            <MinimalBoutiqueTemplate store={store} products={products.items} reviews={reviews} />
          ) : store.template_id === "flash_deal" ? (
            <FlashDealTemplate store={store} products={products.items} reviews={reviews} />
          ) : (
            <ModernTechTemplate store={store} products={products.items} reviews={reviews} />
          )}
        </main>
        <StoreFooter />
      </StoreCartProvider>
    </div>
  );
}
