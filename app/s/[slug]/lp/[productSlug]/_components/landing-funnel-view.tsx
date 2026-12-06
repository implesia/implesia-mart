"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Loader2,
  MessageCircle,
  Minus,
  PackageCheck,
  Phone,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from "lucide-react";

import {
  buildFunnelOrderPayload,
  buildFunnelQuotePayload,
  evaluateIncompleteCapture,
} from "@/lib/dropshipper-storefront/funnel";
import {
  getAreaSuggestions,
  getDistrictSuggestions,
  getPublicDeliveryLocations,
  type DeliveryLocationsCatalog,
} from "@/lib/mart-api/delivery";
import { readFirstTouchMarketingUtm } from "@/lib/mart-api/dropshipper-marketing";
import { mediaUrl } from "@/lib/mart-api/media-url";
import {
  capturePublicIncompleteCheckout,
  createPublicStoreOrder,
  quotePublicStoreOrder,
  type PublicStoreOrderCreateResponse,
  type PublicStoreOrderQuoteResponse,
  type PublicStoreProduct,
  type PublicStorefront,
} from "@/lib/mart-api/public-stores";
import {
  TURNSTILE_UNAVAILABLE_MESSAGE,
  TURNSTILE_WAITING_MESSAGE,
  shouldWaitForTurnstileToken,
  waitForTurnstileToken,
} from "@/lib/turnstile";

import { buildWhatsAppHref } from "../../../_components/store-chrome";
import {
  trackStoreInitiateCheckout,
  trackStorePurchase,
  trackStoreViewContent,
} from "../../../_components/store-tracking";
import { StoreTurnstile } from "../../../_components/store-turnstile";
import {
  STORE_REVIEWS,
  STORE_TRUST_BADGES,
  discountPercent,
} from "../../../_components/templates/shared";

function makeIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `lp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const ZONE_LABELS: Record<string, string> = {
  inside: "Inside Dhaka",
  suburban: "Dhaka Suburbs",
  outside: "Outside Dhaka",
};

type Props = {
  store: PublicStorefront;
  product: PublicStoreProduct;
  turnstileSiteKey?: string;
};

export function LandingFunnelView({ store, product, turnstileSiteKey = "" }: Props) {
  const brand = store.brand_config;
  const shopName = brand.shop_name || store.slug;
  const logo = brand.logo_url ? mediaUrl(brand.logo_url) : "";
  const whatsappHref = buildWhatsAppHref(
    brand.whatsapp || brand.phone,
    `Hi ${shopName}, I want to order ${product.title}`,
  );

  const activeVariants = useMemo(
    () => product.variants.filter((v) => v.is_active),
    [product.variants],
  );
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    product.has_variants && activeVariants.length > 0 ? activeVariants[0].id : null,
  );
  const [quantity, setQuantity] = useState(1);

  // Gallery
  const gallery = useMemo(() => {
    const items = product.media.length > 0
      ? product.media
      : product.image_src
        ? [{ kind: "image" as const, url: product.image_src, youtube_id: "", thumbnail: "", alt: product.title }]
        : [];
    return items;
  }, [product.image_src, product.media, product.title]);
  const [activeMediaIdx, setActiveMediaIdx] = useState(0);

  // COD Form
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("Dhaka");
  const [area, setArea] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");

  const [locations, setLocations] = useState<DeliveryLocationsCatalog>({
    provider: "steadfast",
    districts: [],
    totalAreas: 0,
  });
  const [quote, setQuote] = useState<PublicStoreOrderQuoteResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [verifyingTurnstile, setVerifyingTurnstile] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [confirmed, setConfirmed] = useState<PublicStoreOrderCreateResponse | null>(null);

  const idempotencyRef = useRef<string>(makeIdempotencyKey());
  const lastCaptureKeyRef = useRef("");
  const viewFiredRef = useRef(false);
  const checkoutFiredRef = useRef(false);
  const turnstileTokenRef = useRef("");
  const turnstileResetRef = useRef<(() => void) | null>(null);
  const turnstileWaitersRef = useRef(new Set<(token: string) => void>());

  const rememberTurnstileToken = useCallback((token: string) => {
    const value = token.trim();
    turnstileTokenRef.current = value;
    if (value) {
      for (const waiter of turnstileWaitersRef.current) waiter(value);
    }
  }, []);

  const bindTurnstileReset = useCallback((reset: (() => void) | null) => {
    turnstileResetRef.current = reset;
  }, []);

  const selectedVariant = activeVariants.find((v) => v.id === selectedVariantId) ?? null;
  const unitPrice = selectedVariant?.selling_price ?? product.selling_price;
  const subtotal = unitPrice * quantity;
  const savingsPct = discountPercent(unitPrice, product.compare_at_price);

  // Load delivery districts/areas
  useEffect(() => {
    let active = true;
    void getPublicDeliveryLocations().then((catalog) => {
      if (active) setLocations(catalog);
    });
    return () => {
      active = false;
    };
  }, []);

  // Fire ViewContent once on mount
  useEffect(() => {
    if (viewFiredRef.current) return;
    viewFiredRef.current = true;
    trackStoreViewContent({
      id: product.product_id,
      name: product.title,
      value: unitPrice,
      category: product.category_name,
    });
  }, [product.category_name, product.product_id, product.title, unitPrice]);

  // Live server delivery quote
  useEffect(() => {
    if (district.trim().length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      setQuoteLoading(true);
      setQuoteError("");
      void quotePublicStoreOrder(
        store.slug,
        buildFunnelQuotePayload({
          productId: product.product_id,
          sourceType: product.source_type ?? "implesia",
          variantId: selectedVariantId,
          quantity,
          district,
          area,
        }),
      )
        .then((res) => {
          if (!active) return;
          setQuote(res);
          setQuoteError("");
        })
        .catch((err: unknown) => {
          if (!active) return;
          setQuote(null);
          setQuoteError(
            err instanceof Error ? err.message : "Could not calculate delivery fee.",
          );
        })
        .finally(() => {
          if (active) setQuoteLoading(false);
        });
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [area, district, product.product_id, product.source_type, quantity, selectedVariantId, store.slug]);

  // Silent Incomplete Checkout Auto-Capture (1.5s debounce on valid 11-digit BD phone)
  useEffect(() => {
    if (confirmed) return;
    const evalResult = evaluateIncompleteCapture({
      phone,
      customerName,
      district,
      itemsCount: quantity,
      lastCapturedKey: lastCaptureKeyRef.current,
    });
    if (!evalResult.shouldCapture || !evalResult.normalizedPhone) return;

    const timer = setTimeout(() => {
      lastCaptureKeyRef.current = evalResult.dedupeKey;
      void capturePublicIncompleteCheckout(store.slug, {
        customer_name: customerName.trim(),
        phone: evalResult.normalizedPhone!,
        district: district.trim(),
        area: area.trim(),
        address: address.trim(),
        items: [
          {
            source_type: product.source_type ?? "implesia",
            product_id: product.product_id,
            variant_id: selectedVariantId,
            title: product.title,
            quantity,
            unit_price: unitPrice,
          },
        ],
        estimated_total: quote?.total ?? subtotal,
        source_path: `/s/${store.slug}/lp/${product.slug}`,
      });
    }, 1500);

    return () => clearTimeout(timer);
  }, [
    address,
    area,
    confirmed,
    customerName,
    district,
    phone,
    product.product_id,
    product.slug,
    product.source_type,
    product.title,
    quantity,
    quote?.total,
    selectedVariantId,
    store.slug,
    subtotal,
    unitPrice,
  ]);

  const districtOptions = useMemo(() => getDistrictSuggestions(locations), [locations]);
  const areaOptions = useMemo(
    () => getAreaSuggestions(locations, district),
    [locations, district],
  );

  function fireCheckoutOnce() {
    if (checkoutFiredRef.current) return;
    checkoutFiredRef.current = true;
    trackStoreInitiateCheckout({
      value: subtotal,
      itemCount: quantity,
      contentIds: [product.product_id],
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError("");
    if (customerName.trim().length < 2) {
      setSubmitError("Please enter your full name.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 11) {
      setSubmitError("Please enter a valid 11-digit mobile number.");
      return;
    }
    if (district.trim().length < 2 || address.trim().length < 4) {
      setSubmitError("Please provide your district and full delivery address.");
      return;
    }

    setSubmitting(true);
    try {
      if (shouldWaitForTurnstileToken(turnstileSiteKey, turnstileTokenRef.current)) {
        setVerifyingTurnstile(true);
        const token = await waitForTurnstileToken(
          () => turnstileTokenRef.current,
          (listener) => {
            turnstileWaitersRef.current.add(listener);
            return () => {
              turnstileWaitersRef.current.delete(listener);
            };
          },
        );
        setVerifyingTurnstile(false);
        if (!token) {
          turnstileResetRef.current?.();
          setSubmitError(TURNSTILE_UNAVAILABLE_MESSAGE);
          return;
        }
      }

      const utm = readFirstTouchMarketingUtm(store.slug);
      const res = await createPublicStoreOrder(
        store.slug,
        {
          ...buildFunnelOrderPayload({
            productId: product.product_id,
            sourceType: product.source_type ?? "implesia",
            variantId: selectedVariantId,
            quantity,
            customerName,
            phone,
            district,
            area,
            address,
            note,
            turnstileToken: turnstileTokenRef.current,
          }),
          ...utm,
        },
        idempotencyRef.current,
      );
      trackStorePurchase(res.total, res.order_number, res.analytics_event_id);
      setConfirmed(res);
      idempotencyRef.current = makeIdempotencyKey();
    } catch (err: unknown) {
      turnstileResetRef.current?.();
      setSubmitError(
        err instanceof Error ? err.message : "Could not place your order. Please try again.",
      );
    } finally {
      setVerifyingTurnstile(false);
      setSubmitting(false);
    }
  }

  const activeMedia = gallery[activeMediaIdx] ?? gallery[0];
  const displayTotal = quote ? quote.total : subtotal;

  return (
    <div className="pb-20 sm:pb-8">
      {/* Distraction-Free Branded Header */}
      <header
        className="sticky top-0 z-40 border-b border-slate-200/80 shadow-xs"
        style={{ backgroundColor: "var(--ds-header-bg)" }}
      >
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
          <Link href={`/s/${store.slug}`} className="flex min-w-0 items-center gap-2">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logo}
                alt={shopName}
                className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-black/10"
              />
            ) : (
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-black uppercase"
                style={{
                  backgroundColor: "var(--ds-primary)",
                  color: "var(--ds-btn-text)",
                }}
              >
                {shopName.slice(0, 2)}
              </span>
            )}
            <span className="truncate text-sm font-extrabold text-slate-900">{shopName}</span>
          </Link>

          <div className="flex items-center gap-2">
            {brand.phone ? (
              <a
                href={`tel:${brand.phone.replace(/\s+/g, "")}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                <Phone className="h-3.5 w-3.5" style={{ color: "var(--ds-primary)" }} />
                <span className="hidden sm:inline">{brand.phone}</span>
                <span className="sm:hidden">Call</span>
              </a>
            ) : null}
            {whatsappHref ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            ) : null}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-6 sm:py-10">
        {/* Hero Block */}
        <section className="grid gap-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:grid-cols-2 lg:p-8">
          {/* Gallery */}
          <div className="space-y-3">
            <div className="relative aspect-square overflow-hidden rounded-2xl bg-slate-100">
              {activeMedia?.kind === "youtube" && activeMedia.youtube_id ? (
                <iframe
                  src={`https://www.youtube.com/embed/${encodeURIComponent(activeMedia.youtube_id)}`}
                  title={product.title}
                  className="h-full w-full"
                  allowFullScreen
                />
              ) : activeMedia?.kind === "video" && activeMedia.url ? (
                <video
                  src={mediaUrl(activeMedia.url)}
                  controls
                  className="h-full w-full object-cover"
                />
              ) : activeMedia?.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={mediaUrl(activeMedia.url)}
                  alt={activeMedia.alt || product.title}
                  className="h-full w-full object-cover"
                />
              ) : null}

              {savingsPct ? (
                <span
                  className="absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-black text-white shadow-sm"
                  style={{ backgroundColor: "var(--ds-accent)" }}
                >
                  SAVE {savingsPct}%
                </span>
              ) : null}
            </div>

            {gallery.length > 1 ? (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {gallery.map((m, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveMediaIdx(idx)}
                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                      idx === activeMediaIdx
                        ? "border-slate-900"
                        : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={mediaUrl(m.thumbnail || m.url)}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {/* Headline, Price & Direct Scroll CTA */}
          <div className="flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <span
                className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold"
                style={{
                  backgroundColor: "color-mix(in srgb, var(--ds-primary) 12%, white)",
                  color: "var(--ds-primary)",
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Cash on Delivery Available Nationwide
              </span>

              <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
                {product.title}
              </h1>

              {product.subtitle ? (
                <p className="text-sm text-slate-600">{product.subtitle}</p>
              ) : null}

              <div className="flex items-baseline gap-3 pt-1">
                <span
                  className="text-3xl font-black tabular-nums"
                  style={{ color: "var(--ds-primary)" }}
                >
                  ৳{unitPrice.toLocaleString()}
                </span>
                {product.compare_at_price && product.compare_at_price > unitPrice ? (
                  <span className="text-lg font-semibold text-slate-400 line-through tabular-nums">
                    ৳{product.compare_at_price.toLocaleString()}
                  </span>
                ) : null}
              </div>

              {/* Benefit Bullets */}
              <ul className="space-y-2 pt-2 text-sm text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>100% Cash on Delivery — Pay only after checking the parcel</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>Fast Home Delivery across all 64 districts of Bangladesh</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>Quality checked before dispatch + Easy replacement support</span>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <a
                href="#funnel-order-form"
                onClick={fireCheckoutOnce}
                className="flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-black shadow-md transition hover:opacity-95"
                style={{
                  backgroundColor: "var(--ds-btn)",
                  color: "var(--ds-btn-text)",
                }}
              >
                Order Now — Cash on Delivery
              </a>

              {/* Trust Strip */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {STORE_TRUST_BADGES.map((b) => (
                  <div
                    key={b.title}
                    className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 text-center"
                  >
                    <p className="text-[11px] font-extrabold text-slate-900">{b.title}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Product Description & Specs */}
        {product.description ? (
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-black text-slate-950">Product Details &amp; Highlights</h2>
            <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {product.description}
            </div>
          </section>
        ) : null}

        {/* Social Proof Reviews */}
        <section className="space-y-4">
          <h2 className="text-center text-lg font-black text-slate-950">
            What Our Customers Say
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {STORE_REVIEWS.map((r) => (
              <div
                key={r.name}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div className="flex items-center gap-0.5 text-amber-400">
                  {Array.from({ length: r.rating }).map((_, idx) => (
                    <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                  ))}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  &ldquo;{r.comment}&rdquo;
                </p>
                <p className="mt-2.5 text-xs font-bold text-slate-900">
                  {r.name} · <span className="font-normal text-slate-500">{r.city}</span>
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Embedded Direct COD Order Form */}
        <section
          id="funnel-order-form"
          className="scroll-mt-20 rounded-3xl border-2 bg-white p-5 shadow-sm sm:p-8"
          style={{ borderColor: "var(--ds-primary)" }}
        >
          {confirmed ? (
            <div className="py-6 text-center space-y-4">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <PackageCheck className="h-8 w-8" />
              </div>
              <h2 className="text-2xl font-black text-slate-950">Order Confirmed!</h2>
              <p className="text-sm text-slate-600">
                Order <strong className="font-mono text-slate-950">{confirmed.order_number}</strong>{" "}
                has been placed with <strong>{shopName}</strong>. Total COD Payable:{" "}
                <strong style={{ color: "var(--ds-primary)" }}>
                  ৳{confirmed.total.toLocaleString()}
                </strong>
                .
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Link
                  href={`/s/${store.slug}/order-status?number=${encodeURIComponent(confirmed.order_number)}`}
                  className="rounded-xl px-5 py-2.5 text-sm font-bold"
                  style={{
                    backgroundColor: "var(--ds-btn)",
                    color: "var(--ds-btn-text)",
                  }}
                >
                  Track Your Order
                </Link>
                <Link
                  href={`/s/${store.slug}`}
                  className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-800"
                >
                  Visit Storefront
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="text-center">
                <h2 className="text-xl font-black text-slate-950 sm:text-2xl">
                  Order Now — Cash on Delivery
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Fill out your shipping details below to confirm your order in 30 seconds.
                </p>
              </div>

              {/* Variant & Quantity Row */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="space-y-2">
                  <p className="text-sm font-extrabold text-slate-900">{product.title}</p>
                  {product.has_variants && activeVariants.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {activeVariants.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVariantId(v.id)}
                          className={`rounded-lg border px-3 py-1 text-xs font-bold transition ${
                            selectedVariantId === v.id
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-300 bg-white text-slate-700"
                          }`}
                        >
                          {v.label || v.sku} — ৳{v.selling_price.toLocaleString()}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center text-sm font-extrabold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Customer Inputs */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onFocus={fireCheckoutOnce}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your full name"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Mobile Number (11 Digits) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onFocus={fireCheckoutOnce}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">District *</label>
                  <input
                    type="text"
                    required
                    list="lp-district-list"
                    value={district}
                    onChange={(e) => {
                      setDistrict(e.target.value);
                      setArea("");
                    }}
                    placeholder="Select or type district"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
                  />
                  <datalist id="lp-district-list">
                    {districtOptions.map((d) => (
                      <option key={d} value={d} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Thana / Area
                  </label>
                  <input
                    type="text"
                    list="lp-area-list"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="Select or type thana/area"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
                  />
                  <datalist id="lp-area-list">
                    {areaOptions.map((a) => (
                      <option key={a} value={a} />
                    ))}
                  </datalist>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Full Delivery Address *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House #, Road #, Area, Landmark"
                    className="w-full rounded-xl border border-slate-300 p-3 text-sm outline-none focus:border-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Delivery Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Call before delivery"
                    className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              {/* Live Order Total Summary */}
              <div className="space-y-2 rounded-2xl bg-slate-50 p-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    Product ({quantity} × ৳{unitPrice.toLocaleString()})
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    ৳{(quote?.subtotal ?? subtotal).toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <Truck className="h-3.5 w-3.5" />
                    Delivery Charge
                    {quote ? (
                      <span className="rounded bg-white px-1.5 py-0.5 text-[11px] text-slate-500">
                        {ZONE_LABELS[quote.delivery_zone] ?? quote.delivery_zone}
                      </span>
                    ) : null}
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {quoteLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                    ) : quote ? (
                      `৳${quote.shipping.toLocaleString()}`
                    ) : (
                      "—"
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-base">
                  <span className="font-extrabold text-slate-950">Total Payable (COD)</span>
                  <span
                    className="text-xl font-black tabular-nums"
                    style={{ color: "var(--ds-primary)" }}
                  >
                    ৳{displayTotal.toLocaleString()}
                  </span>
                </div>
              </div>

              {quoteError ? (
                <p className="rounded-xl bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800">
                  {quoteError}
                </p>
              ) : null}
              {submitError ? (
                <p className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
                  {submitError}
                </p>
              ) : null}

              <StoreTurnstile
                siteKey={turnstileSiteKey}
                onToken={rememberTurnstileToken}
                bindReset={bindTurnstileReset}
              />

              <button
                type="submit"
                disabled={submitting || quoteLoading}
                className="flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-black shadow-md transition hover:opacity-95 disabled:opacity-50"
                style={{
                  backgroundColor: "var(--ds-btn)",
                  color: "var(--ds-btn-text)",
                }}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {verifyingTurnstile ? TURNSTILE_WAITING_MESSAGE : "Confirming Order..."}
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-5 w-5" />
                    Confirm Order — ৳{displayTotal.toLocaleString()} (COD)
                  </>
                )}
              </button>
            </form>
          )}
        </section>
      </div>

      {/* Sticky Mobile Order Now CTA */}
      {!confirmed ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 p-3 backdrop-blur sm:hidden">
          <a
            href="#funnel-order-form"
            onClick={fireCheckoutOnce}
            className="flex w-full items-center justify-center rounded-xl py-3 text-sm font-black shadow-sm"
            style={{
              backgroundColor: "var(--ds-btn)",
              color: "var(--ds-btn-text)",
            }}
          >
            Order Now · ৳{unitPrice.toLocaleString()} (COD)
          </a>
        </div>
      ) : null}
    </div>
  );
}
