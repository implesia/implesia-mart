import type { Product } from "@/app/(client)/_data/products/catalog-meta";
import { cardToProduct } from "@/lib/mart-api/catalog-product";
import {
  CATALOG_PAGE_SIZE,
  interpretPublicCatalog,
  toApiSearchParams,
  type CatalogSearch,
} from "@/lib/mart-api/catalog-query";
import { publicRequestInit } from "@/lib/mart-api/public-request";

const API = process.env.NEXT_PUBLIC_MART_API_URL ?? "http://127.0.0.1:8001";

export type ClientCatalogBatch = {
  products: Product[];
  total: number;
  page: number;
  pages: number;
};

/**
 * Fetches a single page of public catalog products from the browser for infinite scroll.
 */
export async function fetchClientCatalogPage(
  search: CatalogSearch,
  page: number,
  signal?: AbortSignal,
): Promise<ClientCatalogBatch> {
  const params = toApiSearchParams(search, { page, pageSize: CATALOG_PAGE_SIZE });
  const response = await fetch(
    `${API}/api/v1/products?${params}`,
    publicRequestInit({ signal }),
  );
  if (!response.ok) {
    throw new Error(`Catalog request failed (${response.status})`);
  }
  const body: unknown = await response.json();
  const parsed = interpretPublicCatalog(body);
  if (!parsed) {
    throw new Error("Unexpected catalog response");
  }
  return {
    products: parsed.items.map(cardToProduct),
    total: parsed.total,
    page: parsed.page || page,
    pages: parsed.pages,
  };
}

/** Appends incoming products while preserving order and preventing duplicate IDs. */
export function mergeUniqueProducts(
  existing: readonly Product[],
  incoming: readonly Product[],
): Product[] {
  if (incoming.length === 0) return [...existing];
  const seen = new Set(existing.map((item) => item.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}
