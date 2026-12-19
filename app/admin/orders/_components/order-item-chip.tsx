"use client";

import Link from "next/link";
import { useState } from "react";
import { Package } from "lucide-react";

import { resolveOrderItemProductHref } from "@/lib/admin/order-item-link";
import { mediaUrl } from "@/lib/mart-api/products";
import { cn } from "@/lib/utils";

export function OrderItemThumbnail({
  imageSrc,
  title,
  href,
  size = "sm",
  className,
}: {
  imageSrc?: string | null;
  title: string;
  href?: string | null;
  size?: "xs" | "sm" | "md";
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = imageSrc?.trim() ? mediaUrl(imageSrc.trim()) : "";
  const showImage = Boolean(resolvedSrc) && !failed;

  const sizeClass =
    size === "xs"
      ? "size-7 rounded"
      : size === "md"
        ? "size-10 rounded-lg"
        : "size-8 rounded-md";

  const iconClass = size === "xs" ? "h-3.5 w-3.5" : size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";

  const frame = (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-slate-200 bg-slate-50 text-slate-400",
        sizeClass,
        className,
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resolvedSrc}
          alt={title}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Package className={iconClass} aria-hidden="true" />
      )}
    </span>
  );

  if (!href) return frame;

  return (
    <Link
      href={href}
      title={title}
      className="shrink-0 transition hover:opacity-85 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-md"
    >
      {frame}
    </Link>
  );
}

export function OrderItemTitleLink({
  item,
  extraCount = 0,
  className,
}: {
  item: {
    title: string;
    slug?: string | null;
    productId?: string | null;
  };
  extraCount?: number;
  className?: string;
}) {
  const href = resolveOrderItemProductHref(item);
  return (
    <span className={cn("min-w-0", className)}>
      {href ? (
        <Link
          href={href}
          title={item.title}
          className="font-semibold text-slate-900 transition-colors hover:text-indigo-600 hover:underline"
        >
          {item.title}
        </Link>
      ) : (
        <span title={item.title} className="font-semibold text-slate-900">
          {item.title}
        </span>
      )}
      {extraCount > 0 ? (
        <span className="ml-1 text-[11px] font-semibold text-indigo-600">+{extraCount}</span>
      ) : null}
    </span>
  );
}
