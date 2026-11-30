"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type FormEvent } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { InventoryDialog } from "@/app/admin/inventory/_components/inventory-dialog";
import {
  AdminNotice,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import {
  deleteAdminReview,
  updateAdminReview,
  type AdminReview,
} from "@/lib/mart-api/admin-reviews";
import { MartApiError } from "@/lib/mart-api/products";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

const REVIEW_TABS = [
  { href: "/admin/reviews", label: "Overview", icon: "monitoring" },
  { href: "/admin/reviews/list", label: "All Reviews", icon: "rate_review" },
  { href: "/admin/reviews/products", label: "By Product", icon: "inventory_2" },
] as const;

export function ReviewSubNav() {
  const { tx } = useI18n();
  const pathname = usePathname();
  return (
    <nav
      aria-label={tx("Review sections")}
      className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xs"
    >
      {REVIEW_TABS.map((tab) => {
        const active =
          tab.href === "/admin/reviews"
            ? pathname === "/admin/reviews"
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
              active
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            <MaterialIcon name={tab.icon} className="text-[16px]" />
            {tx(tab.label)}
          </Link>
        );
      })}
    </nav>
  );
}

export function StarRating({
  rating,
  size = "sm",
}: {
  rating: number;
  size?: "sm" | "md";
}) {
  const cls = size === "md" ? "text-[18px]" : "text-[15px]";
  return (
    <span
      className="inline-flex items-center gap-0.5 text-amber-500"
      aria-label={`${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <MaterialIcon
          key={star}
          name={star <= Math.round(rating) ? "star" : "star_outline"}
          className={cn(cls, star <= Math.round(rating) ? "text-amber-500" : "text-slate-300")}
        />
      ))}
    </span>
  );
}

export function ReviewProductThumb({
  src,
  alt,
}: {
  src?: string | null;
  alt: string;
}) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-cover"
      />
    );
  }
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-400">
      <MaterialIcon name="inventory_2" className="text-[18px]" />
    </span>
  );
}

export function ReviewEditModal({
  review,
  onClose,
  onSaved,
}: {
  review: AdminReview;
  onClose: () => void;
  onSaved: (updated: AdminReview) => void;
}) {
  const { tx } = useI18n();
  const [rating, setRating] = useState(review.rating);
  const [headline, setHeadline] = useState(review.headline);
  const [comment, setComment] = useState(review.comment);
  const [isPublished, setIsPublished] = useState(review.isPublished);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const updated = await updateAdminReview(review.id, {
        rating,
        headline,
        comment,
        isPublished,
      });
      onSaved(updated);
    } catch (err) {
      setError(
        err instanceof MartApiError ? err.message : "Could not update review.",
      );
      setSaving(false);
    }
  }

  return (
    <InventoryDialog
      titleId="admin-edit-review-title"
      onClose={onClose}
      title={tx("Edit Customer Review")}
      description={`${review.product.name} · by ${review.customer.fullName}`}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error ? <AdminNotice tone="warning">{error}</AdminNotice> : null}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            {tx("Rating (1–5 stars)")}
          </label>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-lg border transition",
                  star <= rating
                    ? "border-amber-300 bg-amber-50 text-amber-500"
                    : "border-slate-200 bg-white text-slate-300 hover:border-slate-300",
                )}
                aria-label={`Set rating to ${star}`}
              >
                <MaterialIcon name="star" className="text-[20px]" />
              </button>
            ))}
            <span className="ml-2 text-xs font-semibold text-slate-600">
              {rating} / 5
            </span>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            {tx("Headline")}
          </label>
          <input
            type="text"
            maxLength={160}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder={tx("Review headline")}
            className={adminFieldClass}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            {tx("Review Comment")}
          </label>
          <textarea
            rows={4}
            maxLength={2000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={tx("Customer review content")}
            className={`${adminFieldClass} h-auto py-2.5`}
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm font-medium text-slate-800">
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>{tx("Published on storefront")}</span>
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className={adminButtonClass.secondary}
          >
            {tx("Cancel")}
          </button>
          <button
            type="submit"
            disabled={saving}
            className={adminButtonClass.primary}
          >
            {saving ? tx("Saving…") : tx("Save Review")}
          </button>
        </div>
      </form>
    </InventoryDialog>
  );
}

export function ReviewDeleteModal({
  review,
  onClose,
  onDeleted,
}: {
  review: AdminReview;
  onClose: () => void;
  onDeleted: (reviewId: string) => void;
}) {
  const { tx } = useI18n();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function confirmDelete() {
    if (deleting) return;
    setDeleting(true);
    setError("");
    try {
      await deleteAdminReview(review.id);
      onDeleted(review.id);
    } catch (err) {
      setError(
        err instanceof MartApiError ? err.message : "Could not delete review.",
      );
      setDeleting(false);
    }
  }

  return (
    <InventoryDialog
      titleId="admin-delete-review-title"
      onClose={onClose}
      title={tx("Delete Review")}
      description={tx("This permanently removes the review from the storefront and records an audit event.")}
    >
      <div className="space-y-4">
        {error ? <AdminNotice tone="warning">{error}</AdminNotice> : null}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
          <p className="font-semibold text-slate-900">
            {review.product.name} · {review.customer.fullName}
          </p>
          <div className="mt-1">
            <StarRating rating={review.rating} />
          </div>
          {review.headline ? (
            <p className="mt-1.5 font-medium text-slate-800">{review.headline}</p>
          ) : null}
          {review.comment ? (
            <p className="mt-1 line-clamp-3 text-slate-600">{review.comment}</p>
          ) : null}
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className={adminButtonClass.secondary}
          >
            {tx("Cancel")}
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void confirmDelete()}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-rose-600 px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50"
          >
            {deleting ? tx("Deleting…") : tx("Delete Permanently")}
          </button>
        </div>
      </div>
    </InventoryDialog>
  );
}
