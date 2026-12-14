export const MAX_DROPSHIPPER_CATALOG_PAGE_SIZE = 60;

/**
 * Clamp dropshipper catalog page_size to the backend's [1, 60] contract so no
 * caller can trigger a 422 validation error.
 */
export function clampCatalogPageSize(pageSize?: number): number | undefined {
  if (pageSize === undefined || !Number.isFinite(pageSize)) return undefined;
  return Math.min(MAX_DROPSHIPPER_CATALOG_PAGE_SIZE, Math.max(1, Math.trunc(pageSize)));
}

export type StoreProductPriceValidation =
  | { valid: true; normalizedPrice: number; minPrice: number }
  | { valid: false; error: string; minPrice: number };

/**
 * Validate an editable selling price in My Store Products against wholesale /
 * min_sell_price / max_sell_price bounds before sending PATCH.
 */
export function validateStoreProductSellingPrice(params: {
  source: "implesia" | "external";
  rawValue: string | number;
  wholesalePrice: number | null;
  minSellPrice?: number | null;
  maxSellPrice?: number | null;
}): StoreProductPriceValidation {
  const num =
    typeof params.rawValue === "number"
      ? params.rawValue
      : Number(String(params.rawValue).trim());

  const floorPrice =
    params.source === "implesia"
      ? Math.max(
          params.wholesalePrice ?? 0,
          params.minSellPrice ?? 0,
          1,
        )
      : 1;

  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 1) {
    return {
      valid: false,
      minPrice: floorPrice,
      error: `Enter a valid whole number price (at least ৳${floorPrice}).`,
    };
  }

  if (params.source === "implesia") {
    if (params.wholesalePrice !== null && num < params.wholesalePrice) {
      return {
        valid: false,
        minPrice: floorPrice,
        error: `Selling price cannot be below wholesale price (৳${params.wholesalePrice}).`,
      };
    }
    if (params.minSellPrice != null && num < params.minSellPrice) {
      return {
        valid: false,
        minPrice: floorPrice,
        error: `Selling price must be at least ৳${params.minSellPrice}.`,
      };
    }
    if (params.maxSellPrice != null && num > params.maxSellPrice) {
      return {
        valid: false,
        minPrice: floorPrice,
        error: `Selling price cannot exceed ৳${params.maxSellPrice}.`,
      };
    }
  }

  return { valid: true, normalizedPrice: num, minPrice: floorPrice };
}
