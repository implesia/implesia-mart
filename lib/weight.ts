/**
 * Pure weight formatting and admin preview helpers (integer grams).
 * Storefront checkout & cart totals always come from the Mart API.
 */

export type WeightUnit = "g" | "kg";

export type WeightSlabConfig = {
  insideDhaka: number;
  dhakaSuburban: number;
  outsideDhaka: number;
  weightPricingEnabled: boolean;
  baseWeightGrams: number;
  extraWeightStepGrams: number;
  extraFeeInside: number;
  extraFeeSuburban: number;
  extraFeeOutside: number;
  packagingWeightGrams: number;
  defaultProductWeightGrams: number;
};

/**
 * Formats integer grams for display:
 * - null / undefined / < 0 -> ""
 * - < 1000 -> "450 g"
 * - >= 1000 -> "1 kg", "1.25 kg", "2.5 kg" (strips trailing zeroes)
 */
export function formatWeight(grams: number | null | undefined): string {
  if (grams == null || !Number.isFinite(grams) || grams < 0) return "";
  const rounded = Math.round(grams);
  if (rounded < 1000) return `${rounded} g`;
  const kg = rounded / 1000;
  const formatted = Number(kg.toFixed(2)).toString();
  return `${formatted} kg`;
}

/** Converts a user input value ("250", "1.5") + unit ("g" | "kg") to integer grams, or null if invalid/empty. */
export function weightInputToGrams(raw: string, unit: WeightUnit): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return null;
  const grams = unit === "kg" ? Math.round(num * 1000) : Math.round(num);
  if (grams > 500_000) return null;
  return grams;
}

/** Picks the cleanest initial input value and unit for an existing `weightGrams` value. */
export function gramsToWeightInput(grams: number | null | undefined): {
  value: string;
  unit: WeightUnit;
} {
  if (grams == null || !Number.isFinite(grams) || grams < 0) {
    return { value: "", unit: "g" };
  }
  const rounded = Math.round(grams);
  if (rounded >= 1000 && rounded % 100 === 0) {
    return { value: Number((rounded / 1000).toFixed(2)).toString(), unit: "kg" };
  }
  return { value: String(rounded), unit: "g" };
}

/**
 * Admin-only live preview calculator matching backend `calculate_weight_shipping`.
 */
export function estimateZoneFeeForWeight(
  zone: "inside" | "suburban" | "outside",
  weightGrams: number,
  config: WeightSlabConfig,
  includePackaging = true,
): { totalFee: number; baseFee: number; extraFee: number; extraSteps: number; effectiveGrams: number } {
  const baseFee =
    zone === "inside"
      ? config.insideDhaka
      : zone === "suburban"
        ? config.dhakaSuburban
        : config.outsideDhaka;
  const extraPerStep =
    zone === "inside"
      ? config.extraFeeInside
      : zone === "suburban"
        ? config.extraFeeSuburban
        : config.extraFeeOutside;
  const effectiveGrams = Math.max(
    0,
    Math.round(weightGrams) + (includePackaging ? Math.max(0, config.packagingWeightGrams) : 0),
  );
  if (!config.weightPricingEnabled || effectiveGrams <= config.baseWeightGrams) {
    return { totalFee: baseFee, baseFee, extraFee: 0, extraSteps: 0, effectiveGrams };
  }
  const step = Math.max(1, config.extraWeightStepGrams);
  const extraSteps = Math.ceil((effectiveGrams - config.baseWeightGrams) / step);
  const extraFee = extraSteps * Math.max(0, extraPerStep);
  return {
    totalFee: baseFee + extraFee,
    baseFee,
    extraFee,
    extraSteps,
    effectiveGrams,
  };
}

/** Formats the server-returned checkout delivery breakdown helper text. */
export function formatShippingBreakdownNote(params: {
  baseShipping: number;
  extraWeightShipping: number;
  baseWeightGrams?: number;
}): string | null {
  if (params.extraWeightShipping <= 0) return null;
  const baseWeightLabel = formatWeight(params.baseWeightGrams ?? 1000) || "1 kg";
  return `Base ৳${params.baseShipping.toLocaleString("en-US")} (up to ${baseWeightLabel}) + ৳${params.extraWeightShipping.toLocaleString("en-US")} extra weight`;
}

