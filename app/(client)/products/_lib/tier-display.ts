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
  const ascending = [...offers].sort((a, b) => a.quantity - b.quantity);
  if (expanded || ascending.length <= 2) {
    return { visible: ascending, hiddenCount: 0 };
  }
  // Always surface the entry (lowest-threshold) tier so shoppers see the exact quantity
  // where cart bulk discounts begin, paired with the highest-discount tier.
  const entry = ascending[0];
  const best = ascending.reduce((top, candidate) => {
    const diff = (candidate.percent ?? candidate.quantity) - (top.percent ?? top.quantity);
    if (diff !== 0) return diff > 0 ? candidate : top;
    return candidate.quantity > top.quantity ? candidate : top;
  }, ascending[ascending.length - 1]);
  const selected =
    best.quantity === entry.quantity
      ? [entry, ascending[1]]
      : [entry, best].sort((a, b) => a.quantity - b.quantity);
  return {
    visible: selected,
    hiddenCount: ascending.length - selected.length,
  };
}
