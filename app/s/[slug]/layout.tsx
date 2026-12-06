import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";

import {
  isValidSiteVerification,
  storeThemeStyle,
} from "@/lib/dropshipper-storefront/theme";
import { mediaUrl } from "@/lib/mart-api/media-url";
import { getPublicStorefrontResult } from "@/lib/mart-api/public-stores";
import { absoluteUrl } from "@/lib/seo";

import { StoreCartProvider } from "./_components/store-cart-context";
import {
  FloatingWhatsAppButton,
  StoreFooter,
  StoreHeader,
} from "./_components/store-chrome";
import { StoreErrorView } from "./_components/store-error-view";
import { StoreMarketingBeacon } from "./_components/store-marketing-beacon";
import { StoreTrackingScripts } from "./_components/store-tracking";

type StoreLayoutProps = {
  params: Promise<{ slug: string }>;
  children: React.ReactNode;
};

function buildRedirectTarget(currentSlug: string, targetSlug: string, rawPath: string | null): string {
  const prefix = `/s/${currentSlug}`;
  if (rawPath && rawPath.toLowerCase().startsWith(prefix.toLowerCase())) {
    const rest = rawPath.slice(prefix.length);
    if (!rest || rest.startsWith("/")) {
      return `/s/${targetSlug}${rest}`;
    }
  }
  return `/s/${targetSlug}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPublicStorefrontResult(slug);
  if (result.status === "not_found") {
    return {
      title: { absolute: "Store Not Found" },
      robots: { index: false, follow: false },
    };
  }
  if (result.status === "error") {
    return {
      title: { absolute: "Store Temporarily Unavailable" },
      robots: { index: false, follow: false },
    };
  }
  if (result.status === "redirect") {
    return {
      robots: { index: false, follow: false },
    };
  }
  const store = result.store;

  const shopName = store.brand_config.shop_name || store.slug;
  const title = store.seo_title?.trim() || shopName;
  const description =
    store.seo_description?.trim() ||
    store.brand_config.tagline?.trim() ||
    `Shop online at ${shopName} with fast Cash on Delivery.`;
  const favicon = store.brand_config.favicon_url
    ? mediaUrl(store.brand_config.favicon_url)
    : "";
  const ogImage = store.seo_og_image_url
    ? mediaUrl(store.seo_og_image_url)
    : store.hero_config.banner_image_url
      ? mediaUrl(store.hero_config.banner_image_url)
      : "";

  const googleVerification = isValidSiteVerification(store.google_site_verification)
    ? store.google_site_verification!.trim()
    : undefined;
  const bingVerification = isValidSiteVerification(store.bing_site_verification)
    ? store.bing_site_verification!.trim()
    : undefined;

  const verification: Metadata["verification"] | undefined =
    googleVerification || bingVerification
      ? {
          ...(googleVerification ? { google: googleVerification } : {}),
          ...(bingVerification ? { other: { "msvalidate.01": bingVerification } } : {}),
        }
      : undefined;

  const storeUrl = absoluteUrl(`/s/${store.slug}`);

  return {
    title: {
      default: title,
      template: `%s | ${shopName}`,
    },
    description,
    applicationName: shopName,
    alternates: { canonical: storeUrl },
    ...(favicon
      ? {
          icons: {
            icon: [{ url: favicon }],
            shortcut: [{ url: favicon }],
            apple: [{ url: favicon }],
          },
        }
      : {}),
    openGraph: {
      type: "website",
      siteName: shopName,
      url: storeUrl,
      title,
      description,
      ...(ogImage ? { images: [{ url: ogImage, alt: title }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
    ...(verification ? { verification } : {}),
  };
}

export default async function DropshipperStorefrontLayout({
  params,
  children,
}: StoreLayoutProps) {
  const { slug } = await params;
  const result = await getPublicStorefrontResult(slug);
  if (result.status === "not_found") {
    notFound();
  }
  if (result.status === "redirect") {
    const reqHeaders = await headers();
    const target = buildRedirectTarget(slug, result.targetSlug, reqHeaders.get("x-implesia-path"));
    permanentRedirect(target);
  }
  if (result.status === "error") {
    return <StoreErrorView httpStatus={result.httpStatus} reason={result.reason} />;
  }

  const store = result.store;

  return (
    <div
      style={{
        ...storeThemeStyle(store.theme_config),
        backgroundColor: "var(--ds-bg)",
      }}
      className="force-light flex min-h-screen flex-col text-slate-900"
    >
      <StoreTrackingScripts
        metaPixelId={store.meta_pixel_id}
        gtmId={store.gtm_id}
        ga4MeasurementId={store.ga4_measurement_id}
        tiktokPixelId={store.tiktok_pixel_id}
      />
      <Suspense fallback={null}>
        <StoreMarketingBeacon storeSlug={store.slug} />
      </Suspense>
      <StoreCartProvider store={store}>
        <StoreHeader />
        <main className="flex-1">{children}</main>
        <StoreFooter />
        <FloatingWhatsAppButton />
      </StoreCartProvider>
    </div>
  );
}
