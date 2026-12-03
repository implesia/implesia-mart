import type { Metadata } from "next";

import { CategoryShowcaseSection } from "./_components/home/brands-categories-section";
import { FaqSection } from "./_components/home/faq-section";
import { FeaturedProductsSection } from "./_components/home/featured-products-section";
import { HeroSection } from "./_components/home/hero-section";
import { HomeDualStrip } from "./_components/home/home-dual-strip";
import { HomeTrustStrip } from "./_components/home/home-trust-strip";
import { HomeMediaSection } from "./_components/home/media-section";
import { PromoBannerSection } from "./_components/home/promo-banner-section";
import { NewsletterSection } from "./_components/home/newsletter-section";
import { TestimonialsSection } from "./_components/home/testimonials-section";
import { TrendingSection } from "./_components/home/trending-section";
import { Container } from "./_components/common/container";
import { JsonLd } from "./_components/common/json-ld";
import { loadStoreCatalog } from "@/lib/mart-api/catalog";
import { getPublicDropshippingSettings } from "@/lib/mart-api/dropshipper-hybrid";
import {
  getPublicHeroSettings,
  listPublicHeroSlides,
} from "@/lib/mart-api/hero";
import { listPublicCategories } from "@/lib/mart-api/categories";
import { FALLBACK_FAQ, listPublicFaq } from "@/lib/mart-api/faq";
import {
  FALLBACK_NEWSLETTER,
  listPublicNewsletter,
} from "@/lib/mart-api/newsletter";
import { listPublicPromo } from "@/lib/mart-api/promo";
import { listPublicHomeMedia } from "@/lib/mart-api/home-media";
import { featuredForStore, listPublicFeatured } from "@/lib/mart-api/featured";
import { FALLBACK_REVIEWS, listPublicReviews } from "@/lib/mart-api/reviews";
import { listPublicShowcase, showcaseForStore } from "@/lib/mart-api/showcase";
import { splitTrendingRow } from "@/lib/mart-api/showcase-trending";
import { FALLBACK_TRUST, listPublicTrustBenefits } from "@/lib/mart-api/trust";
import { getPublicSiteSettings } from "@/lib/mart-api/site-settings-public";
import { pageMetadata } from "@/lib/seo";

// Render per request: the Workers KV fetch/ISR cache hit its daily write limit and
// kept serving stale CMS data (old image URLs). CMS reads go straight to the API.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getPublicSiteSettings();
  return pageMetadata({
    title: seo.title,
    absoluteTitle: true,
    description: seo.description,
    path: "/",
  });
}

export default async function HomePage() {
  const [
    catalog,
    hero,
    trust,
    categories,
    featured,
    showcase,
    reviews,
    faq,
    newsletter,
    promo,
    media,
    dropshipSettings,
  ] = await Promise.all([
    loadStoreCatalog(),
    listPublicHeroSlides(),
    listPublicTrustBenefits(),
    listPublicCategories(),
    listPublicFeatured(),
    listPublicShowcase(),
    listPublicReviews(),
    listPublicFaq(),
    listPublicNewsletter(),
    listPublicPromo(),
    listPublicHomeMedia(),
    getPublicDropshippingSettings(),
  ]);
  const heroSettings = await getPublicHeroSettings();
  const products = catalog.products;
  const featuredSection = featuredForStore(
    featured,
    products,
    catalog.unavailable,
  );
  const showcaseSection = showcaseForStore(
    showcase,
    products,
    catalog.unavailable,
  );
  // Trending (first showcase row) sits right under the hero; other rows stay below.
  const { trending, rest: showcaseRows } = splitTrendingRow(showcaseSection);
  const productById = new Map(products.map((product) => [product.id, product]));
  const trendingItems = (trending?.productIds ?? [])
    .map((id) => productById.get(id))
    .filter((product) => product != null);
  const faqSection = faq ?? FALLBACK_FAQ;
  const faqJsonLd =
    faqSection.items.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqSection.items.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.answer,
            },
          })),
        }
      : null;

  return (
    <>
      {faqJsonLd ? <JsonLd data={faqJsonLd} /> : null}
      <main className="force-light bg-[#f5f6f8] text-neutral-950">
        {catalog.unavailable ? (
          <Container className="px-4 pt-4 sm:px-6 lg:px-8">
            <p
              role="alert"
              className="rounded-2xl border border-dashed border-neutral-300 bg-white px-4 py-3 text-sm leading-relaxed text-neutral-700"
            >
              প্রোডাক্ট এখন লোড করা যায়নি। একটু পরে আবার দেখুন।
            </p>
          </Container>
        ) : null}
        <HeroSection
          slides={hero ?? []}
          settings={heroSettings}
          categories={categories}
        />
        {dropshipSettings.enabled && dropshipSettings.show_home_dual_strip !== false ? (
          <HomeDualStrip />
        ) : null}
        {trending && trendingItems.length > 0 ? (
          <TrendingSection heading={trending.heading} items={trendingItems} />
        ) : null}
        <HomeTrustStrip items={trust ?? FALLBACK_TRUST} />
        {showcaseRows ? (
          <CategoryShowcaseSection section={showcaseRows} products={products} />
        ) : null}
        {featuredSection ? (
          <FeaturedProductsSection
            section={featuredSection}
            products={products}
          />
        ) : null}
        <PromoBannerSection promo={promo} />
        <HomeMediaSection section={media} />
        <TestimonialsSection section={reviews ?? FALLBACK_REVIEWS} />
        <FaqSection section={faqSection} />
        <NewsletterSection section={newsletter ?? FALLBACK_NEWSLETTER} />
      </main>
    </>
  );
}
