"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  blankFaq,
  blankGalleryImage,
  blankSpec,
  SPEC_GROUP_OPTIONS,
  type ProductFaqRow,
  type ProductGalleryImage,
  type ProductSpecRow,
  type ProductStorefrontContent,
} from "@/lib/mart-mock/product-content";
import { cn } from "@/lib/utils";

import {
  adminButtonClass,
  adminFieldClass,
  FieldLabel,
} from "../../_components/admin-ui";
import { youtubeId, youtubeThumb } from "@/lib/mart-api/youtube";

import {
  ImageField,
  uploadImage,
  uploadVideo,
  VIDEO_ACCEPT,
} from "../../_components/image-field";
import { useI18n } from "@/lib/i18n/provider";

export function ProductCopyFields({
  formId,
  content,
  onChange,
}: {
  formId: string;
  content: ProductStorefrontContent;
  onChange: (content: ProductStorefrontContent) => void;
}) {
  const { tx } = useI18n();
  return (
    <div className="grid gap-4">
      <div>
        <FieldLabel htmlFor={`${formId}-tagline`}>
          {tx("Label above the name")}
        </FieldLabel>
        <input
          id={`${formId}-tagline`}
          value={content.tagline}
          onChange={(event) =>
            onChange({ ...content, tagline: event.target.value })
          }
          placeholder={tx("Shown above the product name")}
          className={adminFieldClass}
        />
      </div>
      <div>
        <FieldLabel htmlFor={`${formId}-description`}>
          {tx("Product description")}
        </FieldLabel>
        <textarea
          id={`${formId}-description`}
          value={content.description}
          onChange={(event) =>
            onChange({ ...content, description: event.target.value })
          }
          rows={5}
          placeholder={tx("The paragraph under the product name")}
          className={cn(adminFieldClass, "h-auto py-3 leading-relaxed")}
        />
      </div>
    </div>
  );
}

const MAX_GALLERY = 12;

