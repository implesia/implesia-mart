import { DELIVERY_ETA_SENTENCE_EN } from "@/lib/delivery-copy";
import { StoreLink } from "@/lib/dropshipper-storefront/preview-context";
import type { PublicStorefront } from "@/lib/mart-api/public-stores";

export function StoreAboutBody({ store }: { store: PublicStorefront }) {
  const shopName = store.brand_config.shop_name || store.slug;
  const content =
    store.pages_config?.about?.trim() ||
    store.footer_config?.about_text?.trim() ||
    store.brand_config.tagline?.trim() ||
    `${shopName} delivers curated products nationwide across Bangladesh with fast Cash on Delivery and responsive customer support.`;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <StoreLink
        href={`/s/${store.slug}`}
        className="text-xs font-bold hover:underline"
        style={{ color: "var(--ds-primary)" }}
      >
        ← Back to {shopName}
      </StoreLink>
      <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="text-2xl font-black tracking-tight text-slate-950">About {shopName}</h1>
        <div className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">
          {content}
        </div>
      </div>
    </div>
  );
}

export function StoreFaqsBody({ store }: { store: PublicStorefront }) {
  const shopName = store.brand_config.shop_name || store.slug;
  const customFaq = store.pages_config?.faq?.trim();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <StoreLink
        href={`/s/${store.slug}`}
        className="text-xs font-bold hover:underline"
        style={{ color: "var(--ds-primary)" }}
      >
        ← Back to {shopName}
      </StoreLink>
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
              <dd className="mt-1 text-slate-600">{DELIVERY_ETA_SENTENCE_EN}</dd>
            </div>
            <div>
              <dt className="font-bold text-slate-900">Can I track my parcel?</dt>
              <dd className="mt-1 text-slate-600">
                Yes! Visit our{" "}
                <StoreLink
                  href={`/s/${store.slug}/order-status`}
                  className="font-semibold underline"
                  style={{ color: "var(--ds-primary)" }}
                >
                  Order Tracking
                </StoreLink>{" "}
                page anytime with your order number.
              </dd>
            </div>
          </dl>
        )}
      </div>
    </div>
  );
}

export function StorePoliciesBody({ store }: { store: PublicStorefront }) {
  const shopName = store.brand_config.shop_name || store.slug;
  const returnPolicy =
    store.pages_config?.return_policy?.trim() ||
    "Please inspect your parcel in front of the delivery rider. Defective or wrong items can be reported within 3 days of delivery for a quick replacement.";
  const privacyPolicy =
    store.pages_config?.privacy_policy?.trim() ||
    `${shopName} collects your name, mobile number, and delivery address solely to confirm and ship your Cash on Delivery orders securely.`;

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-10 sm:px-6">
      <StoreLink
        href={`/s/${store.slug}`}
        className="text-xs font-bold hover:underline"
        style={{ color: "var(--ds-primary)" }}
      >
        ← Back to {shopName}
      </StoreLink>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="text-xl font-black tracking-tight text-slate-950">
          Return & Replacement Policy
        </h1>
        <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
          {returnPolicy}
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h2 className="text-xl font-black tracking-tight text-slate-950">Privacy Policy</h2>
        <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
          {privacyPolicy}
        </div>
      </section>
    </div>
  );
}
