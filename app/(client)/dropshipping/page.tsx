import type { Metadata } from "next";

import { DropshippingLandingClient } from "@/app/(client)/dropshipping/_components/dropshipping-landing-client";
import {
  buildDropshippingFaqJsonLd,
  type LandingLang,
} from "@/lib/dropshipper-storefront/p5a-landing-content";
import {
  getPublicDropshippingCatalogPreview,
  getPublicDropshippingPlans,
  getPublicDropshippingSettings,
} from "@/lib/mart-api/dropshipper-hybrid";
import { getPublicSiteContact } from "@/lib/mart-api/site-contact";
import { absoluteUrl, pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams?: Promise<{ lang?: string }>;
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const params = searchParams ? await searchParams : {};
  const isEn = params?.lang === "en";
  const title = isEn
    ? "Dropshipping Bangladesh — Start With ৳0 Inventory Risk"
    : "ড্রপশিপিং বাংলাদেশ — ৳0 স্টক ঝুঁকিতে ইলেকট্রনিক্স ব্যবসা";
  const description = isEn
    ? "Start an electronics & gadgets dropshipping business in Bangladesh with a free branded storefront, nationwide COD via Steadfast, and transparent wallet payouts."
    : "৳0 স্টক ঝুঁকিতে ইলেকট্রনিক্স ও গ্যাজেট ড্রপশিপিং শুরু করুন। ফ্রি ব্র্যান্ডেড স্টোরফ্রন্ট, সারাদেশে হোয়াইট-লেবেল ক্যাশ অন ডেলিভারি এবং স্বচ্ছ প্রফিট পেআউট।";

  const base = pageMetadata({
    title,
    description,
    path: isEn ? "/dropshipping?lang=en" : "/dropshipping",
    images: [
      {
        url: "/dropshipping/opengraph-image",
        width: 1200,
        height: 630,
        alt: title,
      },
    ],
  });

  return {
    ...base,
    alternates: {
      canonical: absoluteUrl("/dropshipping"),
      languages: {
        "bn-BD": absoluteUrl("/dropshipping"),
        en: absoluteUrl("/dropshipping?lang=en"),
        "x-default": absoluteUrl("/dropshipping"),
      },
    },
  };
}

export default async function PublicDropshippingPage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : {};
  const initialLang: LandingLang | undefined =
    params?.lang === "en" ? "en" : params?.lang === "bn" ? "bn" : undefined;

  const [plans, settings, catalogPreview, contact] = await Promise.all([
    getPublicDropshippingPlans(),
    getPublicDropshippingSettings(),
    getPublicDropshippingCatalogPreview(6),
    getPublicSiteContact(),
  ]);

  const faqJsonLd = buildDropshippingFaqJsonLd(settings, initialLang ?? "bn");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <DropshippingLandingClient
        plans={plans}
        settings={settings}
        catalogPreview={catalogPreview}
        contact={contact}
        initialLang={initialLang}
      />
    </>
  );
}
