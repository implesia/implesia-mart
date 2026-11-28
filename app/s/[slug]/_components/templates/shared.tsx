"use client";

import type {
  PublicStoreProduct,
  PublicStoreSectionConfig,
  PublicStorefront,
} from "@/lib/mart-api/public-stores";

export type StoreTemplateProps = {
  store: PublicStorefront;
  products: PublicStoreProduct[];
};

export function orderedEnabledSections(
  sections: PublicStoreSectionConfig[] | undefined,
): PublicStoreSectionConfig[] {
  if (!Array.isArray(sections) || sections.length === 0) {
    return [
      { id: "hero", type: "hero", enabled: true, title: "", subtitle: "", order: 0 },
      {
        id: "trust_badges",
        type: "trust_badges",
        enabled: true,
        title: "Why Shop With Us",
        subtitle: "",
        order: 1,
      },
      {
        id: "featured_products",
        type: "featured_products",
        enabled: true,
        title: "Featured Products",
        subtitle: "Handpicked bestsellers",
        order: 2,
      },
      {
        id: "all_products",
        type: "all_products",
        enabled: true,
        title: "All Products",
        subtitle: "",
        order: 3,
      },
    ];
  }
  return [...sections]
    .filter((s) => s.enabled)
    .sort((a, b) => a.order - b.order);
}

export function discountPercent(
  sellingPrice: number,
  compareAtPrice: number | null,
): number | null {
  if (!compareAtPrice || compareAtPrice <= sellingPrice) return null;
  const pct = Math.round(((compareAtPrice - sellingPrice) / compareAtPrice) * 100);
  return pct > 0 ? pct : null;
}

export function uniqueCategories(
  products: PublicStoreProduct[],
): Array<{ slug: string; name: string; count: number }> {
  const map = new Map<string, { slug: string; name: string; count: number }>();
  for (const p of products) {
    if (!p.category_slug) continue;
    const existing = map.get(p.category_slug);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(p.category_slug, {
        slug: p.category_slug,
        name: p.category_name || p.category_slug,
        count: 1,
      });
    }
  }
  return Array.from(map.values());
}

export const STORE_TRUST_BADGES = [
  { title: "Cash on Delivery", subtitle: "Pay only after receiving your parcel" },
  { title: "Fast Delivery", subtitle: "Nationwide shipping across Bangladesh" },
  { title: "Quality Checked", subtitle: "Inspected before dispatch" },
  { title: "Easy Support", subtitle: "Direct phone & WhatsApp assistance" },
] as const;

export const STORE_REVIEWS = [
  {
    name: "Tanvir Ahmed",
    city: "Dhaka",
    rating: 5,
    comment: "Received the parcel right on time. Product quality matches the photos!",
  },
  {
    name: "Nusrat Jahan",
    city: "Chattogram",
    rating: 5,
    comment: "Smooth Cash on Delivery experience and super responsive WhatsApp support.",
  },
  {
    name: "Rafiqul Islam",
    city: "Sylhet",
    rating: 5,
    comment: "Well-packed and genuine product. Will definitely order again.",
  },
] as const;
