import { notFound, permanentRedirect } from "next/navigation";

import {
  getPublicStorefrontResult,
  getPublicStoreProducts,
} from "@/lib/mart-api/public-stores";

import { StoreErrorView } from "./_components/store-error-view";
import { FlashDealTemplate } from "./_components/templates/flash-deal";
import { MinimalBoutiqueTemplate } from "./_components/templates/minimal-boutique";
import { ModernTechTemplate } from "./_components/templates/modern-tech";

export const dynamic = "force-dynamic";

export default async function DropshipperStoreHomePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const storeResult = await getPublicStorefrontResult(slug);

  if (storeResult.status === "not_found") {
    notFound();
  }
  if (storeResult.status === "redirect") {
    permanentRedirect(`/s/${storeResult.targetSlug}`);
  }
  if (storeResult.status === "error") {
    return <StoreErrorView httpStatus={storeResult.httpStatus} reason={storeResult.reason} />;
  }

  const store = storeResult.store;
  const productList = await getPublicStoreProducts(store.slug, { page: 1, pageSize: 60 });

  if (store.template_id === "minimal_boutique") {
    return <MinimalBoutiqueTemplate store={store} products={productList.items} />;
  }

  if (store.template_id === "flash_deal") {
    return <FlashDealTemplate store={store} products={productList.items} />;
  }

  return <ModernTechTemplate store={store} products={productList.items} />;
}
