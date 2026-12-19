"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { StoreLink as Link } from "@/lib/dropshipper-storefront/preview-context";
import {
  CheckCircle2,
  Loader2,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";

import {
  CHECKOUT_DELIVERY_ZONES,
  defaultDistrictForZone,
  deliveryZoneHint,
  deliveryZoneLabel,
} from "@/lib/checkout-zones";
import { evaluateIncompleteCapture } from "@/lib/dropshipper-storefront/funnel";
import { useI18n } from "@/lib/i18n/provider";
import {
  getPublicDeliveryRates,
  zoneEnabled,
  type DeliveryRates,
  type DeliveryZone,
} from "@/lib/mart-api/delivery";
import { readFirstTouchMarketingUtm } from "@/lib/mart-api/dropshipper-marketing";
import { mediaUrl } from "@/lib/mart-api/media-url";
import {
  capturePublicIncompleteCheckout,
  createPublicStoreOrder,
  quotePublicStoreOrder,
  type PublicStoreOrderCreateResponse,
  type PublicStoreOrderQuoteResponse,
} from "@/lib/mart-api/public-stores";
import {
  TURNSTILE_UNAVAILABLE_MESSAGE,
  TURNSTILE_WAITING_MESSAGE,
  shouldWaitForTurnstileToken,
  turnstileRequestFields,
  waitForTurnstileToken,
} from "@/lib/turnstile";

import { useStoreCart } from "../../_components/store-cart-context";
import {
  trackStoreInitiateCheckout,
  trackStorePurchase,
} from "../../_components/store-tracking";
import { StoreTurnstile } from "../../_components/store-turnstile";

function makeIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `ds-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const ZONE_LABELS: Record<string, string> = {
  inside: "Inside Dhaka",
  suburban: "Dhaka Suburban",
  outside: "Outside Dhaka",
};

export function StoreCheckoutView({
  turnstileSiteKey = "",
}: {
  turnstileSiteKey?: string;
}) {
  const { tx, locale } = useI18n();
  const { store, items, itemCount, subtotal, hydrated, clearCart } = useStoreCart();
  const ordersOnHold = Boolean(store.orders_on_hold);

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZone>("inside");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");

  const [rates, setRates] = useState<DeliveryRates | null>(null);
  const [quote, setQuote] = useState<PublicStoreOrderQuoteResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [verifyingTurnstile, setVerifyingTurnstile] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [confirmed, setConfirmed] = useState<PublicStoreOrderCreateResponse | null>(
    null,
  );

  const initiatedRef = useRef(false);
  const idempotencyRef = useRef<string>(makeIdempotencyKey());
  const lastCaptureKeyRef = useRef("");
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

  // Load delivery rates once for displaying zone charges
  useEffect(() => {
    let active = true;
    void getPublicDeliveryRates()
      .then((next) => {
        if (!active) return;
        setRates(next);
        if (!zoneEnabled(next, deliveryZone)) {
          const fallback = CHECKOUT_DELIVERY_ZONES.find((z) => zoneEnabled(next, z.id));
          if (fallback) setDeliveryZone(fallback.id);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fire InitiateCheckout once when hydrated cart has items
  useEffect(() => {
    if (!hydrated || items.length === 0 || initiatedRef.current) return;
    initiatedRef.current = true;
    trackStoreInitiateCheckout({
      value: subtotal,
      itemCount,
      contentIds: items.map((i) => i.productId),
    });
  }, [hydrated, items, itemCount, subtotal]);

  // Live server quote whenever cart or deliveryZone changes
  useEffect(() => {
    if (!hydrated || items.length === 0) {
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      setQuoteLoading(true);
      setQuoteError("");
      void quotePublicStoreOrder(store.slug, {
        items: items.map((i) => ({
          source_type: i.sourceType ?? "implesia",
          product_id: i.productId,
          variant_id: i.variantId,
          quantity: i.quantity,
        })),
        district: "",
        area: "",
        delivery_zone: deliveryZone,
      })
        .then((res) => {
          if (!active) return;
          setQuote(res);
          setQuoteError("");
        })
        .catch((err: unknown) => {
          if (!active) return;
          setQuote(null);
          setQuoteError(
            err instanceof Error ? err.message : tx("Could not calculate delivery fee."),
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
  }, [hydrated, items, deliveryZone, store.slug, tx]);

  // Silent Incomplete Checkout Auto-Capture (1.5s debounce on valid 11-digit BD phone)
  useEffect(() => {
    if (!hydrated || confirmed || items.length === 0) return;
    const zoneDistrict = defaultDistrictForZone(deliveryZone);
    const evalResult = evaluateIncompleteCapture({
      phone,
      customerName,
      district: zoneDistrict,
      itemsCount: itemCount,
      lastCapturedKey: lastCaptureKeyRef.current,
    });
    if (!evalResult.shouldCapture || !evalResult.normalizedPhone) return;

    const timer = setTimeout(() => {
      lastCaptureKeyRef.current = evalResult.dedupeKey;
      void capturePublicIncompleteCheckout(store.slug, {
        customer_name: customerName.trim(),
        phone: evalResult.normalizedPhone!,
        district: zoneDistrict,
        area: "",
        address: address.trim(),
        items: items.map((i) => ({
          source_type: i.sourceType ?? "implesia",
          product_id: i.productId,
          variant_id: i.variantId,
          title: i.title,
          quantity: i.quantity,
          unit_price: i.unitPrice,
        })),
        estimated_total: quote?.total ?? subtotal,
        source_path: `/s/${store.slug}/checkout`,
      });
    }, 1500);

    return () => clearTimeout(timer);
  }, [
    address,
    confirmed,
    customerName,
    deliveryZone,
    hydrated,
    itemCount,
    items,
    phone,
    quote?.total,
    store.slug,
    subtotal,
  ]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError("");
    if (items.length === 0) {
      setSubmitError(tx("Your cart is empty."));
      return;
    }
    if (customerName.trim().length < 2) {
      setSubmitError(tx("Please enter your full name."));
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      setSubmitError(tx("Please enter a valid mobile number."));
      return;
    }
    if (address.trim().length < 4) {
      setSubmitError(tx("Please provide your full delivery address."));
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
          setSubmitError(tx(TURNSTILE_UNAVAILABLE_MESSAGE));
          return;
        }
      }

      const utm = readFirstTouchMarketingUtm(store.slug);
      const res = await createPublicStoreOrder(
        store.slug,
        {
          items: items.map((i) => ({
            source_type: i.sourceType ?? "implesia",
            product_id: i.productId,
            variant_id: i.variantId,
            quantity: i.quantity,
          })),
          customer_name: customerName.trim(),
          phone: phone.trim(),
          district: "",
          area: "",
          delivery_zone: deliveryZone,
          address: address.trim(),
          note: note.trim(),
          ...turnstileRequestFields(turnstileTokenRef.current),
          ...utm,
        },
        idempotencyRef.current,
      );

      trackStorePurchase(res.total, res.order_number, res.analytics_event_id);
      setConfirmed(res);
      clearCart();
      idempotencyRef.current = makeIdempotencyKey();
    } catch (err: unknown) {
      turnstileResetRef.current?.();
      setSubmitError(
        err instanceof Error ? err.message : tx("Could not complete your order."),
      );
    } finally {
      setVerifyingTurnstile(false);
      setSubmitting(false);
    }
  }

  if (confirmed) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <PackageCheck className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-black text-slate-950">
            {tx("Order Confirmed!")}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {tx("Thank you for ordering from")}{" "}
            <span className="font-bold text-slate-900">
              {store.brand_config.shop_name || store.slug}
            </span>
            . {tx("Our team will confirm your Cash on Delivery parcel shortly.")}
          </p>

          <div className="mt-6 rounded-2xl bg-slate-50 p-5 text-left text-sm">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="text-slate-500">{tx("Order Number")}</span>
              <span className="font-mono text-base font-black text-slate-950">
                {confirmed.order_number}
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-slate-500">{tx("Subtotal")}</span>
              <span className="font-semibold text-slate-900">
                ৳{confirmed.subtotal.toLocaleString()}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-slate-500">{tx("Delivery Charge")}</span>
              <span className="font-semibold text-slate-900">
                ৳{confirmed.shipping.toLocaleString()}
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 text-base">
              <span className="font-bold text-slate-900">{tx("Total Payable (COD)")}</span>
              <span
                className="font-black"
                style={{ color: "var(--ds-primary)" }}
              >
                ৳{confirmed.total.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href={`/s/${store.slug}/order-status?number=${encodeURIComponent(confirmed.order_number)}`}
              className="rounded-xl px-6 py-3 text-sm font-bold shadow-xs transition hover:opacity-95"
              style={{
                backgroundColor: "var(--ds-btn)",
                color: "var(--ds-btn-text)",
              }}
            >
              {tx("Track Your Order")}
            </Link>
            <Link
              href={`/s/${store.slug}`}
              className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-800 transition hover:bg-slate-50"
            >
              {tx("Continue Shopping")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-slate-500">
        {tx("Loading checkout...")}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 shadow-xs">
          <ShoppingBag className="mx-auto h-10 w-10 text-slate-300" />
          <h1 className="mt-4 text-xl font-black text-slate-900">
            {tx("Your cart is empty")}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            {tx("Add at least one product before checking out.")}
          </p>
          <Link
            href={`/s/${store.slug}`}
            className="mt-6 inline-flex rounded-xl px-6 py-3 text-sm font-bold"
            style={{
              backgroundColor: "var(--ds-btn)",
              color: "var(--ds-btn-text)",
            }}
          >
            {tx("Browse Products")}
          </Link>
        </div>
      </div>
    );
  }

  const displaySubtotal = quote ? quote.subtotal : subtotal;
  const displayShipping = quote ? quote.shipping : null;
  const displayTotal = quote ? quote.total : subtotal;
  const zonePrices: Record<DeliveryZone, number | null> = {
    inside: rates?.insideDhaka ?? null,
    suburban: rates?.dhakaSuburban ?? null,
    outside: rates?.outsideDhaka ?? null,
  };
  const visibleZones = CHECKOUT_DELIVERY_ZONES.filter(
    (z) => !rates || zoneEnabled(rates, z.id),
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="text-2xl font-black tracking-tight text-slate-950">
          {tx("Cash on Delivery Checkout")}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {tx("Complete your shipping details below — pay only when your parcel arrives.")}
        </p>
      </div>

      {ordersOnHold ? (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-950"
        >
          <p className="font-bold">
            {tx("This store is temporarily not accepting new online orders.")}
          </p>
          <p className="mt-1 text-xs text-amber-900">
            {tx("Please contact the shop directly for assistance")}
            {store.brand_config?.phone ? `: ${store.brand_config.phone}` : "."}
          </p>
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="grid gap-6 lg:grid-cols-[1.35fr_1fr]"
      >
        {/* Shipping Form */}
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <MapPin className="h-4 w-4" style={{ color: "var(--ds-primary)" }} />
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
              {tx("Delivery Information")}
            </h2>
          </div>

          <fieldset>
            <legend className="mb-2 text-xs font-bold text-slate-700">
              {locale === "en" ? "Delivery Area *" : "ডেলিভারি এলাকা *"}
            </legend>
            <div className="grid gap-2">
              {visibleZones.map((zone) => {
                const selected = deliveryZone === zone.id;
                const price = zonePrices[zone.id];
                return (
                  <label
                    key={zone.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                      selected
                        ? "border-slate-900 bg-slate-50"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="store-delivery-zone"
                      value={zone.id}
                      checked={selected}
                      onChange={() => setDeliveryZone(zone.id)}
                      className="size-4 accent-slate-900"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-900">
                        {deliveryZoneLabel(zone.id, locale)}
                      </span>
                      <span className="block text-xs text-slate-500">
                        {deliveryZoneHint(zone.id, locale)}
                      </span>
                    </span>
                    {price != null ? (
                      <span className="text-sm font-bold tabular-nums text-slate-900">
                        ৳{price.toLocaleString("en-US")}
                      </span>
                    ) : null}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {tx("Full Name *")}
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={tx("e.g. Mahmudul Hasan")}
                className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {tx("Mobile Number *")}
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              {tx("Full Address (House, Road, Landmark) *")}
            </label>
            <textarea
              required
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={tx("House #, Road #, Sector/Block, nearby landmark")}
              className="w-full rounded-xl border border-slate-300 p-3.5 text-sm outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              {tx("অর্ডার নোট (ঐচ্ছিক)")}
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={tx("e.g. Call before delivery")}
              className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
            />
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-bold">{tx("Payment Method: Cash on Delivery (COD)")}</p>
              <p className="mt-0.5 text-emerald-800">
                {tx("Zero advance payment required. Pay the delivery rider in cash.")}
              </p>
            </div>
          </div>
        </div>

        {/* Order Summary */}
        <div className="h-fit space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="border-b border-slate-100 pb-3 text-sm font-extrabold uppercase tracking-wider text-slate-900">
            {tx("Order Summary")} ({itemCount})
          </h2>

          <ul className="divide-y divide-slate-100">
            {items.map((item) => {
              const img = mediaUrl(item.imageSrc);
              return (
                <li
                  key={`${item.productId}::${item.variantId ?? "base"}`}
                  className="flex items-center gap-3 py-3"
                >
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={img}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-sm font-semibold text-slate-900">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.variantLabel ? `${item.variantLabel} · ` : ""}
                      {tx("Qty")} {item.quantity} × ৳{item.unitPrice.toLocaleString()}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-slate-900">
                    ৳{(item.unitPrice * item.quantity).toLocaleString()}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="space-y-2 border-t border-slate-200 pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">{tx("Subtotal")}</span>
              <span className="font-semibold text-slate-900">
                ৳{displaySubtotal.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <Truck className="h-3.5 w-3.5" />
                {tx("Delivery Charge")}
                {quote ? (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                    {tx(ZONE_LABELS[quote.delivery_zone] ?? quote.delivery_zone)} ·{" "}
                    {(quote.total_weight_grams / 1000).toFixed(2)}kg
                  </span>
                ) : null}
              </span>
              <span className="font-semibold text-slate-900">
                {quoteLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                ) : displayShipping !== null ? (
                  `৳${displayShipping.toLocaleString()}`
                ) : (
                  "—"
                )}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base">
              <span className="font-extrabold text-slate-950">{tx("Total Payable")}</span>
              <span
                className="text-xl font-black"
                style={{ color: "var(--ds-primary)" }}
              >
                ৳{displayTotal.toLocaleString()}
              </span>
            </div>
          </div>

          {quoteError && (
            <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
              {quoteError}
            </p>
          )}
          {submitError && (
            <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {submitError}
            </p>
          )}

          <StoreTurnstile
            siteKey={turnstileSiteKey}
            onToken={rememberTurnstileToken}
            bindReset={bindTurnstileReset}
          />

          <button
            type="submit"
            disabled={ordersOnHold || submitting || quoteLoading}
            className="flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-black shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            style={{
              backgroundColor: "var(--ds-btn)",
              color: "var(--ds-btn-text)",
            }}
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {verifyingTurnstile ? tx(TURNSTILE_WAITING_MESSAGE) : tx("Placing Order...")}
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                {tx("Confirm Order")} (৳{displayTotal.toLocaleString()})
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
