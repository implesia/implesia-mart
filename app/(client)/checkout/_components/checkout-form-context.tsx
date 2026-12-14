"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  lookupProductId,
  removeCartItem,
  setCartItemQuantity,
  whenShopCartSettled,
} from "@/lib/mart-api/cart";
import {
  getPublicDeliveryRates,
  zoneEnabled,
  type DeliveryRates,
  type DeliveryZone,
} from "@/lib/mart-api/delivery";
import {
  placeOrder,
  quoteOrder,
  type OrderQuote,
  type QuoteLine,
} from "@/lib/mart-api/orders";
import type { AnalyticsItem } from "@/lib/analytics";
import {
  couponCodeFromParam,
  couponDisplay,
  couponForCheckout,
  forgetCoupon,
  isCouponErrorCode,
  rememberCoupon,
  type CouponStorage,
} from "@/lib/coupons";
import { normalizePhone } from "@/lib/contact/contact-rules";
import { isCatalogProductId } from "@/lib/mart-api/catalog-rules";
import { DEMO_PRODUCT_ID } from "@/lib/mart-mock/coupons";
import { mockFallbackAllowed } from "@/lib/mock-mode";
import { purchaseQuantity } from "@/lib/mart-api/product-page";
import { MartApiError } from "@/lib/mart-api/products";
import {
  paymentReferenceError,
  type AdvanceOption,
  type AdvancePercent,
  type PaymentMethod,
} from "@/lib/payment";
import {
  TURNSTILE_UNAVAILABLE_MESSAGE,
  TURNSTILE_WAITING_MESSAGE,
  shouldWaitForTurnstileToken,
  waitForTurnstileToken,
} from "@/lib/turnstile";

import {
  validateShipping,
  type CheckoutShippingValues,
} from "../_lib/validate-shipping";
import { readBuySelection } from "../../products/_components/purchase-selection";
import { useCart } from "../../_providers/cart-provider";
import { useCustomerAuth } from "../../_providers/customer-auth-provider";
import { usePaymentQr } from "../../_providers/payment-qr-provider";

type OrderSource = "cart" | "direct";

type DirectItem = {
  productId: string;
  variantId?: string | null;
  quantity: number;
  selection?: { groupId: string; valueId: string }[];
};

type CheckoutFormContextValue = {
  shipping: CheckoutShippingValues;
  setShippingField: <K extends keyof CheckoutShippingValues>(
    key: K,
    value: CheckoutShippingValues[K],
  ) => void;
  paymentMethod: PaymentMethod;
  setPaymentMethod: (method: PaymentMethod) => void;
  /** The store's Bangla QR image, or null (then the Bangla QR method is hidden). */
  qrSrc: string | null;
  /** Server-computed choices for the current total (empty: Bangla QR not offered). */
  banglaQrOptions: AdvanceOption[];
  advancePercent: AdvancePercent | null;
  setAdvancePercent: (percent: AdvancePercent) => void;
  /** The chosen option's server amounts, or null. */
  advanceChoice: AdvanceOption | null;
  paymentReference: string;
  setPaymentReference: (value: string) => void;
  paymentErrors: { percent?: string; reference?: string };
  errors: Partial<Record<keyof CheckoutShippingValues, string>>;
  status: "idle" | "submitting" | "success" | "error";
  errorMessage: string | null;
  pricingMessage: string | null;
  pricingBusy: boolean;
  quote: OrderQuote | null;
  quoteReady: boolean;
  deliveryFee: number;
  grandTotal: number;
  deliveryZone: DeliveryZone;
  /** False until a district is typed or a zone picked: no zone or fee is shown before that. */
  zoneKnown: boolean;
  rates: DeliveryRates | null;
  chooseDeliveryZone: (zone: DeliveryZone) => void;
  orderNumber: string | null;
  /** Set only after placeOrder succeeds. The success view fires Purchase from this. */
  placedOrder: {
    number: string;
    analyticsEventId: string | null;
    total: number;
    items: AnalyticsItem[];
    couponCode: string | null;
    couponDiscount: number | null;
  } | null;
  couponInput: string;
  setCouponInput: (value: string) => void;
  applyCoupon: () => void;
  removeCoupon: () => void;
  /** Bangla message from the quote, or from a coupon rejected at submit. */
  couponMessage: string | null;
  canSubmit: boolean;
  changeQuantity: (line: QuoteLine, quantity: number) => void;
  removeLine: (line: QuoteLine) => void;
  submitOrder: () => Promise<boolean>;
  resetStatus: () => void;
  /** Empty when `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is unset: no widget, no token. */
  turnstileSiteKey: string;
  rememberTurnstileToken: (token: string) => void;
  /** The widget registers the reset used after a failed create. */
  bindTurnstileReset: (reset: (() => void) | null) => void;
};

