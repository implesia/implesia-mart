"use client";

import { useEffect, useId, useRef, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { HomeMediaView } from "@/app/(client)/_components/home/media-section";
import { adminCoverSrc } from "@/lib/blog-view";
import {
  HOME_MEDIA_LIMITS,
  blankHomeMedia,
  homeMediaDraftError,
  homeMediaPreview,
  renderableHomeMedia,
  type HomeMediaAdmin,
  type HomeMediaType,
} from "@/lib/home-media-view";
import { getAdminHomeMedia, saveHomeMedia } from "@/lib/mart-api/home-media";
import { MartApiError } from "@/lib/mart-api/products";
import { youtubeId } from "@/lib/mart-api/youtube";
import { cn } from "@/lib/utils";

import {
  ActiveStatusField,
  AdminLoading,
  AdminNotice,
  adminButtonClass,
  adminFieldClass,
  FieldLabel,
} from "../../_components/admin-ui";
import { ImageField, VIDEO_ACCEPT, uploadVideo } from "../../_components/image-field";
import { HomeCmsHeader } from "./home-cms-header";
import { useI18n } from "@/lib/i18n/provider";

const SAME = (a: HomeMediaAdmin, b: HomeMediaAdmin) => JSON.stringify(a) === JSON.stringify(b);
const TYPES: { id: HomeMediaType; label: string; icon: string }[] = [
  { id: "image", label: "Image", icon: "image" },
  { id: "video", label: "Video", icon: "movie" },
  { id: "youtube", label: "YouTube", icon: "smart_display" },
];

type Toast = { tone: "success" | "error"; message: string; key: number };

function revokeBlobs(...srcs: string[]) {
  for (const src of srcs) if (src.startsWith("blob:")) URL.revokeObjectURL(src);
}

export function HomeMediaEditor() {
  const { tx } = useI18n();
  const [saved, setSaved] = useState<HomeMediaAdmin | null>(null);
  const [draft, setDraft] = useState<HomeMediaAdmin>(blankHomeMedia);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = useId();
  const formId = `${id}-form`;

  useEffect(() => {
    let cancelled = false;
    getAdminHomeMedia()
      .then((next) => {
        if (cancelled) return;
        setSaved(next);
        setDraft(next);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setLoadError(e instanceof MartApiError ? e.message : "Could not load the media section.");
        }
      });
    return () => {
      cancelled = true;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function notify(tone: Toast["tone"], message: string) {
    if (timer.current) clearTimeout(timer.current);
    setToast({ tone, message, key: Date.now() });
    timer.current = setTimeout(() => setToast(null), 5000);
  }

  const dirty = saved ? !SAME(saved, draft) : false;

  function change(patch: Partial<HomeMediaAdmin>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function pickVideo(file: File | undefined) {
    if (!file) return;
    uploadVideo(file)
      .then((videoSrc) => {
        revokeBlobs(draft.videoSrc);
        change({ videoSrc });
      })
      .catch((e: unknown) =>
        notify("error", e instanceof Error ? e.message : "Use an MP4 or WEBM video."),
      );
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !dirty) return;
    const problem = homeMediaDraftError(draft);
    if (problem) {
      notify("error", problem);
      return;
    }
    setBusy(true);
    try {
      const next = await saveHomeMedia(draft);
      revokeBlobs(draft.imageSrc, draft.videoSrc, draft.thumbnailSrc);
      setSaved(next);
      setDraft(next);
      notify(
        "success",
        next.isActive
          ? "Saved. The section is live on the home page."
          : "Saved. The section is hidden.",
      );
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Could not save the media section.");
    } finally {
      setBusy(false);
    }
  }

  const header = (
    <HomeCmsHeader
      title={tx("Video / media")}
      description={tx("An image, uploaded video, or YouTube video shown directly above customer reviews. Hidden until you turn it on.")}
      sectionId="media"
      extra={
        saved ? (
          <button
            type="submit"
            form={formId}
            disabled={!dirty || busy || picking}
            className={cn(adminButtonClass.primary, "flex-1 justify-center sm:flex-none")}
          >
            {busy ? tx("Saving…") : tx("Save section")}
          </button>
        ) : undefined
      }
    />
  );

  if (loadError) {
    return (
      <div className="min-w-0 space-y-4">
        {header}
        <AdminNotice tone="warning">{loadError}</AdminNotice>
      </div>
    );
  }
  if (!saved) {
    return (
      <div className="min-w-0 space-y-4">
        {header}
        <AdminLoading />
      </div>
    );
  }

  const youtubeLink = draft.youtubeUrl.trim();
  const youtubeBad = draft.mediaType === "youtube" && youtubeLink !== "" && !youtubeId(youtubeLink);
  const preview = renderableHomeMedia(homeMediaPreview(draft), { preview: true });

  return (
    <div className="min-w-0 space-y-4">
      {header}

      {saved.mediaNeedsUpload ? (
        <AdminNotice tone="warning">
          {tx("A saved file can no longer be shown on the site. Upload it again and save.")}
        </AdminNotice>
      ) : null}

      {/* Live Preview at Top */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-neutral-200/90">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-neutral-950">{tx("Live preview")}</h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              {tx("Preview how your image, video, or YouTube showcase appears on the home page.")}
            </p>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold",
              draft.isActive && preview
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
                : "bg-neutral-100 text-neutral-600",
            )}
          >
            <span
              className={cn(
                "size-1.5 rounded-full",
                draft.isActive && preview ? "bg-emerald-500" : "bg-neutral-400",
              )}
            />
            {draft.isActive && preview ? tx("Live on home page") : tx("Hidden")}
          </span>
        </div>

        <div className="bg-[#f5f6f8] p-3.5 sm:p-5">
          {preview ? (
            <div className="overflow-hidden rounded-2xl bg-white p-3 ring-1 ring-neutral-200/80 sm:p-5">
              <HomeMediaView view={preview} />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-white px-4 py-10 text-center">
              <span className="grid size-11 place-items-center rounded-2xl bg-neutral-100 text-neutral-400">
                <MaterialIcon name="smart_display" className="text-[24px]" />
              </span>
              <p className="mt-2.5 text-sm font-semibold text-neutral-900">{tx("No media configured yet")}</p>
              <p className="mt-1 max-w-sm text-xs text-neutral-500">
                {tx("Upload an image or MP4/WEBM video, or paste a YouTube link below to preview this section.")}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Main Responsive 2-Card Form */}
      <form id={formId} onSubmit={onSubmit} className="min-w-0 space-y-4" aria-busy={busy}>
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Card 1: Visibility & Media Source */}
          <section className="space-y-4 rounded-2xl bg-white p-4 shadow-xs ring-1 ring-neutral-200/90 sm:p-5">
            <div>
              <h2 className="text-sm font-semibold text-neutral-950">{tx("Visibility &amp; Media source")}</h2>
              <p className="mt-0.5 text-xs text-neutral-500">
                {tx("Choose between a 16:9 image, uploaded video, or YouTube embed.")}
              </p>
            </div>

            <ActiveStatusField
              checked={draft.isActive}
              onChange={(isActive) => change({ isActive })}
            />

            <fieldset>
              <legend className="mb-1.5 text-xs font-semibold text-neutral-700 sm:text-sm sm:font-medium">
                {tx("Media type")}
              </legend>
              <div className="grid grid-cols-3 gap-2" role="radiogroup">
                {TYPES.map((type) => {
                  const active = draft.mediaType === type.id;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => change({ mediaType: type.id })}
                      className={cn(
                        "flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-semibold ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:min-h-11 sm:text-sm sm:font-medium",
                        active
                          ? "bg-neutral-950 text-white ring-neutral-950"
                          : "bg-white text-neutral-700 ring-neutral-200 hover:bg-neutral-50",
                      )}
                    >
                      <MaterialIcon name={type.icon} className="text-[18px]" />
                      <span className="truncate">{tx(type.label)}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {draft.mediaType === "image" ? (
              <div className="space-y-1.5">
                <ImageField
                  label={tx("Image")}
                  variant="thumb"
                  value={adminCoverSrc(draft.imageSrc)}
                  onChange={(imageSrc) => change({ imageSrc })}
                  onBusy={setPicking}
                />
                <p className="text-xs text-neutral-500">
                  {tx("Wide 16:9 image, about 1920 × 1080 px (JPG, PNG, WEBP or GIF, up to 5 MB).")}
                </p>
              </div>
            ) : null}

            {draft.mediaType === "video" ? (
              <div className="rounded-xl border border-neutral-200/80 bg-[#fafbfc] p-3.5">
                <FieldLabel htmlFor={`${id}-video`}>{tx("Video file (MP4 or WEBM, up to 50 MB)")}</FieldLabel>
                <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                  <label
                    htmlFor={`${id}-video`}
                    className={cn(
                      adminButtonClass.secondary,
                      "w-full cursor-pointer justify-center bg-white sm:w-auto",
                    )}
                  >
                    <MaterialIcon name="upload" className="text-[18px]" />
                    {draft.videoSrc ? tx("Replace video") : tx("Choose video")}
                  </label>
                  <input
                    id={`${id}-video`}
                    type="file"
                    accept={VIDEO_ACCEPT}
                    className="sr-only"
                    onChange={(e) => {
                      pickVideo(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  {draft.videoSrc ? (
                    <button
                      type="button"
                      className={cn(adminButtonClass.quiet, "w-full justify-center sm:w-auto")}
                      onClick={() => {
                        revokeBlobs(draft.videoSrc);
                        change({ videoSrc: "" });
                      }}
                    >
                      {tx("Remove video")}
                    </button>
                  ) : null}
                </div>
                <p className="mt-2 text-xs text-neutral-500">
                  {draft.videoSrc.startsWith("blob:")
                    ? tx("New video ready — uploads when you save.")
                    : draft.videoSrc
                      ? tx("Video saved.")
                      : tx("No video selected yet.")}
                </p>
              </div>
            ) : null}

            {draft.mediaType === "youtube" ? (
              <div>
                <FieldLabel htmlFor={`${id}-yt`}>{tx("YouTube link")}</FieldLabel>
                <input
                  id={`${id}-yt`}
                  className={cn(adminFieldClass, youtubeBad && "border-red-400")}
                  value={draft.youtubeUrl}
                  maxLength={HOME_MEDIA_LIMITS.youtubeUrl}
                  placeholder="https://www.youtube.com/watch?v=…"
                  aria-invalid={youtubeBad || undefined}
                  aria-describedby={`${id}-yt-hint`}
                  onChange={(e) => change({ youtubeUrl: e.target.value })}
                />
                <p
                  id={`${id}-yt-hint`}
                  className={cn("mt-1 text-xs", youtubeBad ? "text-red-700" : "text-neutral-500")}
                >
                  {youtubeBad
                    ? tx("This is not a valid YouTube link.")
                    : tx("Supports youtube.com/watch, youtu.be, or Shorts links. Plays without cookies until tapped.")}
                </p>
              </div>
            ) : null}

            {draft.mediaType !== "image" ? (
              <div className="space-y-1.5">
                <ImageField
                  label={tx("Custom thumbnail (optional)")}
                  variant="thumb"
                  value={adminCoverSrc(draft.thumbnailSrc)}
                  onChange={(thumbnailSrc) => change({ thumbnailSrc })}
                  onBusy={setPicking}
                />
                <p className="text-xs text-neutral-500">
                  {draft.mediaType === "video"
                    ? tx("Shown before the video plays (16:9, up to 5 MB).")
                    : tx("Shown with a play button before loading. Leave blank to use YouTube's thumbnail.")}
                </p>
              </div>
            ) : null}

            <div>
              <FieldLabel htmlFor={`${id}-alt`}>
                {draft.mediaType === "image"
                  ? tx("Image description (alt text)")
                  : tx("Video title for screen readers (optional)")}
              </FieldLabel>
              <input
                id={`${id}-alt`}
                className={adminFieldClass}
                value={draft.mediaAlt}
                maxLength={HOME_MEDIA_LIMITS.mediaAlt}
                placeholder={draft.mediaType === "image" ? "Describe the image" : "Describe the video"}
                onChange={(e) => change({ mediaAlt: e.target.value })}
              />
            </div>
          </section>

          {/* Card 2: Copy & Call-to-Action */}
          <section className="flex flex-col justify-between gap-4 rounded-2xl bg-white p-4 shadow-xs ring-1 ring-neutral-200/90 sm:p-5">
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-neutral-950">{tx("Section copy &amp; Button")}</h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {tx("Add a heading, short caption, and optional button to guide shoppers.")}
                </p>
              </div>

              <div>
                <FieldLabel htmlFor={`${id}-heading`}>{tx("Heading")}</FieldLabel>
                <input
                  id={`${id}-heading`}
                  className={adminFieldClass}
                  value={draft.heading}
                  maxLength={HOME_MEDIA_LIMITS.heading}
                  placeholder={tx("e.g. See how it works")}
                  onChange={(e) => change({ heading: e.target.value })}
                />
              </div>

              <div>
                <FieldLabel htmlFor={`${id}-sub`}>{tx("Subheading (optional)")}</FieldLabel>
                <input
                  id={`${id}-sub`}
                  className={adminFieldClass}
                  value={draft.subheading}
                  maxLength={HOME_MEDIA_LIMITS.subheading}
                  placeholder={tx("Short line under the heading")}
                  onChange={(e) => change({ subheading: e.target.value })}
                />
              </div>

              <div>
                <FieldLabel htmlFor={`${id}-desc`}>{tx("Short description under the media (optional)")}</FieldLabel>
                <textarea
                  id={`${id}-desc`}
                  rows={3}
                  className={cn(adminFieldClass, "h-auto py-2.5")}
                  value={draft.description}
                  maxLength={HOME_MEDIA_LIMITS.description}
                  placeholder={tx("Add extra context or highlights…")}
                  onChange={(e) => change({ description: e.target.value })}
                />
              </div>

              <div className="space-y-3 rounded-xl border border-neutral-200/90 bg-[#fafbfc] p-3.5 sm:p-4">
                <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-neutral-950">
                  <input
                    type="checkbox"
                    className="size-4 rounded accent-neutral-950"
                    checked={draft.ctaEnabled}
                    onChange={(e) => change({ ctaEnabled: e.target.checked })}
                  />
                  {tx("Show a call-to-action button")}
                </label>
                {draft.ctaEnabled ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <FieldLabel htmlFor={`${id}-cta`}>{tx("Button text")}</FieldLabel>
                      <input
                        id={`${id}-cta`}
                        className={cn(adminFieldClass, "bg-white")}
                        value={draft.ctaLabel}
                        maxLength={HOME_MEDIA_LIMITS.ctaLabel}
                        placeholder={tx("e.g. Explore collection")}
                        onChange={(e) => change({ ctaLabel: e.target.value })}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor={`${id}-href`}>{tx("Button link")}</FieldLabel>
                      <input
                        id={`${id}-href`}
                        className={cn(adminFieldClass, "bg-white")}
                        value={draft.ctaHref}
                        maxLength={HOME_MEDIA_LIMITS.ctaHref}
                        placeholder={tx("/products or https://…")}
                        onChange={(e) => change({ ctaHref: e.target.value })}
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Bottom Save / Discard Bar */}
            <div className="flex flex-col-reverse gap-2 border-t border-neutral-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-center text-xs text-neutral-500 sm:text-left">
                {dirty ? (
                  <span className="font-medium text-amber-700">{tx("You have unsaved changes")}</span>
                ) : (
                  tx("All changes saved")
                )}
              </span>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
                {dirty && !busy ? (
                  <button
                    type="button"
                    onClick={() => {
                      revokeBlobs(draft.imageSrc, draft.videoSrc, draft.thumbnailSrc);
                      setDraft(saved);
                    }}
                    className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
                  >
                    {tx("Discard")}
                  </button>
                ) : null}
                <button
                  type="submit"
                  className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
                  disabled={!dirty || busy || picking}
                >
                  {busy ? tx("Saving…") : tx("Save section")}
                </button>
              </div>
            </div>
          </section>
        </div>
      </form>

      <div
        className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex justify-center px-4"
        role="status"
        aria-live="polite"
      >
        {toast ? (
          <p
            key={toast.key}
            className={cn(
              "pointer-events-auto flex max-w-md items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white shadow-xl",
              toast.tone === "success" ? "bg-emerald-700" : "bg-red-700",
            )}
          >
            <MaterialIcon
              name={toast.tone === "success" ? "check_circle" : "error"}
              className="text-[18px]"
            />
            {toast.message}
          </p>
        ) : null}
      </div>
    </div>
  );
}
