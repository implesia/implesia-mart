"use client";

import Image from "next/image";
import { useId, useState, type ReactNode } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { cn } from "@/lib/utils";

import { FieldLabel } from "./admin-ui";
import { useI18n } from "@/lib/i18n/provider";

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif";
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function releasePreview(src: string) {
  if (src.startsWith("blob:")) URL.revokeObjectURL(src);
}

/** Keeps the file in the browser until Save sends it to the API.
 *  The live site is a Cloudflare Worker and has no disk for this preview.
 */
export async function uploadImage(file: File): Promise<string> {
  if (!TYPES.has(file.type)) {
    throw new Error("Use a JPG, PNG, WEBP, or GIF image.");
  }
  if (file.size > MAX_BYTES) {
    throw new Error("Image must be 5 MB or smaller.");
  }
  return URL.createObjectURL(file);
}

const VIDEO_TYPES = new Set(["video/mp4", "video/webm"]);
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const VIDEO_ACCEPT = "video/mp4,video/webm,.mp4,.webm";

/** Same as uploadImage, for gallery videos: kept in the browser until the form is saved. */
export async function uploadVideo(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  const typeOk = !file.type || VIDEO_TYPES.has(file.type);
  if (!typeOk || !/\.(mp4|webm)$/.test(name)) {
    throw new Error("Use an MP4 or WEBM video.");
  }
  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error("Video must be 50 MB or smaller.");
  }
  return URL.createObjectURL(file);
}

