import { MartApiError } from "@/lib/mart-api/products";

export type AdminReviewProduct = {
  id: string;
  name: string;
  slug: string;
  thumbnail: string | null;
};

export type AdminReviewCustomer = {
  id: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
};

export type AdminReview = {
  id: string;
  rating: number;
  headline: string;
  comment: string;
  isVerifiedPurchase: boolean;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  product: AdminReviewProduct;
  customer: AdminReviewCustomer;
};

export type AdminReviewOverview = {
  totalReviews: number;
  averageRating: number;
  publishedCount: number;
  hiddenCount: number;
  fiveStarPercent: number;
  ratingDistribution: Record<string, number>;
  productsWithReviewsCount: number;
  recentReviews: AdminReview[];
};

export type AdminReviewList = {
  items: AdminReview[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};

export type AdminProductReviewSummary = {
  productId: string;
  name: string;
  slug: string;
  thumbnail: string | null;
  reviewCount: number;
  averageRating: number;
  publishedCount: number;
  hiddenCount: number;
  latestReviewAt: string | null;
};

export type AdminProductReviewSummaryList = {
  items: AdminProductReviewSummary[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};

type ApiAdminReview = {
  id: string;
  rating: number;
  headline: string;
  comment: string;
  is_verified_purchase: boolean;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  product: {
    id: string;
    name: string;
    slug: string;
    thumbnail: string | null;
  };
  customer: {
    id: string;
    full_name: string;
    phone: string | null;
    avatar_url: string | null;
  };
};

function mapReview(raw: ApiAdminReview): AdminReview {
  return {
    id: raw.id,
    rating: raw.rating,
    headline: raw.headline,
    comment: raw.comment,
    isVerifiedPurchase: raw.is_verified_purchase,
    isPublished: raw.is_published,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    product: {
      id: raw.product.id,
      name: raw.product.name,
      slug: raw.product.slug,
      thumbnail: raw.product.thumbnail,
    },
    customer: {
      id: raw.customer.id,
      fullName: raw.customer.full_name,
      phone: raw.customer.phone,
      avatarUrl: raw.customer.avatar_url,
    },
  };
}

async function parseError(response: Response): Promise<MartApiError> {
  let message = `Request failed (${response.status})`;
  let code: string | null = null;
  try {
    const body = (await response.json()) as {
      error?: { message?: string; code?: string };
      detail?: string;
    };
    if (body.error?.message) message = body.error.message;
    else if (typeof body.detail === "string") message = body.detail;
    if (body.error?.code) code = body.error.code;
  } catch {
    /* ignore */
  }
  return new MartApiError(message, { code });
}

export async function fetchAdminReviewsOverview(): Promise<AdminReviewOverview> {
  const response = await fetch("/api/proxy/api/v1/admin/reviews/overview", {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) throw await parseError(response);
  const body = (await response.json()) as {
    total_reviews: number;
    average_rating: number;
    published_count: number;
    hidden_count: number;
    five_star_percent: number;
    rating_distribution: Record<string, number>;
    products_with_reviews_count: number;
    recent_reviews: ApiAdminReview[];
  };
  return {
    totalReviews: body.total_reviews,
    averageRating: body.average_rating,
    publishedCount: body.published_count,
    hiddenCount: body.hidden_count,
    fiveStarPercent: body.five_star_percent,
    ratingDistribution: body.rating_distribution,
    productsWithReviewsCount: body.products_with_reviews_count,
    recentReviews: body.recent_reviews.map(mapReview),
  };
}

export async function fetchAdminReviews(params: {
  productId?: string | null;
  rating?: number | null;
  isPublished?: boolean | null;
  q?: string;
  sort?: "newest" | "oldest" | "highest" | "lowest";
  page?: number;
  pageSize?: number;
}): Promise<AdminReviewList> {
  const qs = new URLSearchParams();
  if (params.productId) qs.set("product_id", params.productId);
  if (params.rating) qs.set("rating", String(params.rating));
  if (params.isPublished !== undefined && params.isPublished !== null) {
    qs.set("is_published", String(params.isPublished));
  }
  if (params.q && params.q.trim()) qs.set("q", params.q.trim());
  if (params.sort) qs.set("sort", params.sort);
  qs.set("page", String(params.page ?? 1));
  qs.set("page_size", String(params.pageSize ?? 20));

  const response = await fetch(`/api/proxy/api/v1/admin/reviews?${qs.toString()}`, {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) throw await parseError(response);
  const body = (await response.json()) as {
    items: ApiAdminReview[];
    total: number;
    page: number;
    page_size: number;
    pages: number;
  };
  return {
    items: body.items.map(mapReview),
    total: body.total,
    page: body.page,
    pageSize: body.page_size,
    pages: body.pages,
  };
}

export async function fetchAdminReviewsByProduct(params: {
  q?: string;
  page?: number;
  pageSize?: number;
}): Promise<AdminProductReviewSummaryList> {
  const qs = new URLSearchParams();
  if (params.q && params.q.trim()) qs.set("q", params.q.trim());
  qs.set("page", String(params.page ?? 1));
  qs.set("page_size", String(params.pageSize ?? 20));

  const response = await fetch(
    `/api/proxy/api/v1/admin/reviews/by-product?${qs.toString()}`,
    {
      credentials: "same-origin",
      cache: "no-store",
    },
  );
  if (!response.ok) throw await parseError(response);
  const body = (await response.json()) as {
    items: Array<{
      product_id: string;
      name: string;
      slug: string;
      thumbnail: string | null;
      review_count: number;
      average_rating: number;
      published_count: number;
      hidden_count: number;
      latest_review_at: string | null;
    }>;
    total: number;
    page: number;
    page_size: number;
    pages: number;
  };
  return {
    items: body.items.map((item) => ({
      productId: item.product_id,
      name: item.name,
      slug: item.slug,
      thumbnail: item.thumbnail,
      reviewCount: item.review_count,
      averageRating: item.average_rating,
      publishedCount: item.published_count,
      hiddenCount: item.hidden_count,
      latestReviewAt: item.latest_review_at,
    })),
    total: body.total,
    page: body.page,
    pageSize: body.page_size,
    pages: body.pages,
  };
}

export async function updateAdminReview(
  reviewId: string,
  payload: {
    rating?: number;
    headline?: string;
    comment?: string;
    isPublished?: boolean;
  },
): Promise<AdminReview> {
  const body: Record<string, unknown> = {};
  if (payload.rating !== undefined) body.rating = payload.rating;
  if (payload.headline !== undefined) body.headline = payload.headline;
  if (payload.comment !== undefined) body.comment = payload.comment;
  if (payload.isPublished !== undefined) body.is_published = payload.isPublished;

  const response = await fetch(`/api/proxy/api/v1/admin/reviews/${reviewId}`, {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await parseError(response);
  return mapReview((await response.json()) as ApiAdminReview);
}

export async function deleteAdminReview(reviewId: string): Promise<void> {
  const response = await fetch(`/api/proxy/api/v1/admin/reviews/${reviewId}`, {
    method: "DELETE",
    credentials: "same-origin",
  });
  if (!response.ok) throw await parseError(response);
}
