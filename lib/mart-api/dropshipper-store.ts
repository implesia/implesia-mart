/**
 * Typed Dropshipper Storefront Builder API client (/api/dropshipper/store/* BFF).
 */

import { DropshipperApiError } from "@/lib/mart-api/dropshipper";
import { mediaUrl } from "@/lib/mart-api/media-url";
import { parseApiErrorBody } from "@/lib/mart-api/parse-api-error";

export type StoreTemplateId = "modern_tech" | "minimal_boutique" | "flash_deal";

export type StoreSectionType =
  | "hero"
  | "trust_badges"
  | "featured_products"
  | "categories"
  | "all_products"
  | "promo_banner"
  | "reviews";

export type StoreThemeConfig = {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  buttonColor: string;
  buttonTextColor: string;
  headerBg: string;
  backgroundColor: string;
};

export type StoreBrandConfig = {
  shopName: string;
  tagline: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  announcementText: string;
  announcementEnabled: boolean;
};

export type StoreHeroConfig = {
  title: string;
  subtitle: string;
  ctaText: string;
  ctaHref: string;
  bannerImageUrl: string | null;
  mobileBannerUrl: string | null;
};

export type StoreSectionConfig = {
  id: string;
  type: StoreSectionType;
  enabled: boolean;
  title: string;
  subtitle: string;
  order: number;
};

export type StoreNavLink = {
  label: string;
  href: string;
};

export type StoreNavbarConfig = {
  links: StoreNavLink[];
  showSearch: boolean;
  showCart: boolean;
  sticky: boolean;
};

export type StoreFooterConfig = {
  aboutText: string;
  quickLinks: StoreNavLink[];
  showSocial: boolean;
  showWhatsapp: boolean;
  copyrightText: string;
};

export type StorePagesConfig = {
  about: string;
  faq: string;
  returnPolicy: string;
  privacyPolicy: string;
};

export type StorePublishBlockerCode =
  | "partner_not_approved"
  | "partner_suspended"
  | "plan_hold"
  | "no_products"
  | "shop_name_missing"
  | "shop_phone_missing";

export type StorePublishBlocker = {
  code: StorePublishBlockerCode;
  message: string;
  messageBn: string;
};

export type StorePublishReadiness = {
  canPublish: boolean;
  isPublished: boolean;
  publishedAt: string | null;
  partnerStatus: string;
  activeProductsCount: number;
  blockers: StorePublishBlocker[];
};

export type DropshipperStore = {
  id: string;
  dropshipperId: string;
  profileId: string;
  slug: string;
  isPublished: boolean;
  publishedAt: string | null;
  publishReadiness: StorePublishReadiness | null;
  templateId: StoreTemplateId;
  defaultLanguage: "bn" | "en";
  themeConfig: StoreThemeConfig;
  brandConfig: StoreBrandConfig;
  heroConfig: StoreHeroConfig;
  sectionsConfig: StoreSectionConfig[];
  navbarConfig: StoreNavbarConfig | null;
  footerConfig: StoreFooterConfig | null;
  pagesConfig: StorePagesConfig | null;
  seoTitle: string;
  seoDescription: string;
  seoOgImageUrl: string | null;
  googleSiteVerification: string | null;
  bingSiteVerification: string | null;
  metaPixelId: string | null;
  hasMetaCapiToken: boolean;
  metaTestEventCode: string | null;
  gtmId: string | null;
  ga4MeasurementId: string | null;
  tiktokPixelId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DropshipperStoreProduct = {
  id: string;
  storeId: string;
  productId: string;
  productSlug: string;
  title: string;
  customTitle: string | null;
  imageSrc: string;
  dropshipPrice: number;
  minSellPrice: number | null;
  maxSellPrice: number | null;
  sellingPrice: number;
  compareAtPrice: number | null;
  estimatedProfit: number;
  stockQuantity: number | null;
  upstreamAvailable: boolean;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export const RESERVED_STORE_SLUGS: ReadonlySet<string> = new Set([
  "admin",
  "api",
  "assets",
  "about-us",
  "blogs",
  "cart",
  "checkout",
  "contact-us",
  "dashboard",
  "dropshipper",
  "dropshipping",
  "faqs",
  "health",
  "implesia",
  "login",
  "media",
  "metrics",
  "order-status",
  "preview",
  "privacy-policy",
  "products",
  "register",
  "s",
  "search",
  "seller",
  "shipping-returns",
  "static",
  "store",
  "stores",
  "sustainability",
  "www",
]);

export const STORE_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,78}[a-z0-9])?$/;

