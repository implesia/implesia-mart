import {
  MartApiError,
  authorizedFetch,
  publicFetch,
} from "@/lib/mart-api/products";

export type DeliveryZone = "inside" | "suburban" | "outside";

export type DeliveryDistrictLocation = {
  name: string;
  areas: string[];
};

export type DeliveryLocationsCatalog = {
  provider: string;
  districts: DeliveryDistrictLocation[];
  totalAreas: number;
};

const EMPTY_LOCATIONS: DeliveryLocationsCatalog = {
  provider: "steadfast",
  districts: [],
  totalAreas: 0,
};

const DISTRICT_ALIASES: Record<string, string> = {
  ঢাকা: "dhaka",
  "ঢাকা জেলা": "dhaka",
  "ঢাকা শহর": "dhaka",
  চট্টগ্রাম: "chattogram",
  সিলেট: "sylhet",
  রাজশাহী: "rajshahi",
  খুলনা: "khulna",
  বরিশাল: "barishal",
  রংপুর: "rangpur",
  ময়মনসিংহ: "mymensingh",
  গাজীপুর: "gazipur",
  নারায়ণগঞ্জ: "narayanganj",
  কুমিল্লা: "cumilla",
};

let locationsCache: { data: DeliveryLocationsCatalog; expiresAt: number } | null = null;
let locationsInflight: Promise<DeliveryLocationsCatalog> | null = null;
const LOCATIONS_CACHE_MS = 5 * 60 * 1000;

export function resetDeliveryLocationsCache() {
  locationsCache = null;
  locationsInflight = null;
}

export function normalizeDistrictLookup(input: string): string {
  const trimmed = input.trim().toLocaleLowerCase("en-US");
  if (!trimmed) return "";
  return DISTRICT_ALIASES[trimmed] ?? trimmed;
}

export function getDistrictSuggestions(catalog: DeliveryLocationsCatalog): string[] {
  return catalog.districts.map((d) => d.name);
}

export function getAreaSuggestions(
  catalog: DeliveryLocationsCatalog,
  district: string,
): string[] {
  const needle = normalizeDistrictLookup(district);
  if (!needle) return [];
  const exact = catalog.districts.find(
    (d) => d.name.trim().toLocaleLowerCase("en-US") === needle,
  );
  if (exact) return exact.areas;
  // Support Chittagong / Chattogram or Comilla / Cumilla partial prefix matches
  const partial = catalog.districts.find((d) =>
    d.name.trim().toLocaleLowerCase("en-US").startsWith(needle),
  );
  return partial ? partial.areas : [];
}

/**
 * Fetch cached delivery districts & thanas synced from Steadfast.
 * Never throws: returns an empty catalog on any network/API error so checkout
 * and address forms never block free-text entry.
 */
export async function getPublicDeliveryLocations(): Promise<DeliveryLocationsCatalog> {
  const now = Date.now();
  if (locationsCache && locationsCache.expiresAt > now) {
    return locationsCache.data;
  }
  if (locationsInflight) return locationsInflight;

  locationsInflight = (async () => {
    try {
      const response = await publicFetch("/api/v1/delivery/locations");
      if (!response.ok) return EMPTY_LOCATIONS;
      const body = (await response.json()) as {
        provider?: string;
        districts?: Array<{ name?: unknown; areas?: unknown }>;
        total_areas?: unknown;
      };
      const districts: DeliveryDistrictLocation[] = Array.isArray(body.districts)
        ? body.districts
            .filter((d) => typeof d?.name === "string" && d.name.trim().length > 0)
            .map((d) => ({
              name: String(d.name).trim(),
              areas: Array.isArray(d.areas)
                ? d.areas
                    .filter((a) => typeof a === "string" && a.trim().length > 0)
                    .map((a) => String(a).trim())
                : [],
            }))
        : [];
      const data: DeliveryLocationsCatalog = {
        provider: typeof body.provider === "string" ? body.provider : "steadfast",
        districts,
        totalAreas:
          typeof body.total_areas === "number"
            ? body.total_areas
            : districts.reduce((sum, d) => sum + d.areas.length, 0),
      };
      locationsCache = { data, expiresAt: Date.now() + LOCATIONS_CACHE_MS };
      return data;
    } catch {
      return EMPTY_LOCATIONS;
    } finally {
      locationsInflight = null;
    }
  })();

  return locationsInflight;
}

export const DEFAULT_SUBURBAN_PLACES = [
  "Savar",
  "Ashulia",
  "Gazipur",
  "Keraniganj",
  "Narayanganj",
] as const;

