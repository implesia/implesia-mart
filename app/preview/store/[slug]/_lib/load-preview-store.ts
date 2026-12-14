import { proxyCustomerRequest } from "@/lib/auth/customer-bff";
import {
  getPublicStoreDraftPreview,
  getPublicStoreDraftPreviewProduct,
  getPublicStoreDraftPreviewProducts,
  getPublicStoreReviews,
  type PublicStoreProduct,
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
    const tok = signedToken.trim();
    const store = await getPublicStoreDraftPreview(norm, tok);
    if (!store) return null;
    const [products, reviewsRes] = await Promise.all([
      getPublicStoreDraftPreviewProducts(store.slug, tok, { page: 1, pageSize: 60 }).catch(
        () => EMPTY_PRODUCTS,
      ),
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

/**
 * Load a single active product inside `/preview/store/[slug]/products/[productSlug]`
 * or `/preview/store/[slug]/lp/[productSlug]` — works even before the store is published.
 */
export async function loadPreviewStoreProduct(
  slug: string,
  productSlug: string,
  signedToken?: string,
): Promise<PublicStoreProduct | null> {
  const norm = slug.trim().toLowerCase();
  const prodSlug = productSlug.trim();
  if (!norm || !prodSlug) return null;

  if (signedToken && signedToken.trim()) {
    return getPublicStoreDraftPreviewProduct(norm, prodSlug, signedToken.trim());
  }

  try {
    const { response } = await proxyCustomerRequest(
      `/api/v1/dropshipper/store/preview/products/${encodeURIComponent(prodSlug)}`,
      { method: "GET" },
    );
    if (!response.ok) return null;
    return (await response.json()) as PublicStoreProduct;
  } catch {
    return null;
  }
}