export function validateStoreSlug(raw: string): "ok" | "reserved" | "invalid" {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned || !STORE_SLUG_RE.test(cleaned)) return "invalid";
  if (RESERVED_STORE_SLUGS.has(cleaned)) return "reserved";
  return "ok";
}

export const TRACKING_REGEX = {
  metaPixelId: /^\d{10,20}$/,
  gtmId: /^GTM-[A-Z0-9]{4,16}$/,
  ga4MeasurementId: /^G-[A-Z0-9]{6,16}$/,
  tiktokPixelId: /^[A-Z0-9]{8,32}$/,
  siteVerification: /^[A-Za-z0-9._-]{8,120}$/,
  hex: /^#[0-9A-Fa-f]{6}$/,
} as const;

async function storeBff<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/dropshipper/${path.replace(/^\/+/, "")}`, {
    ...init,
    credentials: "same-origin",
  });
  if (!response.ok) {
    let message = "Request failed";
    let code: string | undefined;
    let details: unknown;
    try {
      const parsed = parseApiErrorBody(await response.json(), message);
      message = parsed.message;
      code = parsed.code ?? undefined;
      details = parsed.details;
    } catch {
      /* ignore */
    }
    throw new DropshipperApiError(message, response.status, code, details);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

function mapReadiness(raw: unknown): StorePublishReadiness | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const rawBlockers = Array.isArray(r.blockers) ? r.blockers : [];
  return {
    canPublish: Boolean(r.can_publish),
    isPublished: Boolean(r.is_published),
    publishedAt: typeof r.published_at === "string" ? r.published_at : null,
    partnerStatus: String(r.partner_status ?? "pending"),
    activeProductsCount: Number(r.active_products_count ?? 0),
    blockers: rawBlockers.map((b) => {
      const br = b as Record<string, unknown>;
      return {
        code: String(br.code ?? "partner_not_approved") as StorePublishBlockerCode,
        message: String(br.message ?? ""),
        messageBn: String(br.message_bn ?? br.message ?? ""),
      };
    }),
  };
}

function mapStore(raw: Record<string, unknown>): DropshipperStore {
  const t = (raw.theme_config ?? {}) as Record<string, unknown>;
  const b = (raw.brand_config ?? {}) as Record<string, unknown>;
  const h = (raw.hero_config ?? {}) as Record<string, unknown>;
  const s = Array.isArray(raw.sections_config) ? raw.sections_config : [];
  return {
    id: String(raw.id ?? ""),
    dropshipperId: String(raw.dropshipper_id ?? ""),
    profileId: String(raw.profile_id ?? ""),
    slug: String(raw.slug ?? ""),
    isPublished: Boolean(raw.is_published),
    publishedAt: typeof raw.published_at === "string" ? raw.published_at : null,
    publishReadiness: mapReadiness(raw.publish_readiness),
    templateId: (raw.template_id as StoreTemplateId) ?? "modern_tech",
    defaultLanguage: raw.default_language === "en" ? "en" : "bn",
    themeConfig: {
      primaryColor: String(t.primary_color ?? "#4F46E5"),
      secondaryColor: String(t.secondary_color ?? "#0F172A"),
      accentColor: String(t.accent_color ?? "#10B981"),
      buttonColor: String(t.button_color ?? "#4F46E5"),
      buttonTextColor: String(t.button_text_color ?? "#FFFFFF"),
      headerBg: String(t.header_bg ?? "#FFFFFF"),
      backgroundColor: String(t.background_color ?? "#F8FAFC"),
    },
    brandConfig: {
      shopName: String(b.shop_name ?? ""),
      tagline: String(b.tagline ?? ""),
      logoUrl: typeof b.logo_url === "string" && b.logo_url ? b.logo_url : null,
      faviconUrl: typeof b.favicon_url === "string" && b.favicon_url ? b.favicon_url : null,
      phone: String(b.phone ?? ""),
      whatsapp: String(b.whatsapp ?? ""),
      email: String(b.email ?? ""),
      address: String(b.address ?? ""),
      facebookUrl: String(b.facebook_url ?? ""),
      instagramUrl: String(b.instagram_url ?? ""),
      youtubeUrl: String(b.youtube_url ?? ""),
      announcementText: String(b.announcement_text ?? ""),
      announcementEnabled: Boolean(b.announcement_enabled),
    },
    heroConfig: {
      title: String(h.title ?? ""),
      subtitle: String(h.subtitle ?? ""),
      ctaText: String(h.cta_text ?? "Shop Now"),
      ctaHref: String(h.cta_href ?? "#products"),
      bannerImageUrl:
        typeof h.banner_image_url === "string" && h.banner_image_url
          ? h.banner_image_url
          : null,
      mobileBannerUrl:
        typeof h.mobile_banner_url === "string" && h.mobile_banner_url
          ? h.mobile_banner_url
          : null,
    },
    sectionsConfig: s.map((item, idx) => {
      const r = item as Record<string, unknown>;
      return {
        id: String(r.id ?? `sec-${idx}`),
        type: (r.type as StoreSectionType) ?? "all_products",
        enabled: Boolean(r.enabled ?? true),
        title: String(r.title ?? ""),
        subtitle: String(r.subtitle ?? ""),
        order: Number(r.order ?? idx),
      };
    }),
    navbarConfig: raw.navbar_config
      ? (() => {
          const nc = raw.navbar_config as Record<string, unknown>;
          const links = Array.isArray(nc.links)
            ? nc.links.map((l) => {
                const lr = l as Record<string, unknown>;
                return { label: String(lr.label ?? ""), href: String(lr.href ?? "/") };
              })
            : [];
          return {
            links,
            showSearch: Boolean(nc.show_search ?? true),
            showCart: Boolean(nc.show_cart ?? true),
            sticky: Boolean(nc.sticky ?? true),
          };
        })()
      : null,
    footerConfig: raw.footer_config
      ? (() => {
          const fc = raw.footer_config as Record<string, unknown>;
          const quickLinks = Array.isArray(fc.quick_links)
            ? fc.quick_links.map((l) => {
                const lr = l as Record<string, unknown>;
                return { label: String(lr.label ?? ""), href: String(lr.href ?? "/") };
              })
            : [];
          return {
            aboutText: String(fc.about_text ?? ""),
            quickLinks,
            showSocial: Boolean(fc.show_social ?? true),
            showWhatsapp: Boolean(fc.show_whatsapp ?? true),
            copyrightText: String(fc.copyright_text ?? ""),
          };
        })()
      : null,
    pagesConfig: raw.pages_config
      ? (() => {
          const pc = raw.pages_config as Record<string, unknown>;
          return {
            about: String(pc.about ?? ""),
            faq: String(pc.faq ?? ""),
            returnPolicy: String(pc.return_policy ?? ""),
            privacyPolicy: String(pc.privacy_policy ?? ""),
          };
        })()
      : null,
    seoTitle: String(raw.seo_title ?? ""),
    seoDescription: String(raw.seo_description ?? ""),
    seoOgImageUrl:
      typeof raw.seo_og_image_url === "string" && raw.seo_og_image_url
        ? raw.seo_og_image_url
        : null,
    googleSiteVerification:
      typeof raw.google_site_verification === "string" ? raw.google_site_verification : null,
    bingSiteVerification:
      typeof raw.bing_site_verification === "string" ? raw.bing_site_verification : null,
    metaPixelId: typeof raw.meta_pixel_id === "string" ? raw.meta_pixel_id : null,
    hasMetaCapiToken: Boolean(raw.has_meta_capi_token),
    metaTestEventCode:
      typeof raw.meta_test_event_code === "string" ? raw.meta_test_event_code : null,
    gtmId: typeof raw.gtm_id === "string" ? raw.gtm_id : null,
    ga4MeasurementId:
      typeof raw.ga4_measurement_id === "string" ? raw.ga4_measurement_id : null,
    tiktokPixelId: typeof raw.tiktok_pixel_id === "string" ? raw.tiktok_pixel_id : null,
    createdAt: String(raw.created_at ?? ""),
    updatedAt: String(raw.updated_at ?? ""),
  };
}

function mapStoreProduct(raw: Record<string, unknown>): DropshipperStoreProduct {
  return {
    id: String(raw.id ?? ""),
    storeId: String(raw.store_id ?? ""),
    productId: String(raw.product_id ?? ""),
    productSlug: String(raw.product_slug ?? ""),
    title: String(raw.title ?? ""),
    customTitle: typeof raw.custom_title === "string" ? raw.custom_title : null,
    imageSrc: typeof raw.image_src === "string" ? mediaUrl(raw.image_src) : "",
    dropshipPrice: Number(raw.dropship_price ?? 0),
    minSellPrice: typeof raw.min_sell_price === "number" ? raw.min_sell_price : null,
    maxSellPrice: typeof raw.max_sell_price === "number" ? raw.max_sell_price : null,
    sellingPrice: Number(raw.selling_price ?? 0),
    compareAtPrice: typeof raw.compare_at_price === "number" ? raw.compare_at_price : null,
    estimatedProfit: Number(raw.estimated_profit ?? 0),
    stockQuantity: typeof raw.stock_quantity === "number" ? raw.stock_quantity : null,
    upstreamAvailable: Boolean(raw.upstream_available ?? true),
    isFeatured: Boolean(raw.is_featured),
    isActive: Boolean(raw.is_active ?? true),
    sortOrder: Number(raw.sort_order ?? 0),
    createdAt: String(raw.created_at ?? ""),
    updatedAt: String(raw.updated_at ?? ""),
  };
}

export async function getMyStore(): Promise<DropshipperStore> {
  const raw = await storeBff<Record<string, unknown>>("store");
  return mapStore(raw);
}

export async function getStoreReadiness(): Promise<StorePublishReadiness> {
  const raw = await storeBff<Record<string, unknown>>("store/readiness");
  const mapped = mapReadiness(raw);
  if (!mapped) {
    throw new DropshipperApiError("Invalid readiness response", 500);
  }
  return mapped;
}

export async function publishMyStore(): Promise<DropshipperStore> {
  const raw = await storeBff<Record<string, unknown>>("store/publish", {
    method: "POST",
  });
  return mapStore(raw);
}

export async function unpublishMyStore(): Promise<DropshipperStore> {
  const raw = await storeBff<Record<string, unknown>>("store/unpublish", {
    method: "POST",
  });
  return mapStore(raw);
}

export async function updateMyStore(patch: {
  slug?: string;
  isPublished?: boolean;
  templateId?: StoreTemplateId;
  defaultLanguage?: "bn" | "en";
  themeConfig?: StoreThemeConfig;
  brandConfig?: StoreBrandConfig;
  heroConfig?: StoreHeroConfig;
  sectionsConfig?: StoreSectionConfig[];
  navbarConfig?: StoreNavbarConfig;
  footerConfig?: StoreFooterConfig;
  pagesConfig?: StorePagesConfig;
}): Promise<DropshipperStore> {
  const body: Record<string, unknown> = {};
  if (patch.slug !== undefined) body.slug = patch.slug;
  if (patch.isPublished !== undefined) body.is_published = patch.isPublished;
  if (patch.templateId !== undefined) body.template_id = patch.templateId;
  if (patch.defaultLanguage !== undefined) body.default_language = patch.defaultLanguage;
  if (patch.themeConfig) {
    body.theme_config = {
      primary_color: patch.themeConfig.primaryColor,
      secondary_color: patch.themeConfig.secondaryColor,
      accent_color: patch.themeConfig.accentColor,
      button_color: patch.themeConfig.buttonColor,
      button_text_color: patch.themeConfig.buttonTextColor,
      header_bg: patch.themeConfig.headerBg,
      background_color: patch.themeConfig.backgroundColor,
    };
  }
  if (patch.brandConfig) {
    body.brand_config = {
      shop_name: patch.brandConfig.shopName,
      tagline: patch.brandConfig.tagline,
      logo_url: patch.brandConfig.logoUrl,
      favicon_url: patch.brandConfig.faviconUrl,
      phone: patch.brandConfig.phone,
      whatsapp: patch.brandConfig.whatsapp,
      email: patch.brandConfig.email,
      address: patch.brandConfig.address,
      facebook_url: patch.brandConfig.facebookUrl,
      instagram_url: patch.brandConfig.instagramUrl,
      youtube_url: patch.brandConfig.youtubeUrl,
      announcement_text: patch.brandConfig.announcementText,
      announcement_enabled: patch.brandConfig.announcementEnabled,
    };
  }
  if (patch.heroConfig) {
    body.hero_config = {
      title: patch.heroConfig.title,
      subtitle: patch.heroConfig.subtitle,
      cta_text: patch.heroConfig.ctaText,
      cta_href: patch.heroConfig.ctaHref,
      banner_image_url: patch.heroConfig.bannerImageUrl,
      mobile_banner_url: patch.heroConfig.mobileBannerUrl,
    };
  }
  if (patch.sectionsConfig) {
    body.sections_config = patch.sectionsConfig.map((s, idx) => ({
      id: s.id,
      type: s.type,
      enabled: s.enabled,
      title: s.title,
      subtitle: s.subtitle,
      order: idx,
    }));
  }
  if (patch.navbarConfig) {
    body.navbar_config = {
      links: patch.navbarConfig.links,
      show_search: patch.navbarConfig.showSearch,
      show_cart: patch.navbarConfig.showCart,
      sticky: patch.navbarConfig.sticky,
    };
  }
  if (patch.footerConfig) {
    body.footer_config = {
      about_text: patch.footerConfig.aboutText,
      quick_links: patch.footerConfig.quickLinks,
      show_social: patch.footerConfig.showSocial,
      show_whatsapp: patch.footerConfig.showWhatsapp,
      copyright_text: patch.footerConfig.copyrightText,
    };
  }
  if (patch.pagesConfig) {
    body.pages_config = {
      about: patch.pagesConfig.about,
      faq: patch.pagesConfig.faq,
      return_policy: patch.pagesConfig.returnPolicy,
      privacy_policy: patch.pagesConfig.privacyPolicy,
    };
  }

  const raw = await storeBff<Record<string, unknown>>("store", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return mapStore(raw);
}

export async function updateMyStoreSeoTracking(patch: {
  seoTitle?: string;
  seoDescription?: string;
  seoOgImageUrl?: string | null;
  googleSiteVerification?: string | null;
  bingSiteVerification?: string | null;
  metaPixelId?: string | null;
  metaCapiToken?: string | null;
  metaTestEventCode?: string | null;
  gtmId?: string | null;
  ga4MeasurementId?: string | null;
  tiktokPixelId?: string | null;
}): Promise<DropshipperStore> {
  const body: Record<string, unknown> = {};
  if (patch.seoTitle !== undefined) body.seo_title = patch.seoTitle;
  if (patch.seoDescription !== undefined) body.seo_description = patch.seoDescription;
  if (patch.seoOgImageUrl !== undefined) body.seo_og_image_url = patch.seoOgImageUrl;
  if (patch.googleSiteVerification !== undefined)
    body.google_site_verification = patch.googleSiteVerification;
  if (patch.bingSiteVerification !== undefined)
    body.bing_site_verification = patch.bingSiteVerification;
  if (patch.metaPixelId !== undefined) body.meta_pixel_id = patch.metaPixelId;
  if (patch.metaCapiToken !== undefined) body.meta_capi_token = patch.metaCapiToken;
  if (patch.metaTestEventCode !== undefined) body.meta_test_event_code = patch.metaTestEventCode;
  if (patch.gtmId !== undefined) body.gtm_id = patch.gtmId;
  if (patch.ga4MeasurementId !== undefined) body.ga4_measurement_id = patch.ga4MeasurementId;
  if (patch.tiktokPixelId !== undefined) body.tiktok_pixel_id = patch.tiktokPixelId;

  const raw = await storeBff<Record<string, unknown>>("store/seo-tracking", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return mapStore(raw);
}

export async function uploadStoreMedia(
  file: File,
  field: "hero_banner" | "mobile_banner" | "logo" | "favicon" | "og_image",
): Promise<{ url: string; previewUrl: string; field: string }> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("field", field);
  const raw = await storeBff<{ url: string; field: string }>("store/media", {
    method: "POST",
    body: formData,
  });
  return {
    url: raw.url,
    previewUrl: mediaUrl(raw.url),
    field: raw.field,
  };
}

export async function listStoreProducts(): Promise<{
  items: DropshipperStoreProduct[];
  total: number;
}> {
  const raw = await storeBff<Record<string, unknown>>("store/products");
  const rows = Array.isArray(raw.items) ? raw.items : [];
  return {
    items: rows.map((r) => mapStoreProduct(r as Record<string, unknown>)),
    total: Number(raw.total ?? rows.length),
  };
}

export async function importStoreProducts(
  items: {
    productId: string;
    customTitle?: string | null;
    sellingPrice: number;
    compareAtPrice?: number | null;
    isFeatured?: boolean;
    isActive?: boolean;
    sortOrder?: number;
  }[],
): Promise<{ items: DropshipperStoreProduct[]; total: number }> {
  const raw = await storeBff<Record<string, unknown>>("store/products", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: items.map((it) => ({
        product_id: it.productId,
        custom_title: it.customTitle ?? null,
        selling_price: it.sellingPrice,
        compare_at_price: it.compareAtPrice ?? null,
        is_featured: it.isFeatured ?? false,
        is_active: it.isActive ?? true,
        sort_order: it.sortOrder ?? 0,
      })),
    }),
  });
  const rows = Array.isArray(raw.items) ? raw.items : [];
  return {
    items: rows.map((r) => mapStoreProduct(r as Record<string, unknown>)),
    total: Number(raw.total ?? rows.length),
  };
}

export async function updateStoreProduct(
  storeProductId: string,
  patch: {
    customTitle?: string | null;
    sellingPrice?: number;
    compareAtPrice?: number | null;
    isFeatured?: boolean;
    isActive?: boolean;
    sortOrder?: number;
  },
): Promise<DropshipperStoreProduct> {
  const body: Record<string, unknown> = {};
  if (patch.customTitle !== undefined) body.custom_title = patch.customTitle;
  if (patch.sellingPrice !== undefined) body.selling_price = patch.sellingPrice;
  if (patch.compareAtPrice !== undefined) body.compare_at_price = patch.compareAtPrice;
  if (patch.isFeatured !== undefined) body.is_featured = patch.isFeatured;
  if (patch.isActive !== undefined) body.is_active = patch.isActive;
  if (patch.sortOrder !== undefined) body.sort_order = patch.sortOrder;

  const raw = await storeBff<Record<string, unknown>>(
    `store/products/${encodeURIComponent(storeProductId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  return mapStoreProduct(raw);
}

export async function removeStoreProduct(storeProductId: string): Promise<void> {
  await storeBff<void>(`store/products/${encodeURIComponent(storeProductId)}`, {
    method: "DELETE",
  });
}
