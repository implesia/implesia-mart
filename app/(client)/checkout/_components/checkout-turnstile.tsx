"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

import {
  TURNSTILE_SCRIPT_SRC,
  checkoutTurnstileOptions,
  turnstileAfterFailure,
  type TurnstileAppearance,
} from "@/lib/turnstile";
import { cn } from "@/lib/utils";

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
 * (`id`) so a remount does not fetch it again. The script loads with
 * `afterInteractive` so a token can be ready before the first submit.
 */
export function CheckoutTurnstile() {
  const { turnstileSiteKey, rememberTurnstileToken, bindTurnstileReset } =
    useCheckoutForm();
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<WidgetId | null>(null);
  const renderRef = useRef<() => void>(() => {});
  const appearanceRef = useRef<TurnstileAppearance>("interaction-only");
  const [appearance, setAppearance] =
    useState<TurnstileAppearance>("interaction-only");
  const [forceVisible, setForceVisible] = useState(false);

  useEffect(() => {
    appearanceRef.current = appearance;
  }, [appearance]);

  useEffect(() => {
    if (!turnstileSiteKey) return;
    let removed = false;

    function revealAndReset() {
      const next = turnstileAfterFailure(widgetId.current);
      rememberTurnstileToken(next.token);
      setForceVisible(true);
      if (appearanceRef.current !== "always") {
        setAppearance("always");
        return;
      }
      if (next.resetWidgetId) window.turnstile?.reset(next.resetWidgetId);
    }

    function render() {
      const container = containerRef.current;
      if (removed || widgetId.current || !container || !window.turnstile) return;
      widgetId.current = window.turnstile.render(container, {
        ...checkoutTurnstileOptions({
          siteKey: turnstileSiteKey,
          containerWidth: turnstileSlotWidth(container),
          appearance: appearanceRef.current,
        }),
        callback: (token) => rememberTurnstileToken(token),
        "expired-callback": () => revealAndReset(),
        "error-callback": () => revealAndReset(),
      });
    }

    renderRef.current = render;
    bindTurnstileReset(revealAndReset);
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

  useEffect(() => {
    if (appearance !== "always") return;
    const id = widgetId.current;
    if (!id || !window.turnstile) return;
    window.turnstile.remove(id);
    widgetId.current = null;
    renderRef.current();
  }, [appearance]);

  if (!turnstileSiteKey) return null;

  return (
    <div
      className={cn(
        "w-full min-w-0 max-w-full overflow-hidden [&_iframe]:max-w-full",
        forceVisible || appearance === "always"
          ? "block"
          : "hidden has-[iframe]:block",
      )}
    >
      <Script
        id="cf-turnstile-api"
        src={TURNSTILE_SCRIPT_SRC}
        strategy="afterInteractive"
        onLoad={() => renderRef.current()}
      />
      <div ref={containerRef} className="w-full min-w-0 max-w-full" />
    </div>
  );
}
