"use client";

import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  blankAboutDress,
  createAboutDress,
  deleteAboutDress,
  listAboutDresses,
  reorderAboutDresses,
  updateAboutDress,
  type AboutDress,
} from "@/lib/mart-api/about-dresses";
import { singleImageErrors } from "@/lib/mart-api/about-single-image";
import { MartApiError } from "@/lib/mart-api/products";
import { isContentActive } from "@/lib/mart-mock/visibility";
import { cn } from "@/lib/utils";

import { AdminFormModal } from "../../../_components/admin-form-modal";
import {
  ActiveStatusField,
  adminButtonClass,
  adminFieldClass,
  FieldError,
  FieldLabel,
  VisibilityBadge,
} from "../../../_components/admin-ui";
import { FormCloseGuard } from "../../../_components/form-close-guard";
import { AboutCmsHeader } from "./about-cms-header";
import { SingleImageField } from "./single-image-field";
import { useConfirmDelete } from "../../../_components/confirm-delete";
import { useI18n } from "@/lib/i18n/provider";

const ICONS: { name: string; label: string }[] = [
  { name: "design_services", label: "Design" },
  { name: "back_hand", label: "Handmade" },
  { name: "checkroom", label: "Dresses" },
  { name: "verified", label: "Verified" },
  { name: "payments", label: "Payments" },
  { name: "local_shipping", label: "Delivery" },
  { name: "assignment_return", label: "Returns" },
  { name: "favorite", label: "Favorite" },
  { name: "storefront", label: "Store" },
];

