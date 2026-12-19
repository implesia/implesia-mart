import type { DeliveryZone } from "@/lib/mart-api/delivery";

export type CheckoutDeliveryZoneOption = {
  id: DeliveryZone;
  labelEn: string;
  labelBn: string;
  hintEn: string;
  hintBn: string;
  defaultDistrict: string;
};

/**
 * Simplified 3-zone delivery selector shared by main checkout (/checkout)
 * and partner storefront checkout (/s/<slug>/checkout & landing funnel).
 */
export const CHECKOUT_DELIVERY_ZONES: readonly CheckoutDeliveryZoneOption[] = [
  {
    id: "inside",
    labelEn: "Inside Dhaka",
    labelBn: "ঢাকার ভেতরে",
    hintEn: "Dhaka North & South City",
    hintBn: "ঢাকা উত্তর ও দক্ষিণ সিটি",
    defaultDistrict: "Inside Dhaka",
  },
  {
    id: "suburban",
    labelEn: "Dhaka Suburban",
    labelBn: "ঢাকার শহরতলি",
    hintEn: "Savar, Ashulia, Gazipur, Keraniganj, Narayanganj",
    hintBn: "সাভার, আশুলিয়া, গাজীপুর, কেরানীগঞ্জ, নারায়ণগঞ্জ",
    defaultDistrict: "Dhaka Suburban",
  },
  {
    id: "outside",
    labelEn: "Outside Dhaka",
    labelBn: "ঢাকার বাইরে",
    hintEn: "All areas outside the above",
    hintBn: "উপরের এলাকাগুলো বাদে বাকি সব",
    defaultDistrict: "Outside Dhaka",
  },
] as const;

export const SUBURBAN_AREAS_EN = [
  "Savar",
  "Ashulia",
  "Gazipur",
  "Keraniganj",
  "Narayanganj",
] as const;

export const SUBURBAN_AREAS_BN = [
  "সাভার",
  "আশুলিয়া",
  "গাজীপুর",
  "কেরানীগঞ্জ",
  "নারায়ণগঞ্জ",
] as const;

export function defaultDistrictForZone(zone: DeliveryZone): string {
  const match = CHECKOUT_DELIVERY_ZONES.find((z) => z.id === zone);
  return match?.defaultDistrict ?? "Outside Dhaka";
}

export function deliveryZoneLabel(zone: DeliveryZone, locale: "bn" | "en"): string {
  const match = CHECKOUT_DELIVERY_ZONES.find((z) => z.id === zone);
  if (!match) return zone;
  return locale === "en" ? match.labelEn : match.labelBn;
}

export function deliveryZoneHint(zone: DeliveryZone, locale: "bn" | "en"): string {
  const match = CHECKOUT_DELIVERY_ZONES.find((z) => z.id === zone);
  if (!match) return "";
  return locale === "en" ? match.hintEn : match.hintBn;
}
