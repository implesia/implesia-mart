import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getPublicStorefront } from "@/lib/mart-api/public-stores";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const store = await getPublicStorefront(slug);
  if (!store) return { title: "FAQs" };
  return {
    title: `FAQs | ${store.brand_config.shop_name || store.slug}`,
  };
}

export default async function StoreFaqsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const store = await getPublicStorefront(slug);
  if (!store) notFound();

  const shopName = store.brand_config.shop_name || store.slug;
  const customFaq = store.pages_config?.faq?.trim();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link
        href={`/s/${store.slug}`}
        className="text-xs font-bold hover:underline"
        style={{ color: "var(--ds-primary)" }}
      >
        ← Back to {shopName}
      </Link>
      <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="text-2xl font-black tracking-tight text-slate-950">
          Frequently Asked Questions
        </h1>
        {customFaq ? (
          <div className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">
            {customFaq}
          </div>
        ) : (
          <dl className="mt-5 space-y-4 text-sm">
            <div>
              <dt className="font-bold text-slate-900">How do I pay for my order?</dt>
              <dd className="mt-1 text-slate-600">
                We offer nationwide Cash on Delivery (COD). Pay the delivery rider only when your
                parcel arrives.
              </dd>
            </div>
            <div>
              <dt className="font-bold text-slate-900">How long does delivery take?</dt>
              <dd className="mt-1 text-slate-600">
                Inside Dhaka deliveries typically arrive within 1–2 business days, and outside Dhaka
                within 2–4 business days.
              </dd>
            </div>
            <div>
              <dt className="font-bold text-slate-900">Can I track my parcel?</dt>
              <dd className="mt-1 text-slate-600">
                Yes! Visit our{" "}
                <Link
                  href={`/s/${store.slug}/order-status`}
                  className="font-semibold underline"
                  style={{ color: "var(--ds-primary)" }}
                >
                  Order Tracking
                </Link>{" "}
                page anytime with your order number.
              </dd>
            </div>
          </dl>
        )}
      </div>
    </div>
  );
}
