"use client";

import Image from "next/image";

import { Separator } from "@/components/ui/separator";
import { couponDisplay, shownCheckoutTotal } from "@/lib/coupons";
import { useI18n } from "@/lib/i18n/provider";
import { lineDiscount, maxQuantityText, percentText } from "@/lib/mart-api/pricing";
import { cn } from "@/lib/utils";
import { formatShippingBreakdownNote, formatWeight } from "@/lib/weight";

import { MaterialIcon } from "../../_components/common/material-icon";
import { checkoutCopy } from "../../_data/checkout/checkout";
import { formatCartMoney } from "../../_lib/cart-shared";

import { CheckoutCoupon } from "./checkout-coupon";
import { CheckoutPlaceOrderButton } from "./checkout-place-order-button";
import { CheckoutTurnstile } from "./checkout-turnstile";
import { useCheckoutForm } from "./checkout-form-context";

const TRUST_ITEMS = [
  { icon: "payments", label: "ক্যাশ অন ডেলিভারি" },
  { icon: "public", label: "সারাদেশে ডেলিভারি" },
  { icon: "assignment_return", label: "৩ দিন রিটার্ন" },
] as const;

export function CheckoutOrderSummary({ className }: { className?: string }) {
  const { tx, locale } = useI18n();
  const {
    quote,
    rates,
    deliveryFee,
    deliveryZone,
    zoneKnown,
    pricingBusy,
    pricingMessage,
    changeQuantity,
    removeLine,
    advanceChoice,
  } = useCheckoutForm();
  const items = quote?.items ?? [];
  const coupon = couponDisplay(quote?.coupon);
  const payable = quote ? shownCheckoutTotal(zoneKnown, quote) : 0;
  const zoneLabel =
    deliveryZone === "inside"
      ? tx("ঢাকার ভেতরে")
      : deliveryZone === "suburban"
        ? tx("ঢাকার শহরতলি")
        : tx("ঢাকার বাইরে");
  const weightLabel = formatWeight(quote?.totalWeightGrams);
  const freeDeliveryApplied = coupon.state === "applied" && coupon.freeDelivery;
  const breakdownNote =
    zoneKnown &&
    quote &&
    quote.deliveryAvailable !== false &&
    !freeDeliveryApplied &&
    (quote.extraWeightShipping ?? 0) > 0
      ? formatShippingBreakdownNote({
          baseShipping: quote.baseShipping ?? quote.shipping,
          extraWeightShipping: quote.extraWeightShipping ?? 0,
          baseWeightGrams: rates?.baseWeightGrams,
        })
      : null;

  return (
    <aside className={cn("min-w-0 lg:col-span-5", className)}>
      <div
        className={cn(
          "flex flex-col gap-4 rounded-2xl bg-white p-4 ring-1 ring-neutral-200/90",
          "sm:p-5 lg:sticky lg:top-28",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight text-neutral-950">
            {tx(checkoutCopy.summaryTitle)}
          </h2>
          <span className="shrink-0 rounded-full bg-[#f5f6f8] px-2.5 py-1 text-xs text-neutral-600">
            {items.length} {tx("আইটেম")}
          </span>
        </div>

        <CheckoutCoupon />

        <div className="flex max-h-[min(50vh,22rem)] flex-col gap-3.5 overflow-y-auto pr-0.5 sm:max-h-none sm:overflow-visible">
          {items.map((item) => (
            <div
              key={item.productId}
              className="flex items-start gap-2.5 sm:gap-3"
            >
              <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-[#f5f6f8] ring-1 ring-neutral-200/90 sm:size-20">
                {item.imageSrc ? (
                  <Image
                    src={item.imageSrc}
                    alt={item.title}
                    fill
                    className="object-contain p-1.5"
                    sizes="80px"
                  />
                ) : null}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="line-clamp-2 text-sm font-medium text-neutral-950">
                      {item.title}
                    </h3>
                    {item.selection.length > 0 ? (
                      <p className="mt-0.5 text-xs text-primary">
                        {item.selection
                          .map((choice) => `${choice.name}: ${choice.label}`)
                          .join(" · ")}
                      </p>
                    ) : null}
                    {item.regularPrice > item.unitPrice ? (
                      <p className="mt-0.5 text-xs text-neutral-500">
                        {formatCartMoney(item.unitPrice)} / {tx("পিস")}{" "}
                        <span className="line-through">
                          <span className="sr-only">{tx("আগের দাম")} </span>
                          {formatCartMoney(item.regularPrice)}
                        </span>{" "}
                        <span className="font-semibold text-[#ba1a1a]">
                          {percentText(item.totalPercent - item.quantityPercent)}
                          {tx("% ছাড়")}
                        </span>
                      </p>
                    ) : null}
                    {item.quantityPercent ? (
                      <p className="mt-0.5 text-xs text-[#0b5e56]">
                        {tx("পরিমাণে")} {percentText(item.quantityPercent)}
                        {tx("% ছাড়")}: −
                        {formatCartMoney(
                          lineDiscount(item.unitPrice, item.quantity, item.lineTotal),
                        )}
                      </p>
                    ) : null}
                    {item.available ? null : (
                      <p className="mt-0.5 text-xs text-red-500">
                        {tx("এখন কেনা যাচ্ছে না")}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeLine(item)}
                    disabled={pricingBusy}
                    className="shrink-0 rounded-full p-1 text-neutral-400 transition-colors hover:bg-[#f5f6f8] hover:text-red-500 disabled:opacity-40"
                    aria-label={`${tx("সরান")} ${item.title}`}
                  >
                    <MaterialIcon name="close" className="text-[16px]" />
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center rounded-full border border-neutral-200">
                    <button
                      type="button"
                      className="flex size-8 items-center justify-center hover:text-primary disabled:opacity-40"
                      onClick={() => changeQuantity(item, item.quantity - 1)}
                      disabled={pricingBusy || item.quantity <= 1}
                      aria-label={tx("পরিমাণ কমান")}
                    >
                      <MaterialIcon name="remove" className="text-[16px]" />
                    </button>
                    <span className="w-7 text-center text-xs">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      className="flex size-8 items-center justify-center hover:text-primary disabled:opacity-40"
                      onClick={() => changeQuantity(item, item.quantity + 1)}
                      disabled={
                        pricingBusy ||
                        !item.available ||
                        item.quantity >= item.maxQuantity
                      }
                      aria-label={tx("পরিমাণ বাড়ান")}
                    >
                      <MaterialIcon name="add" className="text-[16px]" />
                    </button>
                  </div>
                  <span
                    className={cn(
                      "text-sm font-semibold text-neutral-950",
                      pricingBusy && "opacity-50",
                    )}
                  >
                    {formatCartMoney(item.lineTotal)}
                  </span>
                </div>
                {item.available && item.quantity >= item.maxQuantity ? (
                  <p
                    className="mt-1 text-xs text-neutral-500"
                    data-testid="checkout-qty-limit"
                  >
                    {maxQuantityText(item.maxQuantity, locale)}
                  </p>
                ) : null}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-start gap-2.5 rounded-2xl border-l-4 border-primary bg-[#f5f6f8] px-3 py-2.5 text-sm text-neutral-600">
          <MaterialIcon
            name="schedule"
            className="mt-0.5 shrink-0 text-[18px] text-primary"
          />
          <span className="min-w-0 leading-snug">
            {tx(checkoutCopy.deliveryEta)}
          </span>
        </div>

        <Separator className="bg-neutral-200" />

        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-neutral-600">{tx("সাবটোটাল")}</span>
            <span
              className={cn(
                "font-medium text-neutral-950",
                pricingBusy && "opacity-50",
              )}
            >
              {formatCartMoney(quote?.subtotal ?? 0)}
            </span>
          </div>
          {coupon.state === "applied" && (coupon.discount > 0 || coupon.freeDelivery) ? (
            <div className="flex items-center justify-between gap-3 text-sm" data-testid="coupon-discount">
              <span className="text-[#0b5e56]">
                {tx("কুপন")} {coupon.code}
              </span>
              <span className={cn("font-medium text-[#0b5e56]", pricingBusy && "opacity-50")}>
                {coupon.discount > 0 ? `−${formatCartMoney(coupon.discount)}` : tx("ফ্রি ডেলিভারি")}
                {coupon.discount > 0 && coupon.freeDelivery ? ` · ${tx("ফ্রি ডেলিভারি")}` : ""}
              </span>
            </div>
          ) : null}
          <div className="flex items-start justify-between gap-3 text-sm">
            <span className="min-w-0 text-neutral-600">
              {zoneKnown && quote?.deliveryAvailable !== false ? (
                <>
                  {tx("ডেলিভারি")} ({zoneLabel}
                  {weightLabel ? ` · ${weightLabel}` : ""})
                </>
              ) : (
                tx("ডেলিভারি")
              )}
              {!zoneKnown ? (
                <span className="mt-0.5 block text-[11px] text-neutral-400">
                  {tx("Calculated once district is selected")}
                </span>
              ) : quote?.deliveryAvailable === false ? (
                <span className="mt-0.5 block text-[11px] text-red-500">
                  {tx("Unavailable in this area")}
                </span>
              ) : breakdownNote ? (
                <span
                  className="mt-0.5 block text-[11px] text-neutral-500"
                  data-testid="checkout-weight-breakdown"
                >
                  {breakdownNote}
                </span>
              ) : null}
            </span>
            <span
              className={cn(
                "shrink-0 font-medium tabular-nums text-neutral-950",
                pricingBusy && "opacity-50",
              )}
            >
              {zoneKnown
                ? freeDeliveryApplied
                  ? tx("ফ্রি ডেলিভারি")
                  : formatCartMoney(deliveryFee)
                : "—"}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#f5f6f8] px-3.5 py-3.5">
          <span className="text-base font-semibold text-neutral-950">
            {tx("সর্বমোট")}
          </span>
          <span
            className={cn(
              "text-base font-semibold text-primary",
              pricingBusy && "opacity-50",
            )}
          >
            <span data-testid="checkout-total">{formatCartMoney(payable)}</span>
          </span>
        </div>
        {advanceChoice && zoneKnown ? (
          <div
            className={cn(
              "grid gap-1.5 rounded-xl bg-primary/5 px-3.5 py-3 text-sm ring-1 ring-primary/20",
              pricingBusy && "opacity-50",
            )}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-neutral-700">
                {tx("এখন Bangla QR-এ অগ্রিম")} ({advanceChoice.percent}%)
              </span>
              <span className="font-semibold text-neutral-950">{formatCartMoney(advanceChoice.advance)}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-neutral-700">{tx("ডেলিভারিতে বাকি (ক্যাশ)")}</span>
              <span className="font-semibold text-neutral-950">{formatCartMoney(advanceChoice.due)}</span>
            </div>
          </div>
        ) : null}
        {pricingMessage ? (
          <p className="text-center text-xs text-red-500">{tx(pricingMessage)}</p>
        ) : null}

        <CheckoutTurnstile />

        <div className="hidden lg:block">
          <CheckoutPlaceOrderButton />
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {TRUST_ITEMS.map((item) => (
            <div
              key={item.label}
              className="flex flex-col items-center gap-1 rounded-xl bg-[#f5f6f8] px-1.5 py-2.5 text-center"
            >
              <MaterialIcon
                name={item.icon}
                className="text-[18px] text-primary"
              />
              <span className="text-[10px] leading-tight text-neutral-600">
                {tx(item.label)}
              </span>
            </div>
          ))}
        </div>

        <p className="text-center text-[11px] text-neutral-500">
          {tx(checkoutCopy.sslNote)}
        </p>
      </div>
    </aside>
  );
}