export type DeliveryRates = {
  insideDhaka: number;
  dhakaSuburban: number;
  outsideDhaka: number;
  insideEnabled: boolean;
  suburbanEnabled: boolean;
  outsideEnabled: boolean;
  weightPricingEnabled: boolean;
  baseWeightGrams: number;
  extraWeightStepGrams: number;
  extraFeeInside: number;
  extraFeeSuburban: number;
  extraFeeOutside: number;
  packagingWeightGrams: number;
  defaultProductWeightGrams: number;
  suburbanPlaces?: string[];
};

type ApiRates = {
  inside_dhaka: number;
  dhaka_suburban: number;
  outside_dhaka: number;
  inside_enabled?: boolean;
  suburban_enabled?: boolean;
  outside_enabled?: boolean;
  weight_pricing_enabled?: boolean;
  base_weight_grams?: number;
  extra_weight_step_grams?: number;
  extra_fee_inside?: number;
  extra_fee_suburban?: number;
  extra_fee_outside?: number;
  packaging_weight_grams?: number;
  default_product_weight_grams?: number;
  suburban_places?: string[];
};

export function zoneEnabled(rates: DeliveryRates, zone: DeliveryZone) {
  if (zone === "inside") return rates.insideEnabled;
  if (zone === "suburban") return rates.suburbanEnabled;
  return rates.outsideEnabled;
}

function mapRates(body: ApiRates): DeliveryRates {
  return {
    insideDhaka: body.inside_dhaka,
    dhakaSuburban: body.dhaka_suburban,
    outsideDhaka: body.outside_dhaka,
    insideEnabled: body.inside_enabled ?? true,
    suburbanEnabled: body.suburban_enabled ?? true,
    outsideEnabled: body.outside_enabled ?? true,
    weightPricingEnabled: body.weight_pricing_enabled ?? true,
    baseWeightGrams: body.base_weight_grams ?? 1000,
    extraWeightStepGrams: body.extra_weight_step_grams ?? 1000,
    extraFeeInside: body.extra_fee_inside ?? 20,
    extraFeeSuburban: body.extra_fee_suburban ?? 20,
    extraFeeOutside: body.extra_fee_outside ?? 20,
    packagingWeightGrams: body.packaging_weight_grams ?? 0,
    defaultProductWeightGrams: body.default_product_weight_grams ?? 500,
    suburbanPlaces: Array.isArray(body.suburban_places)
      ? body.suburban_places.filter((p): p is string => typeof p === "string" && p.trim().length > 0)
      : [...DEFAULT_SUBURBAN_PLACES],
  };
}

async function readError(response: Response, fallback: string) {
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    if (body.error?.message) return body.error.message;
  } catch {
    /* not the API envelope */
  }
  if (response.status === 401) return "Sign in again to change delivery rates.";
  if (response.status === 403)
    return "You do not have permission to change delivery rates.";
  return fallback;
}

export async function getPublicDeliveryRates() {
  const response = await publicFetch("/api/v1/delivery");
  if (!response.ok) {
    throw new MartApiError("Delivery rates could not be loaded.");
  }
  return mapRates((await response.json()) as ApiRates);
}

export async function getAdminDeliveryRates() {
  const response = await authorizedFetch("/api/v1/admin/delivery");
  if (!response.ok) {
    throw new MartApiError(
      await readError(response, "Delivery rates could not be loaded."),
    );
  }
  return mapRates((await response.json()) as ApiRates);
}

export async function saveAdminDeliveryRates(rates: DeliveryRates) {
  const response = await authorizedFetch("/api/v1/admin/delivery", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      inside_dhaka: rates.insideDhaka,
      dhaka_suburban: rates.dhakaSuburban,
      outside_dhaka: rates.outsideDhaka,
      inside_enabled: rates.insideEnabled,
      suburban_enabled: rates.suburbanEnabled,
      outside_enabled: rates.outsideEnabled,
      weight_pricing_enabled: rates.weightPricingEnabled,
      base_weight_grams: rates.baseWeightGrams,
      extra_weight_step_grams: rates.extraWeightStepGrams,
      extra_fee_inside: rates.extraFeeInside,
      extra_fee_suburban: rates.extraFeeSuburban,
      extra_fee_outside: rates.extraFeeOutside,
      packaging_weight_grams: rates.packagingWeightGrams,
      default_product_weight_grams: rates.defaultProductWeightGrams,
      ...(rates.suburbanPlaces !== undefined
        ? { suburban_places: rates.suburbanPlaces }
        : {}),
    }),
  });
  if (!response.ok) {
    throw new MartApiError(
      await readError(response, "Delivery rates could not be saved."),
    );
  }
  return mapRates((await response.json()) as ApiRates);
}
