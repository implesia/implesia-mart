"use client";

import { useI18n } from "@/lib/i18n/provider";
import { TURNSTILE_WAITING_MESSAGE } from "@/lib/turnstile";
import { cn } from "@/lib/utils";

import { MaterialIcon } from "../../_components/common/material-icon";
import { checkoutCopy } from "../../_data/checkout/checkout";

import { useCheckoutForm } from "./checkout-form-context";

type CheckoutPlaceOrderButtonProps = {
  className?: string;
  fullWidth?: boolean;
};

export function CheckoutPlaceOrderButton({
  className,
  fullWidth = true,
}: CheckoutPlaceOrderButtonProps) {
  const { tx } = useI18n();
  const { status, submitOrder, errorMessage, canSubmit } = useCheckoutForm();
  const submitting = status === "submitting";

  return (
    <div className={cn(fullWidth && "w-full")}>
      <button
        type="button"
        disabled={submitting || !canSubmit}
        onClick={() => {
          void submitOrder();
        }}
        className={cn(
          "inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary/80 disabled:opacity-70",
          fullWidth && "w-full",
          className,
        )}
      >
        {submitting ? (
          <>
            <MaterialIcon name="progress_activity" className="mr-1.5 animate-spin text-[18px]" />
            <span className="truncate">
              {errorMessage === TURNSTILE_WAITING_MESSAGE
                ? tx(TURNSTILE_WAITING_MESSAGE)
                : tx("পাঠানো হচ্ছে...")}
            </span>
          </>
        ) : (
          <>
            <MaterialIcon name="shopping_bag" className="mr-1.5 shrink-0 text-[18px]" />
            <span className="truncate">{tx(checkoutCopy.placeOrder)}</span>
          </>
        )}
      </button>
      {status === "error" && errorMessage ? (
        <p role="alert" className="mt-2 text-center text-xs break-words text-red-500">
          {tx(errorMessage)}
        </p>
      ) : null}
    </div>
  );
}
