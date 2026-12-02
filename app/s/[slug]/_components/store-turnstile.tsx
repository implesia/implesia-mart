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

type WidgetId = string;

function slotWidth(node: HTMLElement): number {
  return node.clientWidth || node.parentElement?.clientWidth || 0;
}

type StoreTurnstileProps = {
  siteKey: string;
  onToken: (token: string) => void;
  bindReset: (reset: (() => void) | null) => void;
};

/**
 * Reusable Turnstile widget for partner storefront checkout and the
 * 1-page landing-funnel order form. Reuses the same `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
 * and `lib/turnstile.ts` helpers as the main checkout.
 *
 * When `siteKey` is empty (local/dev without Turnstile), nothing is rendered
 * and the Cloudflare script is not loaded.
 */
export function StoreTurnstile({
  siteKey,
  onToken,
  bindReset,
}: StoreTurnstileProps) {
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
    if (!siteKey) return;
    let removed = false;

    function revealAndReset() {
      const next = turnstileAfterFailure(widgetId.current);
      onToken(next.token);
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
          siteKey,
          containerWidth: slotWidth(container),
          appearance: appearanceRef.current,
        }),
        callback: (token) => onToken(token),
        "expired-callback": () => revealAndReset(),
        "error-callback": () => revealAndReset(),
      });
    }

    renderRef.current = render;
    bindReset(revealAndReset);
    render();

    return () => {
      removed = true;
      renderRef.current = () => {};
      bindReset(null);
      const id = widgetId.current;
      widgetId.current = null;
      if (id) window.turnstile?.remove(id);
      onToken("");
    };
  }, [bindReset, onToken, siteKey]);

  useEffect(() => {
    if (appearance !== "always") return;
    const id = widgetId.current;
    if (!id || !window.turnstile) return;
    window.turnstile.remove(id);
    widgetId.current = null;
    renderRef.current();
  }, [appearance]);

  if (!siteKey) return null;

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
