import { proxyCustomerRequest } from "@/lib/auth/customer-bff";
import {
  getPublicStoreDraftPreview,
  getPublicStoreProducts,
  getPublicStoreReviews,
  type PublicStoreProductListResponse,
  type PublicStoreReviewItem,
  type PublicStorefront,
} from "@/lib/mart-api/public-stores";

export type PreviewStoreData = {
  store: PublicStorefront;
  products: PublicStoreProductListResponse;
  reviews: PublicStoreReviewItem[];
};

const EMPTY_PRODUCTS: PublicStoreProductListResponse = {
  items: [],
  total: 0,
  page: 1,
  page_size: 60,
  pages: 0,
};

/**
 * Draft preview loader. Imported only by `/preview/store/[slug]` pages.
 * Do not import this from the cacheable `/s/[slug]` tree: the owner path
 * reads the customer session.
 */
export async function loadPreviewStore(
  slug: string,
  signedToken?: string,
): Promise<PreviewStoreData | null> {
  const norm = slug.trim().toLowerCase();
  if (!norm) return null;

  if (signedToken && signedToken.trim()) {
    const store = await getPublicStoreDraftPreview(norm, signedToken.trim());
    if (!store) return null;
    const [products, reviewsRes] = await Promise.all([
      getPublicStoreProducts(store.slug, { page: 1, pageSize: 60 }).catch(() => EMPTY_PRODUCTS),
      getPublicStoreReviews(store.slug, { limit: 12 }).catch(() => ({
        items: [],
        total: 0,
        average_rating: 0,
      })),
    ]);
    return { store, products, reviews: reviewsRes.items };
  }

  try {
    const { response } = await proxyCustomerRequest("/api/v1/dropshipper/store/preview", {
      method: "GET",
    });
    if (!response.ok) return null;
    const store = (await response.json()) as PublicStorefront;
    if (!store?.slug || store.slug.toLowerCase() !== norm) return null;

    const { response: prodRes } = await proxyCustomerRequest(
      "/api/v1/dropshipper/store/preview/products?page=1&page_size=60",
      { method: "GET" },
    );
    const products: PublicStoreProductListResponse = prodRes.ok
      ? ((await prodRes.json()) as PublicStoreProductListResponse)
      : EMPTY_PRODUCTS;

    return { store, products, reviews: [] };
  } catch {
    return null;
  }
}
