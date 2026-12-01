import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { proxyCustomerRequest } from "@/lib/auth/customer-bff";
import { storeThemeStyle } from "@/lib/dropshipper-storefront/theme";
import type {
  PublicStorefront,
  PublicStoreProductListResponse,
} from "@/lib/mart-api/public-stores";
import { StoreCartProvider } from "@/app/s/[slug]/_components/store-cart-context";
import { StoreFooter, StoreHeader } from "@/app/s/[slug]/_components/store-chrome";
import { FlashDealTemplate } from "@/app/s/[slug]/_components/templates/flash-deal";
import { MinimalBoutiqueTemplate } from "@/app/s/[slug]/_components/templates/minimal-boutique";
import { ModernTechTemplate } from "@/app/s/[slug]/_components/templates/modern-tech";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Storefront Draft Preview" },
  robots: { index: false, follow: false },
};

async function loadOwnerPreview(slug: string): Promise<{
  store: PublicStorefront;
  products: PublicStoreProductListResponse;
} | null> {
  const norm = slug.trim().toLowerCase();
  if (!norm) return null;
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

    return { store, products };
  } catch {
    return null;
  }
}

export default async function OwnerStorefrontPreviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await loadOwnerPreview(slug);
  if (!data) {
    notFound();
  }

  const { store, products } = data;

  return (
    <div
      style={{
        ...storeThemeStyle(store.theme_config),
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
              শুধুমাত্র আপনি দেখতে পাচ্ছেন। Go live না করা পর্যন্ত কাস্টমাররা{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">/s/{store.slug}</code>{" "}
              লিংকে 404 দেখবে।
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
          {store.template_id === "minimal_boutique" ? (
            <MinimalBoutiqueTemplate store={store} products={products.items} />
          ) : store.template_id === "flash_deal" ? (
            <FlashDealTemplate store={store} products={products.items} />
          ) : (
            <ModernTechTemplate store={store} products={products.items} />
          )}
        </main>
        <StoreFooter />
      </StoreCartProvider>
    </div>
  );
}