export function ProductGalleryFields({
  content,
  onChange,
  onBusy,
}: {
  content: ProductStorefrontContent;
  onChange: (content: ProductStorefrontContent) => void;
  onBusy: (busy: boolean) => void;
}) {
  const { tx } = useI18n();
  const addId = useId();
  const [adding, setAdding] = useState(0);
  const [addError, setAddError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; openUp: boolean } | null>(
    null,
  );
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState("");
  const full = content.gallery.length >= MAX_GALLERY;

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const menuWidth = 208;
    const estimatedHeight = 168;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    const top = openUp ? rect.top - 6 : rect.bottom + 6;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8));
    setMenuPos({ top, left, openUp });
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onViewportChange = () => updateMenuPosition();
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onViewportChange, true);
    window.addEventListener("resize", onViewportChange);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onViewportChange, true);
      window.removeEventListener("resize", onViewportChange);
    };
  }, [menuOpen, updateMenuPosition]);

  function update(index: number, patch: Partial<ProductGalleryImage>) {
    onChange({
      ...content,
      gallery: content.gallery.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    });
  }

  function append(items: ProductGalleryImage[]) {
    const room = MAX_GALLERY - content.gallery.length;
    if (items.length > room) {
      setAddError(`A product can have at most ${MAX_GALLERY} gallery items.`);
    }
    if (room > 0 && items.length) {
      onChange({ ...content, gallery: [...content.gallery, ...items.slice(0, room)] });
    }
  }

  // Same upload as each tile (kept in the browser until Save), several files at once.
  async function addFiles(list: FileList | null, kind: "image" | "video") {
    const files = Array.from(list ?? []);
    setMenuOpen(false);
    if (files.length === 0) return;
    setAddError("");
    setAdding(files.length);
    onBusy(true);
    try {
      const upload = kind === "video" ? uploadVideo : uploadImage;
      const results = await Promise.allSettled(files.map(upload));
      append(
        results.flatMap((result) =>
          result.status === "fulfilled"
            ? [{ ...blankGalleryImage(), kind, src: result.value }]
            : [],
        ),
      );
      const failed = results.find(
        (result): result is PromiseRejectedResult => result.status === "rejected",
      );
      if (failed) {
        setAddError(
          failed.reason instanceof Error
            ? failed.reason.message
            : "Upload failed. Try again.",
        );
      }
    } finally {
      setAdding(0);
      onBusy(false);
    }
  }

  function addLink() {
    const id = youtubeId(link);
    if (!id) {
      setLinkError(
        "Not a YouTube video link. Paste a youtube.com/watch, youtu.be, or Shorts link.",
      );
      return;
    }
    setAddError("");
    append([{ ...blankGalleryImage(), kind: "youtube", youtubeId: id }]);
    setLink("");
    setLinkError("");
    setLinkOpen(false);
  }

  function remove(item: ProductGalleryImage) {
    if (item.src.startsWith("blob:")) URL.revokeObjectURL(item.src);
    if (item.thumbnail?.startsWith("blob:")) URL.revokeObjectURL(item.thumbnail);
    onChange({
      ...content,
      gallery: content.gallery.filter((row) => row.id !== item.id),
    });
  }

  const menuItemClass =
    "flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-neutral-800 hover:bg-neutral-100 focus-within:bg-neutral-100 focus-visible:bg-neutral-100 focus-visible:outline-none";

  return (
    <div className="mt-5 border-t border-neutral-100 pt-4">
      <h3 className="text-sm font-semibold text-neutral-950">{tx("Gallery")}</h3>
      <p className="mt-1 text-sm text-neutral-500">
        {tx("Photos and videos appear on the product page. The catalog image above is the thumbnail. An existing product video stays first and is not edited here.")}
      </p>
      <ul className="mt-4 flex flex-wrap gap-3" aria-label={tx("Gallery photos")}>
        {content.gallery.map((item, index) => {
          const overlay = (
            <>
              <TileButton
                label={`Move item ${index + 1} earlier`}
                icon="chevron_left"
                disabled={index === 0}
                onClick={() =>
                  onChange({
                    ...content,
                    gallery: move(content.gallery, index, index - 1),
                  })
                }
              />
              <TileButton
                label={`Move item ${index + 1} later`}
                icon="chevron_right"
                disabled={index === content.gallery.length - 1}
                onClick={() =>
                  onChange({
                    ...content,
                    gallery: move(content.gallery, index, index + 1),
                  })
                }
              />
            </>
          );
          return (
            <li key={item.id} className="w-28">
              {item.kind === "video" || item.kind === "youtube" ? (
                <VideoTile item={item} overlay={overlay} onRemove={() => remove(item)} />
              ) : (
                <ImageField
                  label=""
                  variant="tile"
                  value={item.src}
                  onChange={(src) => update(index, { src })}
                  onRemove={() => remove(item)}
                  overlay={overlay}
                  onBusy={onBusy}
                />
              )}
              <input
                value={item.alt}
                onChange={(event) => update(index, { alt: event.target.value })}
                placeholder={tx("Description")}
                aria-label={`Item ${index + 1} description`}
                className="mt-1.5 h-8 w-full rounded-lg bg-white px-2 text-xs text-neutral-800 ring-1 ring-neutral-200 placeholder:text-neutral-400 focus:ring-2 focus:ring-primary/40 focus:outline-none"
              />
              {!item.alt.trim() ? (
                <p className="mt-1 text-[11px] leading-tight text-neutral-500">
                  {tx("Empty: the product name is used.")}
                </p>
              ) : null}
              {item.kind === "video" || item.kind === "youtube" ? (
                <ThumbnailControls
                  item={item}
                  index={index}
                  onChange={(thumbnail) => update(index, { thumbnail })}
                  onError={setAddError}
                />
              ) : null}
            </li>
          );
        })}
        {full ? null : (
          <li className="relative w-28">
            <button
              ref={triggerRef}
              type="button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              disabled={adding > 0}
              onClick={() => {
                if (menuOpen) {
                  setMenuOpen(false);
                } else {
                  updateMenuPosition();
                  setMenuOpen(true);
                }
              }}
              className="grid size-28 place-items-center rounded-xl border border-dashed border-neutral-300 bg-[#f7f8fa] text-center text-neutral-500 hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:opacity-60"
            >
              <span>
                <MaterialIcon name="add" className="text-[22px]" />
                <span className="block text-xs font-medium">
                  {adding > 0 ? tx("Uploading…") : tx("Add")}
                </span>
              </span>
            </button>
            {/* The pickers stay mounted: the menu closes as soon as focus leaves it,
                which would unmount an input inside it before its change event. */}
            <input
              ref={imageInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              hidden
              tabIndex={-1}
              onChange={(event) => {
                void addFiles(event.target.files, "image");
                event.target.value = "";
              }}
            />
            <input
              ref={videoInput}
              type="file"
              accept={VIDEO_ACCEPT}
              multiple
              hidden
              tabIndex={-1}
              onChange={(event) => {
                void addFiles(event.target.files, "video");
                event.target.value = "";
              }}
            />
            {menuOpen && menuPos && typeof document !== "undefined"
              ? createPortal(
                  <div
                    ref={menuRef}
                    role="menu"
                    aria-label={tx("Add to gallery")}
                    style={{
                      top: menuPos.top,
                      left: menuPos.left,
                      transform: menuPos.openUp ? "translateY(-100%)" : undefined,
                    }}
                    className="fixed z-50 w-52 rounded-xl bg-white p-1 shadow-xl ring-1 ring-neutral-200"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      className={menuItemClass}
                      onClick={() => {
                        setMenuOpen(false);
                        imageInput.current?.click();
                      }}
                    >
                      <MaterialIcon name="image" className="text-[18px] text-neutral-500" />
                      {tx("Image")}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className={menuItemClass}
                      onClick={() => {
                        setMenuOpen(false);
                        videoInput.current?.click();
                      }}
                    >
                      <MaterialIcon name="movie" className="text-[18px] text-neutral-500" />
                      <span>
                        {tx("Video")}
                        <span className="block text-xs text-neutral-500">{tx("MP4 or WEBM, up to 50 MB")}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className={menuItemClass}
                      onClick={() => {
                        setMenuOpen(false);
                        setLinkOpen(true);
                        setLinkError("");
                      }}
                    >
                      <MaterialIcon name="smart_display" className="text-[18px] text-neutral-500" />
                      {tx("YouTube link")}
                    </button>
                  </div>,
                  document.body,
                )
              : null}
          </li>
        )}
      </ul>
      {linkOpen ? (
        <div className="mt-3 max-w-xl">
          <FieldLabel htmlFor={addId}>{tx("YouTube link")}</FieldLabel>
          <div className="flex flex-wrap gap-2">
            <input
              id={addId}
              type="url"
              inputMode="url"
              autoFocus
              value={link}
              placeholder="https://www.youtube.com/watch?v=…"
              aria-invalid={linkError ? true : undefined}
              aria-describedby={linkError ? `${addId}-error` : undefined}
              onChange={(event) => {
                setLink(event.target.value);
                if (linkError) setLinkError("");
              }}
              onKeyDown={(event) => {
                // Enter adds the link; it must not submit the product form.
                if (event.key === "Enter") {
                  event.preventDefault();
                  addLink();
                }
              }}
              className={cn(adminFieldClass, "min-w-0 flex-1")}
            />
            <button type="button" onClick={addLink} className={adminButtonClass.secondary}>
              {tx("Add video")}
            </button>
            <button
              type="button"
              onClick={() => {
                setLinkOpen(false);
                setLink("");
                setLinkError("");
              }}
              className="h-10 rounded-full px-3 text-sm font-medium text-neutral-600 hover:bg-neutral-100"
            >
              {tx("Cancel")}
            </button>
          </div>
          {linkError ? (
            <p id={`${addId}-error`} className="mt-1.5 text-xs text-red-700">
              {linkError}
            </p>
          ) : null}
        </div>
      ) : null}
      {addError ? <p className="mt-1.5 text-xs text-red-700">{addError}</p> : null}
      {content.gallery.length === 0 ? (
        <p className="mt-2 text-xs text-neutral-500">
          {tx("No gallery photos. The product page uses the catalog image.")}
        </p>
      ) : null}
    </div>
  );
}

