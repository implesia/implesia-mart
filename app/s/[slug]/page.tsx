import { notFound } from "next/navigation";

import {
  getPublicStorefront,
  getPublicStoreProducts,
} from "@/lib/mart-api/public-stores";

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
  const [store, productList] = await Promise.all([
    getPublicStorefront(slug),
    getPublicStoreProducts(slug, { page: 1, pageSize: 60 }),
  ]);

  if (!store) {
    notFound();
  }

  if (store.template_id === "minimal_boutique") {
    return <MinimalBoutiqueTemplate store={store} products={productList.items} />;
  }

  if (store.template_id === "flash_deal") {
    return <FlashDealTemplate store={store} products={productList.items} />;
  }

  return <ModernTechTemplate store={store} products={productList.items} />;
}
