import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LivePreviewFrame } from "./_components/live-preview-frame";
import { PreviewStoreFrame } from "./_components/preview-frame";
import { loadPreviewStore } from "./_lib/load-preview-store";
import { FlashDealTemplate } from "@/app/s/[slug]/_components/templates/flash-deal";
import { MinimalBoutiqueTemplate } from "@/app/s/[slug]/_components/templates/minimal-boutique";
import { ModernTechTemplate } from "@/app/s/[slug]/_components/templates/modern-tech";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Storefront Draft Preview" },
  robots: { index: false, follow: false },
};

export default async function OwnerStorefrontPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { slug } = await params;
  const { token } = await searchParams;
  const data = await loadPreviewStore(slug, token);
  if (!data) notFound();

  const { store, products, reviews } = data;

  return (
    <PreviewStoreFrame store={store} token={token}>
      {store.published_version ? (
        <LivePreviewFrame
          store={store}
          initialVersion={store.published_version}
          products={products.items}
          reviews={reviews}
        />
      ) : store.template_id === "minimal_boutique" ? (
        <MinimalBoutiqueTemplate store={store} products={products.items} reviews={reviews} />
      ) : store.template_id === "flash_deal" ? (
        <FlashDealTemplate store={store} products={products.items} reviews={reviews} />
      ) : (
        <ModernTechTemplate store={store} products={products.items} reviews={reviews} />
      )}
    </PreviewStoreFrame>
  );
}