/** Uploaded video or YouTube link: a still frame with a play mark, same size as a photo tile. */
function VideoTile({
  item,
  overlay,
  onRemove,
}: {
  item: ProductGalleryImage;
  overlay: ReactNode;
  onRemove: () => void;
}) {
  const { tx } = useI18n();
  const youtube = item.kind === "youtube" && item.youtubeId;
  return (
    <div className="group relative size-28 overflow-hidden rounded-xl bg-neutral-900 ring-1 ring-neutral-200">
      {item.thumbnail ? (
        <Image
          src={item.thumbnail}
          alt=""
          fill
          unoptimized={item.thumbnail.startsWith("blob:")}
          sizes="112px"
          className="object-cover"
        />
      ) : youtube ? (
        <Image
          src={youtubeThumb(item.youtubeId!)}
          alt=""
          fill
          sizes="112px"
          className="object-cover"
        />
      ) : (
        <video
          src={item.src}
          muted
          playsInline
          preload="metadata"
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      <span className="pointer-events-none absolute inset-0 grid place-items-center">
        <span className="grid size-8 place-items-center rounded-full bg-white/95 text-neutral-900 shadow">
          <MaterialIcon name="play_arrow" className="text-[20px]" />
        </span>
      </span>
      <span className="pointer-events-none absolute right-1.5 bottom-1.5 rounded bg-black/60 px-1 text-[10px] font-semibold text-white">
        {youtube ? tx("YouTube") : tx("Video")}
      </span>
      <button
        type="button"
        aria-label={youtube ? "Remove YouTube video" : "Remove video"}
        onClick={onRemove}
        className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-white/95 text-neutral-700 shadow ring-1 ring-neutral-200 transition-opacity hover:text-red-600 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:opacity-0 sm:group-hover:opacity-100"
      >
        <MaterialIcon name="close" className="text-[16px]" />
      </button>
      <div className="absolute bottom-1.5 left-1.5 flex gap-1 transition-opacity focus-within:opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
        {overlay}
      </div>
    </div>
  );
}

/** Optional custom thumbnail for a video or YouTube item. Without one the default frame stays. */
function ThumbnailControls({
  item,
  index,
  onChange,
  onError,
}: {
  item: ProductGalleryImage;
  index: number;
  onChange: (thumbnail: string) => void;
  onError: (message: string) => void;
}) {
  const { tx } = useI18n();
  const input = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    try {
      const src = await uploadImage(file);
      if (item.thumbnail?.startsWith("blob:")) URL.revokeObjectURL(item.thumbnail);
      onError("");
      onChange(src);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Upload failed. Try again.");
    }
  }

  function clear() {
    if (item.thumbnail?.startsWith("blob:")) URL.revokeObjectURL(item.thumbnail);
    onChange("");
  }

  const linkClass =
    "rounded text-[11px] font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none";
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        hidden
        tabIndex={-1}
        onChange={(event) => {
          void pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        className={linkClass}
        aria-label={`${item.thumbnail ? "Change" : "Add"} thumbnail for item ${index + 1}`}
        onClick={() => input.current?.click()}
      >
        {item.thumbnail ? tx("Change thumbnail") : tx("Add thumbnail")}
      </button>
      {item.thumbnail ? (
        <button
          type="button"
          className="rounded text-[11px] font-medium text-neutral-500 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          aria-label={`Remove thumbnail for item ${index + 1}`}
          onClick={clear}
        >
          {tx("Remove")}
        </button>
      ) : null}
    </div>
  );
}

function TileButton({
  label,
  icon,
  disabled,
  onClick,
}: {
  label: string;
  icon: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-6 place-items-center rounded-full bg-white/95 text-neutral-700 shadow ring-1 ring-neutral-200 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:hidden"
    >
      <MaterialIcon name={icon} className="text-[16px]" />
    </button>
  );
}

export function ProductDetailFields({
  formId,
  content,
  onChange,
  category,
}: {
  formId: string;
  content: ProductStorefrontContent;
  onChange: (content: ProductStorefrontContent) => void;
  /** Top-level category slug. Only used to suggest empty specification rows. */
  category?: string;
}) {
  const { tx } = useI18n();
  return (
    <div className="space-y-6">
      <LineList
        label={tx("Highlights")}
        hint={tx("Checklist under the price on the product page.")}
        items={content.highlights}
        placeholder={tx("Highlight")}
        addLabel="Add highlight"
        onChange={(highlights) => onChange({ ...content, highlights })}
      />
      <LineList
        label={tx("Suitable for")}
        hint={tx("Shown in the buy box and again on the details tab.")}
        items={content.suitableFor}
        placeholder={tx("Who or what it is for")}
        addLabel="Add item"
        onChange={(suitableFor) => onChange({ ...content, suitableFor })}
      />
      <div className="border-t border-neutral-100 pt-5">
        <h3 className="text-sm font-semibold text-neutral-950">{tx("Details tab")}</h3>
        <p className="mt-1 text-sm text-neutral-500">
          {tx("The story customers read on the details tab.")}
        </p>
        <div className="mt-4 grid gap-4">
          <div>
            <FieldLabel htmlFor={`${formId}-story-heading`}>{tx("Heading")}</FieldLabel>
            <input
              id={`${formId}-story-heading`}
              value={content.storyHeading}
              onChange={(event) =>
                onChange({ ...content, storyHeading: event.target.value })
              }
              className={adminFieldClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor={`${formId}-story-body`}>{tx("Story")}</FieldLabel>
            <textarea
              id={`${formId}-story-body`}
              value={content.storyBody}
              rows={5}
              onChange={(event) =>
                onChange({ ...content, storyBody: event.target.value })
              }
              className={cn(adminFieldClass, "h-auto py-3 leading-relaxed")}
            />
          </div>
          <LineList
            label={tx("Story points")}
            hint={tx("Short points under the story.")}
            items={content.storyBullets}
            placeholder={tx("Point")}
            addLabel="Add point"
            onChange={(storyBullets) => onChange({ ...content, storyBullets })}
          />
          <LineList
            label={tx("How to use")}
            hint={tx("Numbered steps on the details tab.")}
            items={content.howToUse}
            placeholder={tx("Step")}
            addLabel="Add step"
            onChange={(howToUse) => onChange({ ...content, howToUse })}
          />
        </div>
      </div>
      <SpecList content={content} onChange={onChange} category={category} />
      <LineList
        label={tx("What's included")}
        hint={tx("Package list on the specifications tab.")}
        items={content.packageItems}
        placeholder={tx("Item in the package")}
        addLabel="Add item"
        onChange={(packageItems) => onChange({ ...content, packageItems })}
      />
      <FaqList formId={formId} content={content} onChange={onChange} />
      <div className="border-t border-neutral-100 pt-5">
        <h3 className="text-sm font-semibold text-neutral-950">{tx("Quality note")}</h3>
        <p className="mt-1 text-sm text-neutral-500">
          {tx("The quality card on the details tab. The checklist beside it stays the same for every product.")}
        </p>
        <div className="mt-4 grid gap-4">
          <div>
            <FieldLabel htmlFor={`${formId}-quality-title`}>{tx("Title")}</FieldLabel>
            <input
              id={`${formId}-quality-title`}
              value={content.qualityTitle}
              onChange={(event) =>
                onChange({ ...content, qualityTitle: event.target.value })
              }
              className={adminFieldClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor={`${formId}-quality-body`}>{tx("Text")}</FieldLabel>
            <textarea
              id={`${formId}-quality-body`}
              value={content.qualityBody}
              rows={3}
              onChange={(event) =>
                onChange({ ...content, qualityBody: event.target.value })
              }
              className={cn(adminFieldClass, "h-auto py-3 leading-relaxed")}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Labels worth asking about, per category. They add EMPTY rows: nothing is filled in and a row
 * with no value is not saved, so no spec is ever invented.
 */
const SPEC_SUGGESTIONS: Record<string, { label: string; group: ProductSpecRow["group"] }[]> = {
  gadgets: [
    { label: "Battery capacity", group: "power" },
    { label: "Charging", group: "power" },
    { label: "Connectivity", group: "connectivity" },
    { label: "Dimensions", group: "dimensions" },
    { label: "Warranty", group: "general" },
  ],
  fashion: [
    { label: "Fabric", group: "fabric" },
    { label: "Fit", group: "sizing" },
    { label: "Care", group: "care" },
    { label: "Customization", group: "customization" },
  ],
};

function SpecList({
  content,
  onChange,
  category,
}: {
  content: ProductStorefrontContent;
  onChange: (content: ProductStorefrontContent) => void;
  category?: string;
}) {
  const { tx } = useI18n();
  const suggestions = (SPEC_SUGGESTIONS[category ?? ""] ?? []).filter(
    (item) =>
      !content.specs.some(
        (row) => row.label.trim().toLowerCase() === item.label.toLowerCase(),
      ),
  );
  function update(id: string, patch: Partial<ProductSpecRow>) {
    onChange({
      ...content,
      specs: content.specs.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    });
  }

  return (
    <div className="space-y-4 pt-5 border-t border-neutral-100">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-neutral-950">{tx("Specifications")}</h3>
          <p className="mt-1 text-sm text-neutral-500">
            {tx("Rows on the specifications tab, grouped by topic. The first few also appear beside the gallery on large screens.")}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onChange({ ...content, specs: [...content.specs, blankSpec()] })
          }
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-neutral-950 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
        >
          <MaterialIcon name="add" className="text-[18px]" />
          {tx("Add specification")}
        </button>
      </div>

      {/* Suggestions */}
      {suggestions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-neutral-50 p-3 ring-1 ring-neutral-200/60" data-testid="spec-suggestions">
          <span className="flex items-center gap-1.5 text-xs font-medium text-neutral-600">
            <MaterialIcon name="lightbulb" className="text-[14px] text-amber-500" />
            {tx("Suggested for this category:")}
          </span>
          {suggestions.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() =>
                onChange({
                  ...content,
                  specs: [
                    ...content.specs,
                    { ...blankSpec(), label: item.label, group: item.group },
                  ],
                })
              }
              className="inline-flex h-7 items-center gap-1 rounded-full bg-white px-2.5 text-xs font-semibold text-neutral-700 ring-1 ring-neutral-200 transition-all hover:-translate-y-px hover:bg-neutral-950 hover:text-white hover:ring-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <MaterialIcon name="add" className="text-[12px]" />
              {item.label}
            </button>
          ))}
        </div>
      ) : null}

      {/* List */}
      {content.specs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-neutral-200 bg-neutral-50/50 py-8 text-center">
          <MaterialIcon name="list_alt" className="mb-2 text-[32px] text-neutral-300" />
          <p className="text-sm font-medium text-neutral-600">{tx("No specifications yet")}</p>
          <p className="mt-0.5 text-xs text-neutral-500">{tx("Add rows to display product details.")}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {content.specs.map((item, index) => (
            <li
              key={item.id}
              className="group rounded-xl border border-neutral-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-neutral-100 pb-2">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <span className="grid size-5 place-items-center rounded-md bg-neutral-100 text-neutral-600">
                    {index + 1}
                  </span>
                  {tx("Specification")}
                </p>
                <RowActions
                  label={`specification ${index + 1}`}
                  disableUp={index === 0}
                  disableDown={index === content.specs.length - 1}
                  onUp={() => onChange({ ...content, specs: move(content.specs, index, index - 1) })}
                  onDown={() => onChange({ ...content, specs: move(content.specs, index, index + 1) })}
                  onRemove={() => onChange({ ...content, specs: content.specs.filter((row) => row.id !== item.id) })}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_minmax(0,1fr)]">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-neutral-600">{tx("Group")}</span>
                  <select
                    value={item.group}
                    aria-label={`Group for specification ${index + 1}`}
                    onChange={(event) => update(item.id, { group: event.target.value as ProductSpecRow["group"] })}
                    className={adminFieldClass}
                  >
                    {SPEC_GROUP_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>{option.label}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-neutral-600">{tx("Specification")}</span>
                  <input
                    value={item.label}
                    aria-label={`Name for specification ${index + 1}`}
                    onChange={(event) => update(item.id, { label: event.target.value })}
                    className={adminFieldClass}
                    placeholder={tx("e.g. Material")}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-neutral-600">{tx("Value")}</span>
                  <input
                    value={item.value}
                    aria-label={`Value for specification ${index + 1}`}
                    onChange={(event) => update(item.id, { value: event.target.value })}
                    className={adminFieldClass}
                    placeholder={tx("e.g. Cotton")}
                  />
                </label>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}


function FaqList({
  formId,
  content,
  onChange,
}: {
  formId: string;
  content: ProductStorefrontContent;
  onChange: (content: ProductStorefrontContent) => void;
}) {
  const { tx } = useI18n();
  function update(id: string, patch: Partial<ProductFaqRow>) {
    onChange({
      ...content,
      faqs: content.faqs.map((item) => item.id === id ? { ...item, ...patch } : item),
    });
  }

  return (
    <div className="space-y-4 pt-5 border-t border-neutral-100">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-neutral-950">{tx("Questions")}</h3>
          <p className="mt-1 text-sm text-neutral-500">
            {tx("The questions tab. Leave this empty to hide that tab.")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange({ ...content, faqs: [...content.faqs, blankFaq()] })}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-neutral-950 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
        >
          <MaterialIcon name="add" className="text-[18px]" />
          {tx("Add question")}
        </button>
      </div>

      {content.faqs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-neutral-200 bg-neutral-50/50 py-8 text-center">
          <MaterialIcon name="help_outline" className="mb-2 text-[32px] text-neutral-300" />
          <p className="text-sm font-medium text-neutral-600">{tx("No questions yet")}</p>
          <p className="mt-0.5 text-xs text-neutral-500">{tx("Add FAQs to display them on the product page.")}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {content.faqs.map((item, index) => (
            <li key={item.id} className="group rounded-xl border border-neutral-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-neutral-100 pb-2">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <span className="grid size-5 place-items-center rounded-md bg-neutral-100 text-neutral-600">
                    Q{index + 1}
                  </span>
                  {tx("Question")}
                </p>
                <RowActions
                  label={`question ${index + 1}`}
                  disableUp={index === 0}
                  disableDown={index === content.faqs.length - 1}
                  onUp={() => onChange({ ...content, faqs: move(content.faqs, index, index - 1) })}
                  onDown={() => onChange({ ...content, faqs: move(content.faqs, index, index + 1) })}
                  onRemove={() => onChange({ ...content, faqs: content.faqs.filter((row) => row.id !== item.id) })}
                />
              </div>
              <div className="grid gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-neutral-600">{tx("Question")}</span>
                  <input
                    id={`${formId}-faq-q-${item.id}`}
                    value={item.question}
                    onChange={(event) => update(item.id, { question: event.target.value })}
                    className={adminFieldClass}
                    placeholder={tx("What do customers ask?")}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-neutral-600">{tx("Answer")}</span>
                  <textarea
                    id={`${formId}-faq-a-${item.id}`}
                    value={item.answer}
                    rows={3}
                    onChange={(event) => update(item.id, { answer: event.target.value })}
                    className={cn(adminFieldClass, "h-auto py-2.5 leading-relaxed")}
                    placeholder={tx("Provide a clear, helpful answer.")}
                  />
                </label>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LineList({
  label,
  hint,
  items,
  placeholder,
  addLabel,
  onChange,
}: {
  label: string;
  hint: string;
  items: string[];
  placeholder: string;
  addLabel: string;
  onChange: (items: string[]) => void;
}) {
  const { tx } = useI18n();
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-neutral-950">{label}</h3>
          <p className="mt-1 text-sm text-neutral-500">{hint}</p>
        </div>
        <button
          type="button"
          onClick={() => onChange([...items, ""])}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-neutral-950 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
        >
          <MaterialIcon name="add" className="text-[18px]" />
          {addLabel}
        </button>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-neutral-200 bg-neutral-50/50 py-6 text-center">
          <p className="text-sm font-medium text-neutral-600">{tx("None yet")}</p>
          <p className="mt-0.5 text-xs text-neutral-500">{tx("Click &quot;")}{addLabel}{tx("&quot; above to start.")}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((item, index) => (
            <li
              key={`${label}-${index}`}
              className="group flex items-center gap-2 rounded-xl border border-neutral-200 bg-white p-1.5 pl-2 shadow-sm transition-colors focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/15"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-md bg-neutral-100 text-[11px] font-bold text-neutral-500">
                {index + 1}
              </span>
              <input
                value={item}
                aria-label={`${label} ${index + 1}`}
                placeholder={placeholder}
                onChange={(event) =>
                  onChange(items.map((row, rowIndex) => rowIndex === index ? event.target.value : row))
                }
                className="min-w-0 flex-1 border-0 bg-transparent px-1 py-1 text-sm text-neutral-950 outline-none placeholder:text-neutral-400"
              />
              <RowActions
                label={`${label} ${index + 1}`}
                disableUp={index === 0}
                disableDown={index === items.length - 1}
                onUp={() => onChange(move(items, index, index - 1))}
                onDown={() => onChange(move(items, index, index + 1))}
                onRemove={() => onChange(items.filter((_, rowIndex) => rowIndex !== index))}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}


function RowActions({
  label,
  disableUp,
  disableDown,
  onUp,
  onDown,
  onRemove,
}: {
  label: string;
  disableUp: boolean;
  disableDown: boolean;
  onUp: () => void;
  onDown: () => void;
  onRemove: () => void;
}) {
  return (
    <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-neutral-50 p-0.5 opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
      <IconButton
        label={`Move ${label} up`}
        disabled={disableUp}
        onClick={onUp}
        icon="arrow_upward"
      />
      <IconButton
        label={`Move ${label} down`}
        disabled={disableDown}
        onClick={onDown}
        icon="arrow_downward"
      />
      <span className="mx-0.5 h-4 w-px bg-neutral-200" aria-hidden />
      <IconButton label={`Remove ${label}`} onClick={onRemove} icon="delete" />
    </span>
  );
}


function IconButton({
  label,
  disabled,
  onClick,
  icon,
  danger,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  icon: string;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid size-7 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed",
        danger
          ? "text-neutral-400 hover:bg-red-50 hover:text-red-600"
          : "text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900"
      )}
    >
      <MaterialIcon name={icon} className="text-[16px]" />
    </button>
  );
}

function move<T>(items: T[], from: number, to: number) {
  if (to < 0 || to >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  if (item === undefined) return items;
  next.splice(to, 0, item);
  return next;
}
