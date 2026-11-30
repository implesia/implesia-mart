"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  AdminEmpty,
  AdminLoading,
  AdminNotice,
  AdminPageHeader,
  adminButtonClass,
} from "@/app/admin/_components/admin-ui";
import { useAdminNotify } from "@/app/admin/_components/confirm-delete";
import {
  BulkSelectionBar,
  RowNumberCell,
  RowSelectCheckbox,
  SelectAllCheckbox,
  useTableSelection,
} from "@/app/admin/_components/table-selection";
import { useInventoryWriter } from "@/app/admin/inventory/_components/use-inventory-role";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  fetchAdminReviewsOverview,
  updateAdminReview,
  type AdminReview,
  type AdminReviewOverview,
} from "@/lib/mart-api/admin-reviews";
import { MartApiError } from "@/lib/mart-api/products";
import { cn } from "@/lib/utils";

import {
  ReviewDeleteModal,
  ReviewEditModal,
  ReviewProductThumb,
  ReviewSubNav,
  StarRating,
} from "./_components/review-moderation";
import { useI18n } from "@/lib/i18n/provider";

export default function AdminReviewsOverviewPage() {
  const { tx } = useI18n();
  const canWrite = useInventoryWriter();
  const notify = useAdminNotify();

  const [overview, setOverview] = useState<AdminReviewOverview | null>(null);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminReview | null>(null);
  const [deleting, setDeleting] = useState<AdminReview | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchAdminReviewsOverview()
      .then((data) => {
        if (cancelled) return;
        setOverview(data);
        setError("");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof MartApiError
            ? err.message
            : "Could not load reviews overview.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  const recentIds = useMemo(
    () => (overview?.recentReviews ?? []).map((r) => r.id),
    [overview],
  );
  const selection = useTableSelection(recentIds);

  async function togglePublished(review: AdminReview) {
    if (!canWrite || busyId) return;
    setBusyId(review.id);
    try {
      const updated = await updateAdminReview(review.id, {
        isPublished: !review.isPublished,
      });
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              publishedCount: prev.publishedCount + (updated.isPublished ? 1 : -1),
              hiddenCount: prev.hiddenCount + (updated.isPublished ? -1 : 1),
              recentReviews: prev.recentReviews.map((r) =>
                r.id === updated.id ? updated : r,
              ),
            }
          : prev,
      );
      notify(
        updated.isPublished
          ? "Review published to storefront."
          : "Review hidden from storefront.",
        "ok",
      );
    } catch (err) {
      notify(
        err instanceof MartApiError ? err.message : "Could not update status.",
        "error",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-w-0 space-y-4">
      <AdminPageHeader
        title={tx("Review Management")}
        description={tx("Monitor customer ratings, moderate product reviews, and keep storefront feedback trustworthy.")}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/reviews/products" className={adminButtonClass.secondary}>
              {tx("By Product")}
            </Link>
            <Link href="/admin/reviews/list" className={adminButtonClass.primary}>
              {tx("All Reviews")}
            </Link>
          </div>
        }
      />

      <ReviewSubNav />

      {error ? <AdminNotice tone="warning">{error}</AdminNotice> : null}

      {overview === null && !error ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <AdminLoading />
        </div>
      ) : overview ? (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              {
                label: "Total Reviews",
                value: overview.totalReviews.toLocaleString("en-US"),
                hint: `${overview.productsWithReviewsCount} products reviewed`,
                icon: "reviews",
                accent: "bg-slate-100 text-slate-700",
              },
              {
                label: "Average Rating",
                value: `${overview.averageRating.toFixed(1)} ★`,
                hint: "Across all reviews",
                icon: "star",
                accent: "bg-amber-50 text-amber-600",
              },
              {
                label: "Published",
                value: overview.publishedCount.toLocaleString("en-US"),
                hint: "Visible on storefront",
                icon: "check_circle",
                accent: "bg-emerald-50 text-emerald-700",
              },
              {
                label: "Hidden",
                value: overview.hiddenCount.toLocaleString("en-US"),
                hint: "Moderated / concealed",
                icon: "visibility_off",
                accent: "bg-rose-50 text-rose-700",
              },
              {
                label: "5-Star Share",
                value: `${overview.fiveStarPercent.toFixed(1)}%`,
                hint: `${overview.ratingDistribution["5"] ?? 0} five-star reviews`,
                icon: "workspace_premium",
                accent: "bg-indigo-50 text-indigo-700",
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="flex items-start justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {kpi.label}
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-950">
                    {kpi.value}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">{kpi.hint}</p>
                </div>
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                    kpi.accent,
                  )}
                >
                  <MaterialIcon name={kpi.icon} className="text-[19px]" />
                </span>
              </div>
            ))}
          </div>

          {/* 1-5 Star Distribution */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="mb-3.5 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {tx("Rating Distribution (1–5 Stars)")}
                </h2>
                <p className="text-xs text-slate-500">
                  {tx("Share of customer ratings across all submitted reviews.")}
                </p>
              </div>
              <StarRating rating={overview.averageRating} size="md" />
            </div>
            <div className="space-y-2.5">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = overview.ratingDistribution[String(star)] ?? 0;
                const pct =
                  overview.totalReviews > 0
                    ? Math.round((count / overview.totalReviews) * 100)
                    : 0;
                return (
                  <div key={star} className="flex items-center gap-3 text-xs">
                    <span className="flex w-12 shrink-0 items-center gap-1 font-semibold text-slate-700">
                      {star}
                      <MaterialIcon name="star" className="text-[14px] text-amber-500" />
                    </span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          star >= 4
                            ? "bg-emerald-500"
                            : star === 3
                              ? "bg-amber-400"
                              : "bg-rose-500",
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-20 shrink-0 text-right font-medium tabular-nums text-slate-600">
                      {count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Recent Reviews Table */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">{tx("Recent Reviews")}</h2>
                <p className="text-xs text-slate-500">
                  {tx("Latest 10 customer reviews with quick moderation controls.")}
                </p>
              </div>
              <Link
                href="/admin/reviews/list"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
              >
                {tx("View all →")}
              </Link>
            </div>

            <BulkSelectionBar count={selection.selectedCount} onClear={selection.clear} />

            {overview.recentReviews.length === 0 ? (
              <div className="p-8">
                <AdminEmpty
                  title={tx("No reviews yet")}
                  detail="Verified customer reviews will appear here as shoppers rate products."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="w-10 px-3 py-3 text-center">
                        <SelectAllCheckbox
                          checked={selection.allSelected}
                          indeterminate={selection.someSelected}
                          onChange={selection.toggleAll}
                          label={tx("Select all recent reviews")}
                        />
                      </th>
                      <th className="w-11 px-2 py-3 text-center">#</th>
                      <th className="px-4 py-3">{tx("Product")}</th>
                      <th className="px-4 py-3">{tx("Customer")}</th>
                      <th className="px-4 py-3">{tx("Rating &amp; Review")}</th>
                      <th className="px-4 py-3">{tx("Status")}</th>
                      <th className="px-4 py-3">{tx("Date")}</th>
                      {canWrite ? <th className="px-4 py-3 text-right">{tx("Actions")}</th> : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.recentReviews.map((rev, index) => (
                      <tr
                        key={rev.id}
                        className={cn(
                          "transition-colors hover:bg-slate-50/70",
                          selection.isSelected(rev.id) && "bg-indigo-50/30",
                        )}
                      >
                        <td className="px-3 py-3 text-center">
                          <RowSelectCheckbox
                            checked={selection.isSelected(rev.id)}
                            onChange={() => selection.toggleOne(rev.id)}
                            label={`Select review by ${rev.customer.fullName}`}
                          />
                        </td>
                        <RowNumberCell index={index} />
                        <td className="px-4 py-3">
                          <Link
                            href={`/admin/reviews/products/${rev.product.id}`}
                            className="flex items-center gap-2.5 group"
                          >
                            <ReviewProductThumb
                              src={rev.product.thumbnail}
                              alt={rev.product.name}
                            />
                            <span className="max-w-[12rem] truncate font-semibold text-slate-900 group-hover:text-indigo-700">
                              {rev.product.name}
                            </span>
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">
                            {rev.customer.fullName}
                          </p>
                          {rev.customer.phone ? (
                            <p className="text-xs text-slate-500">{rev.customer.phone}</p>
                          ) : null}
                        </td>
                        <td className="max-w-xs px-4 py-3">
                          <StarRating rating={rev.rating} />
                          {rev.headline ? (
                            <p className="mt-0.5 truncate text-xs font-semibold text-slate-900">
                              {rev.headline}
                            </p>
                          ) : null}
                          <p className="line-clamp-2 text-xs text-slate-600">
                            {rev.comment || "—"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={!canWrite || busyId === rev.id}
                            onClick={() => void togglePublished(rev)}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
                              rev.isPublished
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                : "border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200",
                            )}
                          >
                            <span
                              className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                rev.isPublished ? "bg-emerald-500" : "bg-slate-400",
                              )}
                            />
                            {rev.isPublished ? tx("Published") : tx("Hidden")}
                          </button>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs tabular-nums text-slate-500">
                          {formatDhakaDateTime(rev.createdAt)}
                        </td>
                        {canWrite ? (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setEditing(rev)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                              >
                                <MaterialIcon name="edit" className="text-[15px]" />
                                {tx("Edit")}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleting(rev)}
                                aria-label={tx("Delete review")}
                                className="inline-flex h-8 items-center rounded-lg border border-rose-200 bg-rose-50 px-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
                              >
                                <MaterialIcon name="delete" className="text-[15px]" />
                              </button>
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}

      {editing ? (
        <ReviewEditModal
          review={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setReloadTick((t) => t + 1);
            notify("Review updated.", "ok");
          }}
        />
      ) : null}

      {deleting ? (
        <ReviewDeleteModal
          review={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            setReloadTick((t) => t + 1);
            notify("Review deleted.", "ok");
          }}
        />
      ) : null}
    </div>
  );
}
