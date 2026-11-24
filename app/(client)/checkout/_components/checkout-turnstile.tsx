"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";

import {
  TURNSTILE_SCRIPT_SRC,
  checkoutTurnstileOptions,
  turnstileAfterFailure,
} from "@/lib/turnstile";

import { useCheckoutForm } from "./checkout-form-context";

type WidgetId = string;

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: ReturnType<typeof checkoutTurnstileOptions> & {
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    },
  ) => WidgetId;
  reset: (widgetId?: WidgetId) => void;
  remove: (widgetId: WidgetId) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/** Width available inside the summary card. The slot itself may be hidden. */
function turnstileSlotWidth(node: HTMLElement): number {
  const card = node.closest("aside");
  if (!card) return node.clientWidth || node.parentElement?.clientWidth || 0;
  const style = getComputedStyle(card);
  const pad =
    (Number.parseFloat(style.paddingLeft) || 0) +
    (Number.parseFloat(style.paddingRight) || 0);
  return Math.max(0, card.clientWidth - pad);
}

/**
 * One widget on the storefront checkout form. No site key: nothing is
 * rendered and the Turnstile script is not loaded. The script tag is shared
 * (`id`) so a remount does not fetch it again.
 */
export function CheckoutTurnstile() {
  const { turnstileSiteKey, rememberTurnstileToken, bindTurnstileReset } =
    useCheckoutForm();
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<WidgetId | null>(null);
  const renderRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!turnstileSiteKey) return;
    let removed = false;

    function clearAndReset() {
      const next = turnstileAfterFailure(widgetId.current);
      rememberTurnstileToken(next.token);
      if (next.resetWidgetId) window.turnstile?.reset(next.resetWidgetId);
    }

    function render() {
      const container = containerRef.current;
      if (removed || widgetId.current || !container || !window.turnstile) return;
      widgetId.current = window.turnstile.render(container, {
        ...checkoutTurnstileOptions({
          siteKey: turnstileSiteKey,
          containerWidth: turnstileSlotWidth(container),
        }),
        callback: (token) => rememberTurnstileToken(token),
        "expired-callback": () => clearAndReset(),
        "error-callback": () => rememberTurnstileToken(""),
      });
    }

    renderRef.current = render;
    bindTurnstileReset(clearAndReset);
    render();

    return () => {
      removed = true;
      renderRef.current = () => {};
      bindTurnstileReset(null);
      const id = widgetId.current;
      widgetId.current = null;
      if (id) window.turnstile?.remove(id);
      rememberTurnstileToken("");
    };
  }, [bindTurnstileReset, rememberTurnstileToken, turnstileSiteKey]);

  if (!turnstileSiteKey) return null;

  return (
    <div className="hidden w-full min-w-0 max-w-full overflow-hidden has-[iframe]:block [&_iframe]:max-w-full">
      <Script
        id="cf-turnstile-api"
        src={TURNSTILE_SCRIPT_SRC}
        strategy="lazyOnload"
        onLoad={() => renderRef.current()}
      />
      <div ref={containerRef} className="w-full min-w-0 max-w-full" />
    </div>
  );
}
