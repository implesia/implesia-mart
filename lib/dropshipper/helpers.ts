/**
 * Pure helper functions for the Dropshipper Partner Portal.
 * Kept framework-free so `node --test` / `tsx --test` can unit-test them directly.
 */

export type SellingPriceValidation = {
  valid: boolean;
  error: string | null;
};

export function validateSellingPrice(input: {
  sellingPrice: number;
  wholesalePrice: number;
  minSellPrice?: number | null;
  maxSellPrice?: number | null;
}): SellingPriceValidation {
  const { sellingPrice, wholesalePrice, minSellPrice, maxSellPrice } = input;
  if (!Number.isFinite(sellingPrice) || sellingPrice <= 0) {
    return { valid: false, error: "Enter a valid selling price." };
  }
  if (sellingPrice < wholesalePrice) {
    return {
      valid: false,
      error: `Selling price cannot be below wholesale price (৳${wholesalePrice}).`,
    };
  }
  if (minSellPrice != null && sellingPrice < minSellPrice) {
    return {
      valid: false,
      error: `Minimum allowed selling price is ৳${minSellPrice}.`,
    };
  }
  if (maxSellPrice != null && sellingPrice > maxSellPrice) {
    return {
      valid: false,
      error: `Maximum allowed selling price is ৳${maxSellPrice}.`,
    };
  }
  return { valid: true, error: null };
}

export type ProfitEstimateInput = {
  lines: {
    wholesalePrice: number;
    sellingPrice: number;
    quantity: number;
  }[];
  shipping: number;
  platformFeePercent?: number;
  packagingFeeFlat?: number;
};

export type ProfitEstimate = {
  wholesaleTotal: number;
  customerSubtotal: number;
  platformFee: number;
  customerTotal: number;
  netProfit: number;
  marginPercent: number;
};

export function calculateDropshipProfit(input: ProfitEstimateInput): ProfitEstimate {
  const wholesaleTotal = input.lines.reduce(
    (sum, line) => sum + Math.max(0, Math.round(line.wholesalePrice)) * Math.max(0, line.quantity),
    0,
  );
  const customerSubtotal = input.lines.reduce(
    (sum, line) => sum + Math.max(0, Math.round(line.sellingPrice)) * Math.max(0, line.quantity),
    0,
  );
  const pctFee = Math.round((wholesaleTotal * (input.platformFeePercent ?? 0)) / 100);
  const platformFee = pctFee + Math.max(0, Math.round(input.packagingFeeFlat ?? 0));
  const shipping = Math.max(0, Math.round(input.shipping));
  const customerTotal = customerSubtotal + shipping;
  const netProfit = customerSubtotal - wholesaleTotal - platformFee;
  const marginPercent =
    customerSubtotal > 0 ? Math.round((netProfit / customerSubtotal) * 1000) / 10 : 0;

  return {
    wholesaleTotal,
    customerSubtotal,
    platformFee,
    customerTotal,
    netProfit,
    marginPercent,
  };
}

export type NegativeWalletWarningState = {
  isNegative: boolean;
  isBlocked: boolean;
  amountNeededToClear: number;
  amountNeededToUnblock: number;
  severity: "none" | "warning" | "blocked";
};

export function getNegativeWalletState(
  availableBalance: number,
  negativeWalletLimit: number,
): NegativeWalletWarningState {
  const isNegative = availableBalance < 0;
  const isBlocked = availableBalance < negativeWalletLimit;
  const amountNeededToClear = isNegative ? Math.abs(availableBalance) : 0;
  const amountNeededToUnblock = isBlocked ? negativeWalletLimit - availableBalance : 0;

  return {
    isNegative,
    isBlocked,
    amountNeededToClear,
    amountNeededToUnblock,
    severity: isBlocked ? "blocked" : isNegative ? "warning" : "none",
  };
}

export function previewShopSlug(shopName: string): string {
  const cleaned = shopName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (cleaned || "my-shop").slice(0, 72);
}