export function AboutDressesEditor() {
  const { tx } = useI18n();
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const dressId = params.get("dress");
  const creating = dressId === "new";
  const [dresses, setDresses] = useState<AboutDress[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const items = dresses ?? [];
  const editing = creating
    ? null
    : (items.find((item) => item.id === dressId) ?? null);
  const drawerOpen = creating || Boolean(editing);
  const missing = dresses !== null && Boolean(dressId && !creating && !editing);
  const [notice, setNotice] = useState("");
  const confirmDelete = useConfirmDelete();

  useEffect(() => {
    let cancelled = false;
    listAboutDresses()
      .then((next) => {
        if (!cancelled) setDresses(next);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          error instanceof MartApiError ? error.message : "Could not load the custom dresses.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function openDress(id: string | null) {
    const next = new URLSearchParams(window.location.search);
    next.delete("feature");
    next.delete("gallery");
    if (id) next.set("dress", id);
    else next.delete("dress");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }

  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 1600);
  }

  async function saveDress(draft: AboutDress) {
    if (!dresses) return;
    const next = cleanDress(draft);
    if (creating) {
      const saved = await createAboutDress(next);
      setDresses([...dresses, saved]);
    } else if (dressId) {
      const saved = await updateAboutDress(dressId, next);
      setDresses(dresses.map((item) => (item.id === dressId ? saved : item)));
    }
    flash("Saved");
    openDress(null);
  }

  function removeDress(id: string) {
    if (!dresses) return;
    setLoadError("");
    void confirmDelete({
      title: "Delete this custom dress?",
      description: "It will be removed from the About page. This cannot be undone.",
      successMessage: "Removed",
      errorMessage: "Could not remove the custom dress.",
      onConfirm: async () => {
        await deleteAboutDress(id);
        setDresses(dresses.filter((item) => item.id !== id));
        if (dressId === id) openDress(null);
      },
    });
  }

  async function applyOrder(ids: string[]) {
    setLoadError("");
    try {
      setDresses(await reorderAboutDresses(ids));
    } catch (error) {
      setLoadError(
        error instanceof MartApiError ? error.message : "Could not reorder the custom dresses.",
      );
    }
  }

  function moveDress(id: string, direction: -1 | 1) {
    const index = items.findIndex((item) => item.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= items.length) return;
    const next = [...items];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(target, 0, item);
    void applyOrder(next.map((entry) => entry.id));
  }

  return (
    <div className="min-w-0 space-y-4">
      <AboutCmsHeader
        title={tx("Custom dresses")}
        description={tx("Each block is one section on the about page. Hidden blocks stay off the about page.")}
        sectionId="custom-dresses"
        extra={
          <button
            type="button"
            onClick={() => openDress("new")}
            className={cn(adminButtonClass.primary, "flex-1 justify-center sm:flex-none")}
          >
            <MaterialIcon name="add" className="text-[18px]" />
            {tx("Add custom dress")}
          </button>
        }
      />

      {loadError ? (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">
          {loadError}
        </p>
      ) : null}
      {notice && !drawerOpen ? (
        <p role="status" className="text-sm font-medium text-emerald-800">
          {notice}{tx(". The about page is up to date.")}
        </p>
      ) : null}
      {missing ? (
        <p className="rounded-2xl bg-white px-4 py-3 text-sm text-neutral-600 ring-1 ring-neutral-200/90">
          {tx("This block is no longer here.")}{" "}
          <button
            type="button"
            onClick={() => openDress(null)}
            className="font-medium text-primary"
          >
            {tx("Close")}
          </button>
        </p>
      ) : null}

      <section
        className="overflow-hidden rounded-2xl bg-white ring-1 ring-neutral-200/90"
        aria-labelledby="about-dresses-heading"
      >
        <div className="border-b border-neutral-100 px-4 py-3 sm:px-5">
          <h2
            id="about-dresses-heading"
            className="text-sm font-semibold text-neutral-950"
          >
            {dresses === null
              ? tx("Custom dresses")
              : dresses.length === 1
                ? tx("1 custom dress")
                : `${dresses.length} custom dresses`}
          </h2>
        </div>
        {dresses === null ? (
          <p className="px-4 py-12 text-center text-sm text-neutral-500">
            {tx("Loading custom dresses…")}
          </p>
        ) : dresses.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <p className="text-sm font-semibold text-neutral-950">
              {tx("No custom dresses yet")}
            </p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-neutral-500">
              {tx("Add a block with its writing, buttons, and photos.")}
            </p>
            <button
              type="button"
              onClick={() => openDress("new")}
              className={cn(adminButtonClass.primary, "mt-4")}
            >
              <MaterialIcon name="add" className="text-[18px]" />
              {tx("Add custom dress")}
            </button>
          </div>
        ) : (
          <ol>
            {items.map((dress, index) => {
              const photos = dress.image?.src ? [dress.image] : [];
              return (
                <li
                  key={dress.id}
                  className="border-t border-neutral-100 first:border-t-0"
                >
                  <div className="flex flex-col gap-3 px-3 py-3 sm:px-4 lg:flex-row lg:items-center">
                    <button
                      type="button"
                      onClick={() => openDress(dress.id)}
                      className="flex min-w-0 flex-1 items-start gap-3 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      <span className="mt-0.5 w-5 shrink-0 text-right text-xs text-neutral-500 tabular-nums">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-sm font-semibold text-neutral-950">
                            {dress.title.trim() || tx("Untitled custom dress")}
                          </span>
                          <VisibilityBadge active={isContentActive(dress)} />
                        </span>
                        {dress.kicker ? (
                          <span className="mt-0.5 block truncate text-xs text-primary">
                            {dress.kicker}
                          </span>
                        ) : null}
                        {dress.subtitle ? (
                          <span className="mt-1 line-clamp-2 block text-sm text-neutral-500">
                            {dress.subtitle}
                          </span>
                        ) : null}
                        <span className="mt-2 flex flex-wrap items-center gap-2">
                          {dress.primaryCta.label.trim() ? (
                            <span className="inline-flex h-7 items-center rounded-full bg-neutral-950 px-2.5 text-xs font-semibold text-white">
                              {dress.primaryCta.label}
                            </span>
                          ) : (
                            <span className="text-xs text-neutral-500">
                              {tx("No button")}
                            </span>
                          )}
                          {dress.secondaryCta.label.trim() ? (
                            <span className="inline-flex h-7 items-center rounded-full bg-white px-2.5 text-xs font-semibold text-neutral-700 ring-1 ring-neutral-200">
                              {dress.secondaryCta.label}
                            </span>
                          ) : null}
                          {photos.map((image) => (
                            <span
                              key={image.id}
                              className="relative size-8 overflow-hidden rounded-lg bg-neutral-100"
                            >
                              <Image
                                src={image.src}
                                alt=""
                                fill
                                sizes="32px"
                                className="object-cover"
                              />
                            </span>
                          ))}
                          {photos.length === 0 ? (
                            <span className="text-xs text-neutral-500">
                              {tx("No photo")}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </button>
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-1 border-t border-neutral-100/80 pt-2 lg:border-t-0 lg:pt-0">
                      <IconButton
                        label={tx("Move earlier")}
                        icon="arrow_upward"
                        disabled={index === 0}
                        onClick={() => moveDress(dress.id, -1)}
                      />
                      <IconButton
                        label={tx("Move later")}
                        icon="arrow_downward"
                        disabled={index === items.length - 1}
                        onClick={() => moveDress(dress.id, 1)}
                      />
                      <button
                        type="button"
                        onClick={() => openDress(dress.id)}
                        className={adminButtonClass.quiet}
                      >
                        {tx("Edit")}
                      </button>
                      <IconButton
                        label={`Remove ${dress.title.trim() || "custom dress"}`}
                        icon="delete"
                        danger
                        onClick={() => removeDress(dress.id)}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {drawerOpen ? (
        <AdminFormModal titleId="about-dress-drawer-title" size="lg">
          <DressForm
            key={dressId}
            creating={creating}
            initial={editing ?? blankAboutDress()}
            notice={notice}
            onClose={() => openDress(null)}
            onSave={saveDress}
          />
        </AdminFormModal>
      ) : null}
    </div>
  );
}

function DressForm({
  creating,
  initial,
  notice,
  onClose,
  onSave,
}: {
  creating: boolean;
  initial: AboutDress;
  notice: string;
  onClose: () => void;
  onSave: (dress: AboutDress) => Promise<void>;
}) {
  const { tx } = useI18n();
  const [dress, setDress] = useState(() => ({ ...initial, isActive: initial.isActive !== false }));
  const [baseline] = useState(dress);
  const [error, setError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [altError, setAltError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(0);
  const formId = useId();

  async function save() {
    if (saving || uploading > 0) return;
    const imageErrors = singleImageErrors(dress.image);
    setPhotoError(imageErrors.photo);
    setAltError(imageErrors.alt);
    if (imageErrors.photo || imageErrors.alt) {
      setError("");
      return;
    }
    const hasText = Boolean(
      dress.title.trim() ||
      dress.subtitle.trim() ||
      dress.features.some(
        (item) => item.title.trim() || item.description.trim(),
      ),
    );
    if (!hasText) {
      setError("Add a title or some text.");
      return;
    }
    if (
      (dress.primaryCta.label.trim() && !dress.primaryCta.href.trim()) ||
      (dress.secondaryCta.label.trim() && !dress.secondaryCta.href.trim())
    ) {
      setError(
        "Add a link for each button that has a label, or clear the label.",
      );
      return;
    }
    setSaving(true);
    try {
      await onSave(dress);
    } catch (error) {
      setError(error instanceof MartApiError ? error.message : "Could not save the custom dress.");
      setSaving(false);
    }
  }

  return (
    <FormCloseGuard baseline={baseline} value={dress} onClose={onClose}>
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-100 px-5 py-4">
        <div className="min-w-0">
          <h2
            id="about-dress-drawer-title"
            className="text-lg font-semibold text-neutral-950"
          >
            {creating ? tx("Add custom dress") : tx("Edit custom dress")}
          </h2>
          <p className="mt-1 text-sm text-neutral-500">
            {creating
              ? tx("Add the writing, buttons, and photos for this block.")
              : tx("Update this custom dress block.")}
          </p>
        </div>
        <button
          type="button"
          data-form-dismiss=""
          aria-label={tx("Close")}
          title={tx("Close")}
          onClick={onClose}
          className="grid size-9 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <MaterialIcon name="close" className="text-[20px]" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-4">
        <ActiveStatusField
          checked={dress.isActive !== false}
          onChange={(isActive) => setDress({ ...dress, isActive })}
        />
        <section aria-labelledby={`${formId}-content`}>
          <h3
            id={`${formId}-content`}
            className="text-sm font-semibold text-neutral-950"
          >
            {tx("Content")}
          </h3>
          <p className="mt-1 text-sm text-neutral-500">
            {tx("The words beside the photos.")}
          </p>
          <div className="mt-3 grid gap-3">
            <div>
              <FieldLabel htmlFor={`${formId}-kicker`}>{tx("Eyebrow")}</FieldLabel>
              <input
                id={`${formId}-kicker`}
                value={dress.kicker}
                placeholder={tx("Short line above the title")}
                onChange={(event) =>
                  setDress({ ...dress, kicker: event.target.value })
                }
                className={adminFieldClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor={`${formId}-title`}>{tx("Title")}</FieldLabel>
              <input
                id={`${formId}-title`}
                autoFocus
                value={dress.title}
                placeholder={tx("What this block is about")}
                onChange={(event) => {
                  setDress({ ...dress, title: event.target.value });
                  setError("");
                }}
                className={adminFieldClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor={`${formId}-text`}>{tx("Text")}</FieldLabel>
              <textarea
                id={`${formId}-text`}
                value={dress.subtitle}
                placeholder={tx("A few lines about your custom dresses")}
                rows={4}
                onChange={(event) => {
                  setDress({ ...dress, subtitle: event.target.value });
                  setError("");
                }}
                className={cn(adminFieldClass, "h-auto py-3")}
              />
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-neutral-700">{tx("Highlights")}</p>
              {dress.features.map((feature, index) => (
                <div key={feature.id} className="rounded-xl bg-[#f5f6f8] p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-neutral-500">
                      {tx("Highlight")} {index + 1}
                    </span>
                    <IconButton
                      label={`Remove highlight ${index + 1}`}
                      icon="close"
                      disabled={dress.features.length === 1}
                      onClick={() =>
                        setDress({
                          ...dress,
                          features: dress.features.filter(
                            (item) => item.id !== feature.id,
                          ),
                        })
                      }
                    />
                  </div>
                  <div className="grid gap-2">
                    <label>
                      <span className="mb-1 block text-xs font-medium text-neutral-600">
                        {tx("Icon")}
                      </span>
                      <select
                        aria-label={`Icon for highlight ${index + 1}`}
                        value={feature.icon}
                        onChange={(event) =>
                          setDress({
                            ...dress,
                            features: replace(dress.features, feature.id, {
                              icon: event.target.value,
                            }),
                          })
                        }
                        className={adminFieldClass}
                      >
                        {iconChoices(feature.icon).map((icon) => (
                          <option key={icon.name} value={icon.name}>
                            {icon.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span className="mb-1 block text-xs font-medium text-neutral-600">
                        {tx("Title")}
                      </span>
                      <input
                        value={feature.title}
                        placeholder={tx("Your own design")}
                        aria-label={`Title for highlight ${index + 1}`}
                        onChange={(event) =>
                          setDress({
                            ...dress,
                            features: replace(dress.features, feature.id, {
                              title: event.target.value,
                            }),
                          })
                        }
                        className={adminFieldClass}
                      />
                    </label>
                    <label>
                      <span className="mb-1 block text-xs font-medium text-neutral-600">
                        {tx("Text")}
                      </span>
                      <textarea
                        value={feature.description}
                        placeholder={tx("One line that explains it")}
                        rows={2}
                        aria-label={`Text for highlight ${index + 1}`}
                        onChange={(event) =>
                          setDress({
                            ...dress,
                            features: replace(dress.features, feature.id, {
                              description: event.target.value,
                            }),
                          })
                        }
                        className={cn(adminFieldClass, "h-auto py-3")}
                      />
                    </label>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setDress({
                    ...dress,
                    features: [
                      ...dress.features,
                      {
                        id: `feature-${Date.now().toString(36)}`,
                        icon: "design_services",
                        title: "",
                        description: "",
                      },
                    ],
                  })
                }
                className={adminButtonClass.secondary}
              >
                <MaterialIcon name="add" className="text-[18px]" />
                {tx("Add highlight")}
              </button>
            </div>
          </div>
        </section>

        <section
          className="border-t border-neutral-100 pt-5"
          aria-labelledby={`${formId}-buttons`}
        >
          <h3
            id={`${formId}-buttons`}
            className="text-sm font-semibold text-neutral-950"
          >
            {tx("Buttons")}
          </h3>
          <p className="mt-1 text-sm text-neutral-500">
            {tx("Optional. The first button is filled. The second is an outline.")}
          </p>
          <div className="mt-3 grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor={`${formId}-primary-label`}>
                  {tx("First button")}
                </FieldLabel>
                <input
                  id={`${formId}-primary-label`}
                  value={dress.primaryCta.label}
                  placeholder={tx("Order now")}
                  onChange={(event) => {
                    setDress({
                      ...dress,
                      primaryCta: {
                        ...dress.primaryCta,
                        label: event.target.value,
                      },
                    });
                    setError("");
                  }}
                  className={adminFieldClass}
                />
              </div>
              <div>
                <FieldLabel htmlFor={`${formId}-primary-link`}>
                  {tx("First button link")}
                </FieldLabel>
                <input
                  id={`${formId}-primary-link`}
                  value={dress.primaryCta.href}
                  placeholder="/products"
                  onChange={(event) => {
                    setDress({
                      ...dress,
                      primaryCta: {
                        ...dress.primaryCta,
                        href: event.target.value,
                      },
                    });
                    setError("");
                  }}
                  className={adminFieldClass}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor={`${formId}-secondary-label`}>
                  {tx("Second button")}
                </FieldLabel>
                <input
                  id={`${formId}-secondary-label`}
                  value={dress.secondaryCta.label}
                  placeholder={tx("See all dresses")}
                  onChange={(event) => {
                    setDress({
                      ...dress,
                      secondaryCta: {
                        ...dress.secondaryCta,
                        label: event.target.value,
                      },
                    });
                    setError("");
                  }}
                  className={adminFieldClass}
                />
              </div>
              <div>
                <FieldLabel htmlFor={`${formId}-secondary-link`}>
                  {tx("Second button link")}
                </FieldLabel>
                <input
                  id={`${formId}-secondary-link`}
                  value={dress.secondaryCta.href}
                  placeholder="/products?category=dresses"
                  onChange={(event) => {
                    setDress({
                      ...dress,
                      secondaryCta: {
                        ...dress.secondaryCta,
                        href: event.target.value,
                      },
                    });
                    setError("");
                  }}
                  className={adminFieldClass}
                />
              </div>
            </div>
          </div>
        </section>

        <section
          className="border-t border-neutral-100 pt-5"
          aria-labelledby={`${formId}-images`}
        >
          <h3
            id={`${formId}-images`}
            className="text-sm font-semibold text-neutral-950"
          >
            {tx("Photo")}
          </h3>
          <p className="mt-1 text-sm text-neutral-500">
            {tx("One photo sits on the left of this block. Use Replace to change it.")}
          </p>
          <div className="mt-3">
            <SingleImageField
              id={`${formId}-photo`}
              value={dress.image}
              photoError={photoError}
              altError={altError}
              onBusy={(busy) =>
                setUploading((count) => Math.max(0, count + (busy ? 1 : -1)))
              }
              onChange={(image) => {
                setDress((current) => ({ ...current, image }));
                setPhotoError("");
                setAltError("");
              }}
            />
          </div>
        </section>

        {error ? <FieldError message={error} /> : null}
      </div>

      <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-neutral-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-5">
        {notice ? (
          <p
            role="status"
            className="text-sm font-medium text-emerald-800 sm:mr-auto"
          >
            {notice}
          </p>
        ) : null}
        <button
          type="button"
          data-form-dismiss=""
          onClick={onClose}
          className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
        >
          {tx("Cancel")}
        </button>
        <button
          type="button"
          onClick={save}
          disabled={saving || uploading > 0}
          className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
        >
          {saving
            ? tx("Saving…")
            : uploading > 0
              ? tx("Uploading…")
              : creating
                ? tx("Add custom dress")
                : tx("Save changes")}
        </button>
      </div>
    </div>
    </FormCloseGuard>
  );
}

function cleanDress(dress: AboutDress): AboutDress {
  return {
    ...dress,
    kicker: dress.kicker.trim(),
    title: dress.title.trim(),
    subtitle: dress.subtitle.trim(),
    features: dress.features
      .map((item) => ({
        ...item,
        title: item.title.trim(),
        description: item.description.trim(),
      }))
      .filter((item) => item.title || item.description),
    primaryCta: {
      label: dress.primaryCta.label.trim(),
      href: dress.primaryCta.href.trim(),
    },
    secondaryCta: {
      label: dress.secondaryCta.label.trim(),
      href: dress.secondaryCta.href.trim(),
    },
    image: dress.image?.src.trim()
      ? { ...dress.image, src: dress.image.src.trim(), alt: dress.image.alt.trim() }
      : null,
  };
}

function iconChoices(current: string) {
  if (ICONS.some((icon) => icon.name === current)) return ICONS;
  return [{ name: current, label: current }, ...ICONS];
}

function replace<T extends { id: string }>(
  items: T[],
  id: string,
  patch: Partial<T>,
) {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

function IconButton({
  label,
  icon,
  onClick,
  danger,
  disabled,
}: {
  label: string;
  icon: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-30",
        danger && "hover:bg-red-50 hover:text-red-600",
      )}
    >
      <MaterialIcon name={icon} className="text-[18px]" />
    </button>
  );
}
