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
  locale?: "bn" | "en";
}): StoreProductPriceValidation {
  const isBn = (params.locale ?? "bn") === "bn";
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
      error: isBn
        ? `সঠিক পূর্ণসংখ্যার মূল্য দিন (সর্বনিম্ন ৳${floorPrice})।`
        : `Enter a valid whole number price (at least ৳${floorPrice}).`,
    };
  }

  if (params.source === "implesia") {
    if (params.wholesalePrice !== null && num < params.wholesalePrice) {
      return {
        valid: false,
        minPrice: floorPrice,
        error: isBn
          ? `বিক্রয় মূল্য পাইকারি মূল্যের (৳${params.wholesalePrice}) চেয়ে কম হতে পারবে না।`
          : `Selling price cannot be below wholesale price (৳${params.wholesalePrice}).`,
      };
    }
    if (params.minSellPrice != null && num < params.minSellPrice) {
      return {
        valid: false,
        minPrice: floorPrice,
        error: isBn
          ? `বিক্রয় মূল্য অন্তত ৳${params.minSellPrice} হতে হবে।`
          : `Selling price must be at least ৳${params.minSellPrice}.`,
      };
    }
    if (params.maxSellPrice != null && num > params.maxSellPrice) {
      return {
        valid: false,
        minPrice: floorPrice,
        error: isBn
          ? `বিক্রয় মূল্য ৳${params.maxSellPrice}-এর বেশি হতে পারবে না।`
          : `Selling price cannot exceed ৳${params.maxSellPrice}.`,
      };
    }
  }

  return { valid: true, normalizedPrice: num, minPrice: floorPrice };
}
