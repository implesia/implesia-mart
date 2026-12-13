"use client";

import type {
  PublicStoreProduct,
  PublicStoreReviewItem,
  PublicStoreSectionConfig,
  PublicStorefront,
} from "@/lib/mart-api/public-stores";

export type StoreTemplateProps = {
  store: PublicStorefront;
  products: PublicStoreProduct[];
  reviews?: PublicStoreReviewItem[];
};

export function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString("en-US")}`;
}

export function extractCategories(products: PublicStoreProduct[]) {
  return uniqueCategories(products);
}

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
  { title: "Cash on Delivery", subtitle: "Pay when you receive your parcel" },
  { title: "Fast Home Delivery", subtitle: "Safe delivery across Bangladesh" },
  { title: "Quality Checked Products", subtitle: "Inspected before dispatch" },
  { title: "Easy Support", subtitle: "Direct help via phone & WhatsApp" },
] as const;

