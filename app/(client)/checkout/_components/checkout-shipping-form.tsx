"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  CHECKOUT_DELIVERY_ZONES,
  deliveryZoneHint,
  deliveryZoneLabel,
} from "@/lib/checkout-zones";
import { useI18n } from "@/lib/i18n/provider";
import { zoneEnabled, type DeliveryZone } from "@/lib/mart-api/delivery";
import { cn } from "@/lib/utils";

import { MaterialIcon } from "../../_components/common/material-icon";
import { checkoutCopy } from "../../_data/checkout/checkout";
import { useCustomerAuth } from "../../_providers/customer-auth-provider";
import { useCheckoutForm } from "./checkout-form-context";

type CheckoutShippingFormProps = {
  className?: string;
};

const fieldClass =
  "h-11 rounded-xl border-neutral-200 bg-[#f5f6f8] px-3.5 text-sm shadow-none focus-visible:border-primary focus-visible:ring-primary/30";

function FieldLabel({
  htmlFor,
  children,
  required,
}: {
  htmlFor: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-neutral-700">
      {children}
      {required ? <span className="ml-0.5 text-red-500">*</span> : null}
    </label>
  );
}

function FieldError({ message }: { message?: string }) {
  const { tx } = useI18n();
  if (!message) return null;
  return <p className="mt-1.5 text-xs text-red-500">{tx(message)}</p>;
}

export function CheckoutShippingForm({ className }: CheckoutShippingFormProps) {
  const { tx, locale } = useI18n();
  const { customer, isAuthenticated } = useCustomerAuth();
  const {
    shipping,
    setShippingField,
    errors,
    rates,
    deliveryZone,
    zoneKnown,
    chooseDeliveryZone,
    pricingBusy,
  } = useCheckoutForm();

  const prices: Record<DeliveryZone, number | null> = {
    inside: rates?.insideDhaka ?? null,
    suburban: rates?.dhakaSuburban ?? null,
    outside: rates?.outsideDhaka ?? null,
  };
  const visibleZones = CHECKOUT_DELIVERY_ZONES.filter(
    (zone) => !rates || zoneEnabled(rates, zone.id),
  );

  return (
    <section className={cn("rounded-2xl bg-white p-4 ring-1 ring-neutral-200/90 sm:p-5", className)}>
      <div className="mb-5 flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <MaterialIcon name="local_shipping" className="text-[20px]" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-neutral-950">
            {tx(checkoutCopy.shippingTitle)}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-neutral-600">
            {tx(checkoutCopy.shippingHint)}
          </p>
        </div>
      </div>

      {isAuthenticated && customer ? (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200/90 bg-emerald-50/80 px-3.5 py-2.5 text-xs text-emerald-900">
          <MaterialIcon name="verified_user" className="text-[18px] text-emerald-700" />
          <span>
            {locale === "en" ? (
              <>
                Your address details were autofilled from your signed-in profile (
                <strong>{customer.fullName}</strong>).
              </>
            ) : (
              <>
                লগইন করা প্রোফাইল (<strong>{customer.fullName}</strong>) থেকে আপনার ঠিকানার তথ্য যুক্ত করা হয়েছে।
              </>
            )}
          </span>
        </div>
      ) : null}

      <fieldset className="mb-5">
        <legend className="mb-2 text-sm font-medium text-neutral-700">
          {locale === "en" ? "Delivery Area" : "ডেলিভারি এলাকা"}
        </legend>
        {visibleZones.length === 0 ? (
          <p className="rounded-xl bg-amber-50 px-3.5 py-3 text-sm leading-relaxed text-amber-950">
            {tx("এখন সব ডেলিভারি এলাকা বন্ধ। অর্ডার করা যাবে না।")}
          </p>
        ) : null}
        <div className="grid gap-2">
          {visibleZones.map((zone) => {
            const selected = zoneKnown && deliveryZone === zone.id;
            const price = prices[zone.id];
            return (
              <div
                key={zone.id}
                className={cn(
                  "rounded-xl ring-1 transition-colors",
                  selected ? "bg-primary/10 ring-primary" : "bg-[#f5f6f8] ring-transparent",
                )}
              >
                <label className="flex cursor-pointer items-center gap-3 px-3.5 py-3">
                  <input
                    type="radio"
                    name="delivery-zone"
                    value={zone.id}
                    checked={selected}
                    disabled={pricingBusy}
                    onChange={() => chooseDeliveryZone(zone.id)}
                    className="size-4 accent-primary"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-neutral-950">
                      {deliveryZoneLabel(zone.id, locale)}
                    </span>
                    <span className="block text-xs text-neutral-500">
                      {deliveryZoneHint(zone.id, locale)}
                    </span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-neutral-950">
                    {price == null ? "—" : `৳${price.toLocaleString("en-US")}`}
                  </span>
                </label>
              </div>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <FieldLabel htmlFor="checkout-name" required>
            {tx("পুরো নাম")}
          </FieldLabel>
          <Input
            id="checkout-name"
            name="name"
            autoComplete="name"
            placeholder={tx("যেমন: রাকিব হাসান")}
            value={shipping.name}
            onChange={(e) => setShippingField("name", e.target.value)}
            className={cn(fieldClass, errors.name && "border-red-400")}
            aria-invalid={Boolean(errors.name)}
          />
          <FieldError message={errors.name} />
        </div>

        <div className="min-w-0">
          <FieldLabel htmlFor="checkout-phone" required>
            {tx("মোবাইল নম্বর")}
          </FieldLabel>
          <Input
            id="checkout-phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="01XXXXXXXXX"
            value={shipping.phone}
            onChange={(e) => setShippingField("phone", e.target.value)}
            className={cn(fieldClass, errors.phone && "border-red-400")}
            aria-invalid={Boolean(errors.phone)}
          />
          <FieldError message={errors.phone} />
        </div>

        <div className="min-w-0 sm:col-span-2">
          <FieldLabel htmlFor="checkout-address" required>
            {tx("সম্পূর্ণ ঠিকানা")}
          </FieldLabel>
          <Textarea
            id="checkout-address"
            name="address"
            rows={3}
            placeholder={tx("বাড়ি/ফ্ল্যাট নং, রোড, ল্যান্ডমার্ক...")}
            value={shipping.address}
            onChange={(e) => setShippingField("address", e.target.value)}
            className={cn(
              "min-h-[88px] resize-none rounded-xl border-neutral-200 bg-[#f5f6f8] px-3.5 py-3 text-sm shadow-none focus-visible:border-primary focus-visible:ring-primary/30",
              errors.address && "border-red-400",
            )}
            aria-invalid={Boolean(errors.address)}
          />
          <FieldError message={errors.address} />
        </div>

        <div className="min-w-0 sm:col-span-2">
          <FieldLabel htmlFor="checkout-notes">{tx("অর্ডার নোট (ঐচ্ছিক)")}</FieldLabel>
          <Textarea
            id="checkout-notes"
            name="notes"
            rows={2}
            placeholder={tx("ডেলিভারি সংক্রান্ত কোনো বিশেষ নির্দেশনা থাকলে লিখুন")}
            value={shipping.notes}
            onChange={(e) => setShippingField("notes", e.target.value)}
            className="min-h-[68px] resize-none rounded-xl border-neutral-200 bg-[#f5f6f8] px-3.5 py-3 text-sm shadow-none focus-visible:border-primary focus-visible:ring-primary/30"
          />
        </div>
      </div>
    </section>
  );
}
