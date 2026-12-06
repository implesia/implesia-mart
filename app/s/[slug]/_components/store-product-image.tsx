"use client";

import { useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { mediaUrl } from "@/lib/mart-api/media-url";
import type { PublicStoreMediaItem } from "@/lib/mart-api/public-stores";

/** Resolve primary image URL from image_src, falling back to first image in media[]. */
export function resolveProductImageUrl(
  imageSrc: string | null | undefined,
  media?: PublicStoreMediaItem[] | null,
): string {
  const direct = mediaUrl(imageSrc);
  if (direct) return direct;
  if (Array.isArray(media)) {
    for (const item of media) {
      if (item.kind === "image") {
        const candidate = mediaUrl(item.url);
        if (candidate) return candidate;
      }
    }
  }
  return "";
}

/**
 * Reliable storefront product image with fallback placeholder & zero grey-box failures.
 * Uses native lazy loading and async decoding to avoid layout shift.
 */
export function StoreProductImage({
  src,
  media,
  alt,
  className = "h-full w-full object-cover",
  priority = false,
}: {
  src?: string | null;
  media?: PublicStoreMediaItem[] | null;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  const resolved = resolveProductImageUrl(src, media);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(resolved) && failedUrl !== resolved;

  if (!showImage) {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center bg-slate-100 text-slate-400"
        aria-label={alt}
      >
        <MaterialIcon name="inventory_2" className="text-[28px]" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolved}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailedUrl(resolved)}
      className={className}
    />
  );
}
