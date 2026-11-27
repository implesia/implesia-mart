"use client";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  avatarGradientClass,
  avatarInitials,
  type ChatRoleLabel,
} from "@/lib/mart-api/communication";
import { cn } from "@/lib/utils";

const SIZE_MAP = {
  xs: { box: "size-6 text-[10px]", dot: "size-2 ring-[1.5px]" },
  sm: { box: "size-8 text-[11px]", dot: "size-2.5 ring-2" },
  md: { box: "size-10 text-xs", dot: "size-2.5 ring-2" },
  lg: { box: "size-12 text-sm", dot: "size-3 ring-2" },
} as const;

const ROLE_TONE: Record<ChatRoleLabel, string> = {
  Customer: "bg-sky-50 text-sky-700 ring-sky-200/80 dark:bg-sky-950/50 dark:text-sky-300 dark:ring-sky-800/60",
  Seller: "bg-violet-50 text-violet-700 ring-violet-200/80 dark:bg-violet-950/50 dark:text-violet-300 dark:ring-violet-800/60",
  Dropshipper: "bg-amber-50 text-amber-800 ring-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/60",
  Staff: "bg-emerald-50 text-emerald-700 ring-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800/60",
};

export function ChatRoleBadge({
  role,
  className,
}: {
  role: ChatRoleLabel;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset",
        ROLE_TONE[role],
        className,
      )}
    >
      {role}
    </span>
  );
}

export function ChatAvatar({
  name,
  avatarUrl,
  size = "md",
  isOnline = false,
  className,
}: {
  name: string | null | undefined;
  avatarUrl?: string | null;
  size?: keyof typeof SIZE_MAP;
  isOnline?: boolean;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const s = SIZE_MAP[size];
  const displayName = (name ?? "").trim() || "User";
  const showImage = Boolean(avatarUrl && failedSrc !== avatarUrl);
  const gradient = avatarGradientClass(displayName);
  const initials = avatarInitials(displayName);

  return (
    <span className={cn("relative inline-flex shrink-0 select-none", className)}>
      {showImage ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={avatarUrl!}
          alt={displayName}
          onError={() => setFailedSrc(avatarUrl ?? null)}
          className={cn(
            s.box,
            "rounded-full object-cover ring-1 ring-black/5 dark:ring-white/10",
          )}
        />
      ) : (
        <span
          aria-label={displayName}
          className={cn(
            s.box,
            "inline-flex items-center justify-center rounded-full bg-gradient-to-br font-bold text-white shadow-2xs ring-1 ring-black/5",
            gradient,
          )}
        >
          {initials}
        </span>
      )}
      {isOnline ? (
        <span
          title="Active now"
          aria-label="Online"
          className={cn(
            s.dot,
            "absolute right-0 bottom-0 rounded-full bg-emerald-500 ring-white dark:ring-[#131c1b]",
          )}
        />
      ) : null}
    </span>
  );
}

export function ChatImageLightbox({
  src,
  alt = "Chat attachment",
  onClose,
}: {
  src: string | null;
  alt?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!src) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image preview"
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[90vh] max-w-[92vw] flex-col items-center gap-3"
      >
        <div className="flex w-full items-center justify-end gap-2">
          <a
            href={src}
            download
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-xs font-semibold text-white backdrop-blur transition hover:bg-white/25"
          >
            <MaterialIcon name="download" className="text-[16px]" />
            <span>Download</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image preview"
            className="inline-flex size-9 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          className="max-h-[80vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
        />
      </div>
    </div>
  );
}