const CheckoutFormContext = createContext<CheckoutFormContextValue | null>(
  null,
);

const initialShipping: CheckoutShippingValues = {
  name: "",
  email: "",
  phone: "",
  district: "",
  area: "",
  address: "",
  notes: "",
};

const emptyQuote: OrderQuote = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  shipping: 0,
  total: 0,
  deliveryZone: "outside",
  deliveryAvailable: false,
  banglaQrOptions: [],
  coupon: null,
  mocked: false,
};

function browserCouponStorage(): CouponStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function messageFrom(error: unknown) {
  if (error instanceof MartApiError) return error.message;
  return "অর্ডারের দাম লোড করা যায়নি। একটু পরে আবার চেষ্টা করুন।";
}

export function CheckoutFormProvider({
  children,
  source,
  seedSlug,
  seedQty,
  seedProductId,
  seedVariantId,
  turnstileSiteKey = "",
}: {
  children: React.ReactNode;
  source: OrderSource;
  seedSlug?: string;
  seedQty?: number;
  seedProductId?: string;
  seedVariantId?: string;
  turnstileSiteKey?: string;
}) {
  const { reloadCart } = useCart();
  const liveQr = usePaymentQr();
  const [chosenMethod, setChosenMethod] = useState<PaymentMethod>("cod");
  const [advancePercent, setAdvancePercentState] = useState<AdvancePercent | null>(null);
  const [paymentReference, setPaymentReferenceState] = useState("");
  const [paymentErrors, setPaymentErrors] = useState<{ percent?: string; reference?: string }>({});
  const [shipping, setShipping] =
    useState<CheckoutShippingValues>(initialShipping);
  const [rates, setRates] = useState<DeliveryRates | null>(null);
  const [directItems, setDirectItems] = useState<DirectItem[]>([]);
  const [directReady, setDirectReady] = useState(source !== "direct");
  const [quote, setQuote] = useState<OrderQuote | null>(null);
  const [pricingBusy, setPricingBusy] = useState(false);
  const [pricingMessage, setPricingMessage] = useState<string | null>(null);
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<CheckoutFormContextValue["placedOrder"]>(null);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [couponTicket, setCouponTicket] = useState(0);
  const [couponReady, setCouponReady] = useState(false);
  const [couponSubmitMessage, setCouponSubmitMessage] = useState<string | null>(null);
  const couponRef = useRef<string | null>(null);
  const phoneRef = useRef("");
  const couponPhone = appliedCode ? (normalizePhone(shipping.phone) ?? "") : "";
  const [errors, setErrors] = useState<
    Partial<Record<keyof CheckoutShippingValues, string>>
  >({});
  const [status, setStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const idempotencyKey = useRef(crypto.randomUUID());
  const turnstileToken = useRef("");
  const turnstileReset = useRef<(() => void) | null>(null);
  const turnstileWaiters = useRef(new Set<(token: string) => void>());
  const rememberTurnstileToken = useCallback((token: string) => {
    const value = token.trim();
    turnstileToken.current = value;
    if (value) {
      for (const waiter of turnstileWaiters.current) waiter(value);
    }
  }, []);
  const bindTurnstileReset = useCallback((reset: (() => void) | null) => {
    turnstileReset.current = reset;
  }, []);
  const pickedZone = useRef(false);
  const chosenZone = useRef<DeliveryZone | null>(null);
  const holdZone = useRef(false);
  const [shownZone, setShownZone] = useState<DeliveryZone>("outside");
  const [zonePicked, setZonePicked] = useState(false);
  const ticket = useRef(0);
  const busyRef = useRef(false);
  const itemsRef = useRef(directItems);
  const {
    customer,
    isAuthenticated,
    isLoading: authLoading,
    cartSyncVersion,
  } = useCustomerAuth();
  const autofilledRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || !customer || autofilledRef.current) return;
    autofilledRef.current = true;
    setShipping((prev) => ({
      ...prev,
      name: prev.name.trim() ? prev.name : customer.fullName || "",
      phone: prev.phone.trim() ? prev.phone : customer.phone || "",
      email: prev.email.trim() ? prev.email : customer.email || "",
      district: prev.district.trim() ? prev.district : customer.district || "",
      area: prev.area.trim() ? prev.area : customer.area || "",
      address: prev.address.trim() ? prev.address : customer.address || "",
    }));
  }, [isAuthenticated, customer]);

  useEffect(() => {
    itemsRef.current = directItems;
  }, [directItems]);

  const setShippingField = useCallback(
    <K extends keyof CheckoutShippingValues>(
      key: K,
      value: CheckoutShippingValues[K],
    ) => {
      if (!holdZone.current && (key === "district" || key === "area")) {
        pickedZone.current = false;
        chosenZone.current = null;
      }
      setShipping((prev) => ({ ...prev, [key]: value }));
      setErrors((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    [],
  );

  const refreshQuote = useCallback(
    async (
      district: string,
      area: string,
      items: DirectItem[],
      zone?: DeliveryZone,
    ) => {
      const current = ++ticket.current;
      setPricingBusy(true);
      try {
        if (source === "cart") {
          try {
            await whenShopCartSettled();
          } catch {
            /* A down cart API must not block the quote, including the coupon stand-in. */
          }
        }
        const next = await quoteOrder({
          source,
          district,
          area,
          deliveryZone:
            zone ??
            (pickedZone.current
              ? (chosenZone.current ?? undefined)
              : undefined),
          items: source === "direct" ? items : undefined,
          couponCode: couponRef.current,
          phone: couponRef.current ? normalizePhone(phoneRef.current) : null,
        });
        if (current !== ticket.current) return null;
        setQuote(next);
        holdZone.current = false;
        if (!next.deliveryAvailable) {
          setPricingMessage("এই এলাকায় এখন ডেলিভারি বন্ধ।");
          return next;
        }
        setShownZone(next.deliveryZone);
        chosenZone.current = next.deliveryZone;
        setPricingMessage(
          next.items.some((line) => !line.available)
            ? "এক বা একাধিক পণ্য এখন কেনা যাচ্ছে না।"
            : null,
        );
        return next;
      } catch (error) {
        if (current !== ticket.current) return null;
        const message = messageFrom(error);
        setPricingMessage(message);
        if (error instanceof MartApiError && isCouponErrorCode(error.code)) {
          setCouponSubmitMessage(message);
        }
        return null;
      } finally {
        if (current === ticket.current) setPricingBusy(false);
      }
    },
    [source],
  );

  useEffect(() => {
    let cancelled = false;
    getPublicDeliveryRates()
      .then((next) => {
        if (!cancelled) setRates(next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const chooseDeliveryZone = useCallback(
    (zone: DeliveryZone) => {
      if (rates && !zoneEnabled(rates, zone)) return;
      pickedZone.current = true;
      setZonePicked(true);
      chosenZone.current = zone;
      holdZone.current = true;
      setShownZone(zone);
      let district = shipping.district;
      if ((zone === "inside" || zone === "suburban") && !district.trim()) {
        district = "ঢাকা";
        setShipping((prev) =>
          prev.district.trim() ? prev : { ...prev, district },
        );
      }
      void refreshQuote(district, shipping.area, itemsRef.current, zone);
    },
    [rates, refreshQuote, shipping.area, shipping.district],
  );

  useEffect(() => {
    if (source !== "direct" || !seedSlug) return;
    let cancelled = false;
    const quantity = purchaseQuantity(seedQty ?? 1);
    if (seedProductId && isCatalogProductId(seedProductId)) {
      const productId = seedProductId;
      queueMicrotask(() => {
        if (cancelled) return;
        setDirectItems([
          {
            productId,
            variantId: seedVariantId ?? null,
            quantity,
            selection: seedVariantId ? [] : readBuySelection(seedSlug),
          },
        ]);
        setDirectReady(true);
      });
      return () => {
        cancelled = true;
      };
    }
    void lookupProductId(seedSlug).then(
      (productId) => {
        if (cancelled) return;
        if (!productId) {
          setDirectItems([]);
          setQuote(emptyQuote);
          setPricingMessage("এই পণ্যটি এখন অর্ডার করা যাচ্ছে না।");
          setDirectReady(true);
          return;
        }
        setDirectItems([
          {
            productId,
            variantId: seedVariantId ?? null,
            quantity,
            selection: seedVariantId ? [] : readBuySelection(seedSlug),
          },
        ]);
        setDirectReady(true);
      },
      () => {
        if (cancelled) return;
        if (!mockFallbackAllowed()) {
          // Never price or place a stand-in product outside local development.
          setDirectItems([]);
          setQuote(emptyQuote);
          setPricingMessage("পণ্যের তথ্য লোড করা যায়নি। পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।");
          setDirectReady(true);
          return;
        }
        setDirectItems([
          {
            productId: DEMO_PRODUCT_ID,
            variantId: seedVariantId ?? null,
            quantity,
            selection: [],
          },
        ]);
        setDirectReady(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [source, seedSlug, seedQty, seedProductId, seedVariantId]);

  useEffect(() => {
    const code = couponForCheckout(window.location.search, browserCouponStorage());
    queueMicrotask(() => {
      if (code) {
        couponRef.current = code;
        setCouponInput(code);
        setAppliedCode(code);
      }
      setCouponReady(true);
    });
  }, []);

  useEffect(() => {
    phoneRef.current = shipping.phone;
  }, [shipping.phone]);

  useEffect(() => {
    if (!couponReady) return;
    if (source === "cart" && authLoading) return;
    if (source === "direct" && !directReady) return;
    if (source === "direct" && itemsRef.current.length === 0) return;
    const handle = window.setTimeout(() => {
      void refreshQuote(
        shipping.district,
        shipping.area,
        itemsRef.current,
        pickedZone.current ? (chosenZone.current ?? undefined) : undefined,
      );
    }, 300);
    return () => window.clearTimeout(handle);
  }, [
    source,
    authLoading,
    isAuthenticated,
    cartSyncVersion,
    directReady,
    shipping.district,
    shipping.area,
    directItems,
    refreshQuote,
    couponReady,
    appliedCode,
    couponPhone,
    couponTicket,
  ]);

  const changeQuantity = useCallback(
    (line: QuoteLine, quantity: number) => {
      if (busyRef.current || quantity < 1 || quantity > line.maxQuantity)
        return;
      busyRef.current = true;
      void (async () => {
        try {
          if (source === "cart") {
            if (!line.cartItemId) {
              setPricingMessage("এই লাইনের পরিমাণ এখন বদলানো যাচ্ছে না।");
              return;
            }
            await setCartItemQuantity(line.cartItemId, quantity);
            await reloadCart();
          } else {
            const nextItems = itemsRef.current.map((item) =>
              item.productId === line.productId ? { ...item, quantity } : item,
            );
            setDirectItems(nextItems);
            itemsRef.current = nextItems;
          }
          await refreshQuote(
            shipping.district,
            shipping.area,
            itemsRef.current,
          );
        } catch (error) {
          setPricingMessage(messageFrom(error));
          setPricingBusy(false);
        } finally {
          busyRef.current = false;
        }
      })();
    },
    [refreshQuote, reloadCart, shipping.district, shipping.area, source],
  );

  const removeLine = useCallback(
    (line: QuoteLine) => {
      if (busyRef.current) return;
      busyRef.current = true;
      void (async () => {
        try {
          if (source === "cart") {
            if (!line.cartItemId) return;
            await removeCartItem(line.cartItemId);
            await reloadCart();
            await refreshQuote(
              shipping.district,
              shipping.area,
              itemsRef.current,
            );
            return;
          }
          const nextItems = itemsRef.current.filter(
            (item) => item.productId !== line.productId,
          );
          setDirectItems(nextItems);
          itemsRef.current = nextItems;
          if (nextItems.length === 0) {
            ticket.current += 1;
            setQuote(emptyQuote);
            setPricingBusy(false);
            return;
          }
          await refreshQuote(shipping.district, shipping.area, nextItems);
        } catch (error) {
          setPricingMessage(messageFrom(error));
          setPricingBusy(false);
        } finally {
          busyRef.current = false;
        }
      })();
    },
    [refreshQuote, reloadCart, shipping.district, shipping.area, source],
  );

  const qrSrc = liveQr ?? (quote?.mocked ? "/images/payment/demo-bangla-qr.svg" : null);
  const banglaQrOptions = useMemo(
    () => (qrSrc ? (quote?.banglaQrOptions ?? []) : []),
    [qrSrc, quote],
  );
  // Bangla QR falls back to COD while it is not offered (no QR, or nothing to pay yet).
  const paymentMethod: PaymentMethod =
    chosenMethod === "bangla_qr" && banglaQrOptions.length > 0 ? "bangla_qr" : "cod";
  const advanceChoice =
    paymentMethod === "bangla_qr"
      ? (banglaQrOptions.find((option) => option.percent === advancePercent) ?? null)
      : null;

  const setPaymentMethod = useCallback((method: PaymentMethod) => {
    setChosenMethod(method);
    setPaymentErrors({});
  }, []);
  const setAdvancePercent = useCallback((percent: AdvancePercent) => {
    setAdvancePercentState(percent);
    setPaymentErrors((prev) => (prev.percent ? { ...prev, percent: undefined } : prev));
  }, []);
  const setPaymentReference = useCallback((value: string) => {
    setPaymentReferenceState(value);
    setPaymentErrors((prev) => (prev.reference ? { ...prev, reference: undefined } : prev));
  }, []);

  const resetStatus = useCallback(() => {
    setStatus("idle");
    setErrorMessage(null);
  }, []);

  const applyCoupon = useCallback(() => {
    const code = couponCodeFromParam(couponInput);
    if (!code) {
      setCouponSubmitMessage("কুপন কোডটি ইংরেজি অক্ষর বা সংখ্যায় লিখুন।");
      return;
    }
    setCouponSubmitMessage(null);
    rememberCoupon(browserCouponStorage(), code);
    couponRef.current = code;
    setCouponInput(code);
    setAppliedCode(code);
    setCouponTicket((value) => value + 1);
  }, [couponInput]);

  const removeCoupon = useCallback(() => {
    couponRef.current = null;
    setCouponInput("");
    setAppliedCode(null);
    setCouponSubmitMessage(null);
    forgetCoupon(browserCouponStorage());
    setCouponTicket((value) => value + 1);
  }, []);

  const submitOrder = useCallback(async () => {
    const nextErrors = validateShipping(shipping);
    setErrors(nextErrors);
    const nextPaymentErrors: { percent?: string; reference?: string } = {};
    if (paymentMethod === "bangla_qr") {
      if (!advanceChoice) nextPaymentErrors.percent = "কত শতাংশ অগ্রিম দেবেন বেছে নিন।";
      const referenceError = paymentReferenceError(paymentReference);
      if (referenceError) nextPaymentErrors.reference = referenceError;
    }
    setPaymentErrors(nextPaymentErrors);
    if (Object.keys(nextErrors).length > 0 || Object.keys(nextPaymentErrors).length > 0) {
      setStatus("error");
      setErrorMessage("অনুগ্রহ করে প্রয়োজনীয় তথ্যগুলো সঠিকভাবে পূরণ করুন।");
      return false;
    }
    if (
      !quote ||
      !quote.deliveryAvailable ||
      quote.items.length === 0 ||
      quote.items.some((line) => !line.available)
    ) {
      setStatus("error");
      setErrorMessage(
        quote && !quote.deliveryAvailable
          ? "এই এলাকায় এখন ডেলিভারি বন্ধ।"
          : "এই অর্ডারটি এখন সম্পন্ন করা যাচ্ছে না।",
      );
      return false;
    }

    setStatus("submitting");
    setErrorMessage(null);
    try {
      if (shouldWaitForTurnstileToken(turnstileSiteKey, turnstileToken.current)) {
        setErrorMessage(TURNSTILE_WAITING_MESSAGE);
        const token = await waitForTurnstileToken(
          () => turnstileToken.current,
          (listener) => {
            turnstileWaiters.current.add(listener);
            return () => {
              turnstileWaiters.current.delete(listener);
            };
          },
        );
        if (!token) {
          setStatus("error");
          setErrorMessage(TURNSTILE_UNAVAILABLE_MESSAGE);
          turnstileReset.current?.();
          return false;
        }
        setErrorMessage(null);
      }
      const order = await placeOrder({
        source,
        district: shipping.district,
        items: source === "direct" ? itemsRef.current : undefined,
        idempotencyKey: idempotencyKey.current,
        customerName: shipping.name,
        phone: normalizePhone(shipping.phone) ?? shipping.phone,
        email: shipping.email,
        area: shipping.area,
        deliveryZone: pickedZone.current ? quote.deliveryZone : undefined,
        address: shipping.address,
        notes: shipping.notes,
        payment:
          paymentMethod === "bangla_qr"
            ? { method: "bangla_qr", advancePercent, reference: paymentReference }
            : { method: "cod" },
        couponCode: couponRef.current,
        turnstileToken: turnstileToken.current,
      });
      if (source === "cart") await reloadCart();
      setOrderNumber(order.number);
      setPlacedOrder({
        number: order.number,
        analyticsEventId: order.analyticsEventId,
        total: order.total,
        items: order.items.map((item) => ({
          id: item.productId || item.id,
          name: item.title,
          price: item.unitPrice,
          quantity: item.quantity,
        })),
        couponCode: order.couponCode,
        couponDiscount: order.couponDiscount,
      });
      setStatus("success");
      return true;
    } catch (error) {
      setStatus("error");
      const message = messageFrom(error);
      if (error instanceof MartApiError && isCouponErrorCode(error.code)) {
        setCouponSubmitMessage(message);
      }
      setErrorMessage(message);
      turnstileReset.current?.();
      return false;
    }
  }, [
    advanceChoice,
    advancePercent,
    paymentMethod,
    paymentReference,
    quote,
    reloadCart,
    shipping,
    source,
    turnstileSiteKey,
  ]);

  const couponState = couponDisplay(quote?.coupon);
  const couponMessage =
    couponSubmitMessage ?? (couponState.state === "rejected" ? couponState.message : null);

  const canSubmit = Boolean(
    quote &&
    quote.deliveryAvailable &&
    quote.items.length > 0 &&
    quote.items.every((line) => line.available) &&
    couponState.state !== "rejected" &&
    !pricingBusy &&
    status !== "submitting",
  );

  const zoneKnown = shipping.district.trim().length > 0 || zonePicked;

  const value = useMemo<CheckoutFormContextValue>(
    () => ({
      shipping,
      setShippingField,
      paymentMethod,
      setPaymentMethod,
      qrSrc,
      banglaQrOptions,
      advancePercent,
      setAdvancePercent,
      advanceChoice,
      paymentReference,
      setPaymentReference,
      paymentErrors,
      errors,
      status,
      errorMessage,
      pricingMessage,
      pricingBusy,
      quote,
      quoteReady: quote !== null || pricingMessage !== null,
      deliveryFee: quote?.shipping ?? 0,
      grandTotal: quote?.total ?? 0,
      deliveryZone: shownZone,
      zoneKnown,
      rates,
      chooseDeliveryZone,
      orderNumber,
      placedOrder,
      canSubmit,
      changeQuantity,
      removeLine,
      submitOrder,
      resetStatus,
      turnstileSiteKey,
      rememberTurnstileToken,
      bindTurnstileReset,
      couponInput,
      setCouponInput,
      applyCoupon,
      removeCoupon,
      couponMessage,
    }),
    [
      shipping,
      paymentMethod,
      setPaymentMethod,
      qrSrc,
      banglaQrOptions,
      advancePercent,
      setAdvancePercent,
      advanceChoice,
      paymentReference,
      setPaymentReference,
      paymentErrors,
      zoneKnown,
      setShippingField,
      errors,
      status,
      errorMessage,
      pricingMessage,
      pricingBusy,
      quote,
      shownZone,
      rates,
      chooseDeliveryZone,
      orderNumber,
      placedOrder,
      canSubmit,
      changeQuantity,
      removeLine,
      submitOrder,
      resetStatus,
      turnstileSiteKey,
      rememberTurnstileToken,
      bindTurnstileReset,
      couponInput,
      applyCoupon,
      removeCoupon,
      couponMessage,
    ],
  );

  return (
    <CheckoutFormContext.Provider value={value}>
      {children}
    </CheckoutFormContext.Provider>
  );
}

export function useCheckoutForm() {
  const ctx = useContext(CheckoutFormContext);
  if (!ctx) {
    throw new Error("useCheckoutForm must be used within CheckoutFormProvider");
  }
  return ctx;
}
