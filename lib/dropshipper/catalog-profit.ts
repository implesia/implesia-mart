export type CatalogProfitSummary = {
  sellingPrice: number;
  wholesalePrice: number;
  estimatedFees: number;
  netProfit: number;
  marginPercent: number;
  isLoss: boolean;
  isLowMargin: boolean;
};

/**
 * Computes live net profit and margin percentage for a catalog product
 * based on partner selling price, wholesale cost, and estimated platform/packaging fees.
 */
export function computeCatalogProfitSummary(params: {
  sellingPrice: number;
  wholesalePrice: number;
  estimatedFees?: number;
}): CatalogProfitSummary {
  const selling = Number.isFinite(params.sellingPrice) ? Math.round(params.sellingPrice) : 0;
  const wholesale = Number.isFinite(params.wholesalePrice) ? Math.round(params.wholesalePrice) : 0;
  const fees = Number.isFinite(params.estimatedFees) ? Math.round(params.estimatedFees ?? 0) : 0;
  const netProfit = selling - wholesale - fees;
  const marginPercent = selling > 0 ? Math.round((netProfit / selling) * 1000) / 10 : 0;
  return {
    sellingPrice: selling,
    wholesalePrice: wholesale,
    estimatedFees: fees,
    netProfit,
    marginPercent,
    isLoss: netProfit < 0,
    isLowMargin: netProfit >= 0 && marginPercent < 10,
  };
}

export function formatCatalogWarrantySummary(params: {
  warrantyMonths?: number;
  warrantyType?: string;
  locale: "bn" | "en";
}): string {
  const months = Math.max(0, Math.trunc(params.warrantyMonths ?? 0));
  const type = (params.warrantyType ?? "none").toLowerCase();
  const isBn = params.locale === "bn";
  if (months <= 0 || type === "none") {
    return isBn ? "ওয়ারেন্টি নেই" : "No Warranty";
  }
  const typeLabelEn =
    type === "replacement"
      ? "Replacement"
      : type === "service"
        ? "Service"
        : type === "brand"
          ? "Brand"
          : "Warranty";
  const typeLabelBn =
    type === "replacement"
      ? "রিপ্লেসমেন্ট"
      : type === "service"
        ? "সার্ভিস"
        : type === "brand"
          ? "ব্র্যান্ড"
          : "ওয়ারেন্টি";
  if (isBn) {
    return `${months} মাসের ${typeLabelBn} ওয়ারেন্টি`;
  }
  return `${months}-Month ${typeLabelEn} Warranty`;
}
