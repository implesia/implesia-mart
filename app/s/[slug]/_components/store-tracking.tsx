"use client";

import Script from "next/script";

import { sanitizeStoreTrackingIds } from "@/lib/dropshipper-storefront/theme";

type StoreTrackingScriptsProps = {
  metaPixelId?: string | null;
  gtmId?: string | null;
  ga4MeasurementId?: string | null;
  tiktokPixelId?: string | null;
};

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    ttq?: {
      track?: (event: string, data?: Record<string, unknown>) => void;
      page?: () => void;
    };
  }
}

/**
 * Safely mounts official Meta Pixel, GTM, GA4, and TikTok Pixel scripts
 * ONLY when their IDs strictly match official alphanumeric/numeric patterns.
 * Never accepts or injects raw HTML/JS from dropshippers.
 */
export function StoreTrackingScripts({
  metaPixelId,
  gtmId,
  ga4MeasurementId,
  tiktokPixelId,
}: StoreTrackingScriptsProps) {
  const ids = sanitizeStoreTrackingIds({
    meta_pixel_id: metaPixelId,
    gtm_id: gtmId,
    ga4_measurement_id: ga4MeasurementId,
    tiktok_pixel_id: tiktokPixelId,
  });

  return (
    <>
      {ids.metaPixelId && (
        <Script id={`ds-meta-pixel-${ids.metaPixelId}`} strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(ids.metaPixelId)});fbq('track','PageView');`}
        </Script>
      )}

      {ids.gtmId && (
        <Script id={`ds-gtm-${ids.gtmId}`} strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(ids.gtmId)});`}
        </Script>
      )}

      {ids.ga4MeasurementId && (
        <>
          <Script
            id={`ds-ga4-src-${ids.ga4MeasurementId}`}
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ids.ga4MeasurementId)}`}
            strategy="afterInteractive"
          />
          <Script id={`ds-ga4-init-${ids.ga4MeasurementId}`} strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config',${JSON.stringify(ids.ga4MeasurementId)});`}
          </Script>
        </>
      )}

      {ids.tiktokPixelId && (
        <Script id={`ds-tiktok-${ids.tiktokPixelId}`} strategy="afterInteractive">
          {`!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e};ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;ttq._t=ttq._t||{};ttq._t[e]=+new Date;ttq._o=ttq._o||{};ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript";o.async=!0;o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load(${JSON.stringify(ids.tiktokPixelId)});ttq.page();}(window,document,'ttq');`}
        </Script>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Unified Storefront E-Commerce Event Helpers
// ---------------------------------------------------------------------------

export function trackStoreViewContent(params: {
  id: string;
  name: string;
  value: number;
  category?: string;
}) {
  if (typeof window === "undefined") return;
  try {
    window.fbq?.("track", "ViewContent", {
      content_ids: [params.id],
      content_name: params.name,
      content_type: "product",
      value: params.value,
      currency: "BDT",
    });
    window.gtag?.("event", "view_item", {
      currency: "BDT",
      value: params.value,
      items: [
        {
          item_id: params.id,
          item_name: params.name,
          item_category: params.category,
          price: params.value,
          quantity: 1,
        },
      ],
    });
    window.dataLayer?.push({
      event: "view_item",
      ecommerce: {
        currency: "BDT",
        value: params.value,
        items: [{ item_id: params.id, item_name: params.name, price: params.value }],
      },
    });
    window.ttq?.track?.("ViewContent", {
      content_id: params.id,
      content_name: params.name,
      content_type: "product",
      value: params.value,
      currency: "BDT",
    });
  } catch {
    /* never break storefront UX on analytics failure */
  }
}

export function trackStoreAddToCart(params: {
  id: string;
  name: string;
  value: number;
  quantity: number;
}) {
  if (typeof window === "undefined") return;
  const totalValue = params.value * params.quantity;
  try {
    window.fbq?.("track", "AddToCart", {
      content_ids: [params.id],
      content_name: params.name,
      content_type: "product",
      value: totalValue,
      currency: "BDT",
    });
    window.gtag?.("event", "add_to_cart", {
      currency: "BDT",
      value: totalValue,
      items: [
        {
          item_id: params.id,
          item_name: params.name,
          price: params.value,
          quantity: params.quantity,
        },
      ],
    });
    window.dataLayer?.push({
      event: "add_to_cart",
      ecommerce: {
        currency: "BDT",
        value: totalValue,
        items: [
          {
            item_id: params.id,
            item_name: params.name,
            price: params.value,
            quantity: params.quantity,
          },
        ],
      },
    });
    window.ttq?.track?.("AddToCart", {
      content_id: params.id,
      content_name: params.name,
      content_type: "product",
      quantity: params.quantity,
      value: totalValue,
      currency: "BDT",
    });
  } catch {
    /* ignore */
  }
}

export function trackStoreInitiateCheckout(params: {
  value: number;
  itemCount: number;
  contentIds: string[];
}) {
  if (typeof window === "undefined") return;
  try {
    window.fbq?.("track", "InitiateCheckout", {
      content_ids: params.contentIds,
      content_type: "product",
      num_items: params.itemCount,
      value: params.value,
      currency: "BDT",
    });
    window.gtag?.("event", "begin_checkout", {
      currency: "BDT",
      value: params.value,
    });
    window.dataLayer?.push({
      event: "begin_checkout",
      ecommerce: {
        currency: "BDT",
        value: params.value,
      },
    });
    window.ttq?.track?.("InitiateCheckout", {
      value: params.value,
      currency: "BDT",
      quantity: params.itemCount,
    });
  } catch {
    /* ignore */
  }
}

export function trackStorePurchase(
  value: number,
  orderNumber: string,
  eventId?: string,
) {
  if (typeof window === "undefined") return;
  try {
    if (eventId) {
      window.fbq?.(
        "track",
        "Purchase",
        {
          value,
          currency: "BDT",
          order_id: orderNumber,
        },
        { eventID: eventId },
      );
    } else {
      window.fbq?.("track", "Purchase", {
        value,
        currency: "BDT",
        order_id: orderNumber,
      });
    }
    window.gtag?.("event", "purchase", {
      transaction_id: orderNumber,
      value,
      currency: "BDT",
    });
    window.dataLayer?.push({
      event: "purchase",
      ecommerce: {
        transaction_id: orderNumber,
        value,
        currency: "BDT",
      },
    });
    window.ttq?.track?.("CompletePayment", {
      value,
      currency: "BDT",
      order_id: orderNumber,
    });
  } catch {
    /* ignore */
  }
}