export function MultiImageUpload({
  inputId,
  onUploaded,
  onBusy,
}: {
  inputId?: string;
  onUploaded: (srcs: string[]) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const { tx } = useI18n();
  const fallbackId = useId();
  const id = inputId ?? fallbackId;
  const [dragging, setDragging] = useState(false);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState("");

  async function uploadAll(list: FileList | null | undefined) {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;
    setError("");
    setPending(files.length);
    onBusy?.(true);
    try {
      const results = await Promise.allSettled(files.map(uploadImage));
      const srcs = results.flatMap((result) =>
        result.status === "fulfilled" ? [result.value] : [],
      );
      if (srcs.length) onUploaded(srcs);
      const failed = results.filter(
        (result): result is PromiseRejectedResult =>
          result.status === "rejected",
      );
      if (failed.length === 1)
        setError(
          failed[0].reason instanceof Error
            ? failed[0].reason.message
            : "Upload failed. Try again.",
        );
      else if (failed.length > 1)
        setError(
          `${failed.length} images could not be uploaded. Use JPG, PNG, WEBP, or GIF up to 5 MB.`,
        );
    } finally {
      setPending(0);
      setDragging(false);
      onBusy?.(false);
    }
  }

  const uploading = pending > 0;

  return (
    <div>
      <div
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          if (event.currentTarget.contains(event.relatedTarget as Node | null))
            return;
          setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!uploading) void uploadAll(event.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center gap-2 rounded-2xl border border-dashed border-neutral-300 bg-[#f7f8fa] px-4 py-5 text-center",
          dragging && "border-primary bg-primary/5",
        )}
      >
        <MaterialIcon
          name="add_photo_alternate"
          className="text-[28px] text-neutral-500"
        />
        <p className="text-sm text-neutral-600">
          {uploading
            ? `Uploading ${pending === 1 ? "1 image" : `${pending} images`}…`
            : dragging
              ? tx("Drop to upload")
              : tx("Drop images here, or pick several at once")}
        </p>
        <label
          htmlFor={id}
          className={cn(
            "inline-flex h-9 cursor-pointer items-center rounded-full bg-neutral-950 px-3 text-xs font-semibold text-white hover:bg-neutral-800",
            uploading && "pointer-events-none opacity-50",
          )}
        >
          {tx("Browse images")}
          <input
            id={id}
            type="file"
            accept={ACCEPT}
            multiple
            className="sr-only"
            disabled={uploading}
            onChange={(event) => {
              void uploadAll(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
        <p className="text-xs text-neutral-500">
          {tx("JPG, PNG, WEBP, or GIF. Up to 5 MB each.")}
        </p>
      </div>
      {error ? <p className="mt-1.5 text-xs text-red-600">{error}</p> : null}
    </div>
  );
}

export function ImageField({
  value,
  onChange,
  label = "Image",
  compact = false,
  confirmRemove = false,
  variant = "default",
  tileSize = "md",
  onRemove,
  overlay,
  onBusy,
  error: outerError,
  inputId: givenId,
}: {
  value: string;
  onChange: (src: string) => void;
  label?: string;
  compact?: boolean;
  confirmRemove?: boolean;
  /** `tile`: a small square thumbnail (Shopify style). Click to pick, hover for ×. */
  variant?: "default" | "thumb" | "tile";
  /** Tile only: `md` is 112px, `lg` (a main image) is 144px. */
  tileSize?: "md" | "lg";
  /** Tile only: what × does. Defaults to clearing the image. */
  onRemove?: () => void;
  /** Tile only: extra controls shown on hover in the bottom corner (e.g. reorder). */
  overlay?: ReactNode;
  onBusy?: (busy: boolean) => void;
  /** A problem with this image from the form (required, rejected by the API). */
  error?: string;
  /** Lets the form focus the file control when this image is the first invalid field. */
  inputId?: string;
}) {
  const { tx } = useI18n();
  const fallbackId = useId();
  const inputId = givenId ?? fallbackId;
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  async function upload(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Drop an image file.");
      return;
    }
    setError("");
    setConfirmingRemove(false);
    setUploading(true);
    onBusy?.(true);
    try {
      const src = await uploadImage(file);
      releasePreview(value);
      onChange(src);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Upload failed. Try again.",
      );
    } finally {
      setUploading(false);
      setDragging(false);
      onBusy?.(false);
    }
  }

  const thumb = variant === "thumb";
  // One message at a time: a file the browser rejected first, else the form's own problem.
  const message = error || outerError || "";
  const errorId = message ? `${inputId}-error` : undefined;

  function remove() {
    setConfirmingRemove(false);
    releasePreview(value);
    if (onRemove) onRemove();
    else onChange("");
  }

  if (variant === "tile") {
    const box = tileSize === "lg" ? "size-36" : "size-28";
    return (
      <div className={cn("shrink-0", tileSize === "lg" ? "w-36" : "w-28")}>
        {label ? <FieldLabel htmlFor={inputId}>{label}</FieldLabel> : null}
        <div
          onDragEnter={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            if (event.currentTarget.contains(event.relatedTarget as Node | null))
              return;
            setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void upload(event.dataTransfer.files?.[0]);
          }}
          className={cn(
            "group relative overflow-hidden rounded-xl bg-[#f7f8fa]",
            box,
            value
              ? "ring-1 ring-neutral-200"
              : "border border-dashed border-neutral-300 hover:border-primary",
            message && "ring-1 ring-red-600",
            dragging && "ring-2 ring-primary",
          )}
        >
          <label
            htmlFor={inputId}
            title={value ? "Replace image" : "Add image"}
            className="absolute inset-0 cursor-pointer focus-within:ring-2 focus-within:ring-inset focus-within:ring-primary"
          >
            {value ? (
              <Image
                src={value}
                alt=""
                fill
                unoptimized={value.startsWith("blob:") || value.startsWith("data:")}
                sizes={tileSize === "lg" ? "144px" : "112px"}
                className="object-cover"
              />
            ) : (
              <span className="grid h-full place-items-center text-center text-neutral-500 group-hover:text-primary">
                <span>
                  <MaterialIcon name="add" className="text-[22px]" />
                  <span className="block text-xs font-medium">{tx("Add image")}</span>
                </span>
              </span>
            )}
            <input
              id={inputId}
              type="file"
              accept={ACCEPT}
              className="sr-only"
              disabled={uploading}
              aria-label={value ? "Replace image" : "Add image"}
              aria-invalid={message ? true : undefined}
              aria-describedby={errorId}
              onChange={(event) => {
                void upload(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          {value || onRemove ? (
            <button
              type="button"
              aria-label={tx("Remove image")}
              onClick={() => (confirmRemove && value ? setConfirmingRemove(true) : remove())}
              className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-white/95 text-neutral-700 shadow ring-1 ring-neutral-200 transition-opacity hover:text-red-600 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:opacity-0 sm:group-hover:opacity-100"
            >
              <MaterialIcon name="close" className="text-[16px]" />
            </button>
          ) : null}
          {overlay ? (
            <div className="absolute bottom-1.5 left-1.5 flex gap-1 transition-opacity focus-within:opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
              {overlay}
            </div>
          ) : null}
          {confirmingRemove ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-white/95 p-2 text-center">
              <p className="text-xs font-medium text-neutral-800">{tx("Remove image?")}</p>
              <span className="flex gap-1">
                <button
                  type="button"
                  onClick={remove}
                  className="h-7 rounded-full px-2.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  {tx("Remove")}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingRemove(false)}
                  className="h-7 rounded-full px-2.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100"
                >
                  {tx("Keep")}
                </button>
              </span>
            </div>
          ) : null}
          {dragging ? (
            <div className="pointer-events-none absolute inset-0 grid place-items-center bg-primary/80 text-center text-xs font-semibold text-white">
              {tx("Drop to upload")}
            </div>
          ) : null}
          {uploading ? (
            <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/45 text-center text-xs font-semibold text-white">
              {tx("Uploading…")}
            </div>
          ) : null}
        </div>
        {message ? (
          <p id={errorId} className="mt-1.5 text-xs text-red-700">
            {message}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      {label ? <FieldLabel htmlFor={inputId}>{label}</FieldLabel> : null}
      <div
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          if (event.currentTarget.contains(event.relatedTarget as Node | null))
            return;
          setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void upload(event.dataTransfer.files?.[0]);
        }}
        className={cn(
          "overflow-hidden bg-[#f7f8fa] ring-1 ring-neutral-200",
          thumb
            ? "flex items-center gap-3 rounded-xl p-2"
            : "rounded-2xl",
          message && "ring-red-600",
          dragging && "ring-2 ring-primary",
        )}
      >
        <div
          className={cn(
            "relative shrink-0 bg-[#071820]",
            thumb
              ? "size-16 overflow-hidden rounded-lg"
              : compact
                ? "aspect-square"
                : "aspect-video",
          )}
        >
          {value ? (
            <Image
              src={value}
              alt=""
              fill
              unoptimized={value.startsWith("blob:") || value.startsWith("data:")}
              sizes={thumb ? "64px" : "640px"}
              className={thumb ? "object-cover" : "object-contain p-3"}
            />
          ) : (
            <div className="grid h-full place-items-center px-2 text-center text-white/55">
              <div>
                <MaterialIcon
                  name="add_photo_alternate"
                  className={thumb ? "text-[20px]" : "text-[28px]"}
                />
                {thumb ? null : (
                  <p className="mt-2 text-sm">{tx("Drop an image here")}</p>
                )}
              </div>
            </div>
          )}
          {dragging ? (
            <div className="absolute inset-0 grid place-items-center bg-primary/80 text-center text-xs font-semibold text-white">
              {tx("Drop to upload")}
            </div>
          ) : null}
          {uploading ? (
            <div className="absolute inset-0 grid place-items-center bg-black/45 text-center text-xs font-semibold text-white">
              {tx("Uploading…")}
            </div>
          ) : null}
        </div>
        <div
          className={cn(
            "flex min-w-0 items-center justify-between gap-2",
            thumb
              ? "flex-1"
              : "border-t border-neutral-200 bg-white px-3 py-2",
          )}
        >
          <label
            htmlFor={inputId}
            className="inline-flex h-9 cursor-pointer items-center rounded-full bg-neutral-950 px-3 text-xs font-semibold text-white hover:bg-neutral-800 focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2"
          >
            {value ? tx("Replace image") : tx("Browse")}
            <input
              id={inputId}
              type="file"
              accept={ACCEPT}
              className="peer sr-only"
              disabled={uploading}
              aria-invalid={message ? true : undefined}
              aria-describedby={errorId}
              onChange={(event) => {
                void upload(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          {value ? (
            confirmingRemove ? (
              <span className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    releasePreview(value);
                    onChange("");
                    setConfirmingRemove(false);
                  }}
                  className="h-9 rounded-full px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  {tx("Remove image")}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingRemove(false)}
                  className="h-9 rounded-full px-3 text-xs font-medium text-neutral-600 hover:bg-neutral-100"
                >
                  {tx("Keep")}
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (confirmRemove) {
                    setConfirmingRemove(true);
                    return;
                  }
                  releasePreview(value);
                  onChange("");
                }}
                className="h-9 rounded-full px-3 text-xs font-medium text-neutral-500 hover:bg-neutral-100 hover:text-red-600"
              >
                {tx("Remove")}
              </button>
            )
          ) : (
            <p className="text-xs text-neutral-500">
              {tx("JPG, PNG, WEBP, or GIF. Up to 5 MB.")}
            </p>
          )}
        </div>
      </div>
      {message ? (
        <p id={errorId} className="mt-1.5 text-xs text-red-700">
          {message}
        </p>
      ) : null}
    </div>
  );
}
