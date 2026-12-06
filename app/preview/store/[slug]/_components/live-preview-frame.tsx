"use client";

import { useEffect, useState } from "react";

import { StorefrontSectionRenderer } from "@/app/s/[slug]/_components/section-renderer";
import type {
  PublicStoreProduct,
  PublicStoreReviewItem,
  PublicStorefront,
} from "@/lib/mart-api/public-stores";
import type { PublicStoreVersion } from "@/lib/storefront-engine/types";

export function LivePreviewFrame({
  store,
  initialVersion,
  products,
  reviews,
}: {
  store: PublicStorefront;
  initialVersion: PublicStoreVersion;
  products: PublicStoreProduct[];
  reviews: PublicStoreReviewItem[];
}) {
  const [version, setVersion] = useState<PublicStoreVersion>(initialVersion);
  const [pageKey, setPageKey] = useState<string>("home");

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      const data = event.data as {
        type?: string;
        version?: PublicStoreVersion;
        pageKey?: string;
      } | null;
      if (!data || data.type !== "IMPLESIA_DRAFT_PREVIEW_UPDATE") return;
      if (data.version) setVersion(data.version);
      if (typeof data.pageKey === "string" && data.pageKey) setPageKey(data.pageKey);
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return (
    <div
      style={{
        ["--ds-primary" as string]: version.style_tokens?.primary_color || "#0b5e56",
        ["--ds-secondary" as string]: version.style_tokens?.secondary_color || "#0f172a",
        ["--ds-accent" as string]: version.style_tokens?.accent_color || "#f59e0b",
        ["--ds-btn" as string]: version.style_tokens?.button_color || "#0b5e56",
        ["--ds-btn-text" as string]: version.style_tokens?.button_text_color || "#ffffff",
        ["--ds-header-bg" as string]: version.style_tokens?.header_bg || "#ffffff",
        ["--ds-bg" as string]: version.style_tokens?.background_color || "#f8fafc",
      }}
    >
      <StorefrontSectionRenderer
        store={store}
        version={version}
        products={products}
        reviews={reviews}
        pageKey={pageKey}
      />
    </div>
  );
}
