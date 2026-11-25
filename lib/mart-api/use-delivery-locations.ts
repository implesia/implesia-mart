"use client";

import { useEffect, useMemo, useState } from "react";

import {
  getAreaSuggestions,
  getDistrictSuggestions,
  getPublicDeliveryLocations,
  type DeliveryLocationsCatalog,
} from "@/lib/mart-api/delivery";

const EMPTY: DeliveryLocationsCatalog = {
  provider: "steadfast",
  districts: [],
  totalAreas: 0,
};

/**
 * Non-blocking hook that fetches cached Steadfast delivery districts & thanas.
 * Always falls back cleanly to empty arrays so free-text input never blocks.
 */
export function useDeliveryLocations(district: string) {
  const [catalog, setCatalog] = useState<DeliveryLocationsCatalog>(EMPTY);

  useEffect(() => {
    let cancelled = false;
    void getPublicDeliveryLocations().then((next) => {
      if (!cancelled) setCatalog(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const districts = useMemo(() => getDistrictSuggestions(catalog), [catalog]);
  const areas = useMemo(
    () => getAreaSuggestions(catalog, district),
    [catalog, district],
  );

  return {
    districts,
    areas,
    hasSyncedLocations: catalog.districts.length > 0,
  };
}
