/**
 * Phase 6B display-only helper for quantity-discount tiers on product pages.
 * Shows the best 2 tiers initially + a "more" toggle when more than 2 exist.
 * Pricing calculation logic in `lib/mart-api/pricing.ts` is NOT modified.
 */

export type DisplayTierOffer = {
  quantity: number;
  label: string;
  percent?: number;
};

export function selectVisibleTierOffers<T extends DisplayTierOffer>(
  offers: readonly T[],
  expanded: boolean,
): { visible: T[]; hiddenCount: number } {
  if (expanded || offers.length <= 2) {
    return { visible: [...offers], hiddenCount: 0 };
  }
  // Pick the 2 highest-discount tiers (or last 2 ascending-quantity tiers if percent is omitted),
  // then keep them ordered by ascending quantity for clear shopper reading.
  const ranked = [...offers].sort((a, b) => {
    const diff = (b.percent ?? b.quantity) - (a.percent ?? a.quantity);
    return diff !== 0 ? diff : b.quantity - a.quantity;
  });
  const bestTwo = ranked.slice(0, 2).sort((a, b) => a.quantity - b.quantity);
  return {
    visible: bestTwo,
    hiddenCount: offers.length - bestTwo.length,
  };
}
