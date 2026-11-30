"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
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
import { InventoryPager } from "@/app/admin/inventory/_components/pager";
import { useInventoryWriter } from "@/app/admin/inventory/_components/use-inventory-role";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  fetchAdminReviews,
  updateAdminReview,
  type AdminReview,
} from "@/lib/mart-api/admin-reviews";
import { MartApiError } from "@/lib/mart-api/products";
import { cn } from "@/lib/utils";

import {
  ReviewDeleteModal,
  ReviewEditModal,
  ReviewProductThumb,
  ReviewSubNav,
  StarRating,
} from "../../_components/review-moderation";
import { useI18n } from "@/lib/i18n/provider";

const PAGE_SIZE = 20;

export default function AdminProductReviewsDetailPage() {
  const { tx } = useI18n();
  const params = useParams<{ productId: string }>();
  const productId = params?.productId ?? "";
  const canWrite = useInventoryWriter();
  const notify = useAdminNotify();

  const [ratingFilter, setRatingFilter] = useState<string>("all");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | "published" | "hidden">("all");
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<AdminReview[] | null>(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminReview | null>(null);
  const [deleting, setDeleting] = useState<AdminReview | null>(null);

  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    void fetchAdminReviews({
      productId,
      rating: ratingFilter === "all" ? null : Number(ratingFilter),
      isPublished:
        visibilityFilter === "all" ? null : visibilityFilter === "published",
      page,
      pageSize: PAGE_SIZE,
    })
      .then((res) => {
        if (cancelled) return;
        setRows(res.items);
        setTotal(res.total);
        setPages(res.pages);
        setError("");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setRows([]);
        setError(
          err instanceof MartApiError
            ? err.message
            : "Could not load product reviews.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [productId, ratingFilter, visibilityFilter, page, reloadTick]);

  const productMeta = rows?.[0]?.product ?? null;
  const pageStats = useMemo(() => {
    const list = rows ?? [];
    if (list.length === 0) return { avg: 0, published: 0, hidden: 0 };
    const sum = list.reduce((acc, r) => acc + r.rating, 0);
    const published = list.filter((r) => r.isPublished).length;
    return {
      avg: sum / list.length,
      published,
      hidden: list.length - published,
    };
  }, [rows]);

  const rowIds = useMemo(() => (rows ?? []).map((r) => r.id), [rows]);
  const selection = useTableSelection(rowIds);

  async function togglePublished(review: AdminReview) {
    if (!canWrite || busyId) return;
    setBusyId(review.id);
    try {
      const updated = await updateAdminReview(review.id, {
        isPublished: !review.isPublished,
      });
      setRows((prev) =>
        prev ? prev.map((r) => (r.id === updated.id ? updated : r)) : prev,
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
        title={productMeta ? `Reviews · ${productMeta.name}` : "Product Reviews"}
        description={tx("Inspect and moderate every customer review submitted for this product.")}
        action={
          <Link href="/admin/reviews/products" className={adminButtonClass.secondary}>
            {tx("← Back to Products")}
          </Link>
        }
      />

      <ReviewSubNav />

      {/* Product Summary Banner */}
      {productMeta ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-3.5">
            <ReviewProductThumb src={productMeta.thumbnail} alt={productMeta.name} />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {productMeta.name}
              </h2>
              <p className="text-xs text-slate-500">{productMeta.slug}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="block text-[10px] font-bold uppercase text-slate-400">
                {tx("Matching Reviews")}
              </span>
              <span className="text-base font-bold tabular-nums text-slate-900">
                {total}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-slate-400">
                {tx("Page Average")}
              </span>
              <div className="flex items-center gap-1.5">
                <StarRating rating={pageStats.avg} />
                <span className="font-bold tabular-nums text-slate-800">
                  {pageStats.avg.toFixed(1)}
                </span>
              </div>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-slate-400">
                {tx("Live / Hidden")}
              </span>
              <span className="font-semibold text-emerald-700">
                {pageStats.published} {tx("live")}
              </span>
              <span className="mx-1 text-slate-300">/</span>
              <span className="font-semibold text-slate-600">
                {pageStats.hidden} {tx("hidden")}
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <select
          aria-label={tx("Filter by rating")}
          value={ratingFilter}
          onChange={(e) => {
            setRatingFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="all">{tx("All Ratings")}</option>
          <option value="5">{tx("5 Stars")}</option>
          <option value="4">{tx("4 Stars")}</option>
          <option value="3">{tx("3 Stars")}</option>
          <option value="2">{tx("2 Stars")}</option>
          <option value="1">{tx("1 Star")}</option>
        </select>

        <select
          aria-label={tx("Filter by visibility")}
          value={visibilityFilter}
          onChange={(e) => {
            setVisibilityFilter(e.target.value as "all" | "published" | "hidden");
            setPage(1);
          }}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="all">{tx("All Visibility")}</option>
          <option value="published">{tx("Published Only")}</option>
          <option value="hidden">{tx("Hidden Only")}</option>
        </select>
      </div>

      {error ? <AdminNotice tone="warning">{error}</AdminNotice> : null}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
        <BulkSelectionBar count={selection.selectedCount} onClear={selection.clear} />

        {rows === null ? (
          <div className="p-8">
            <AdminLoading />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-8">
            <AdminEmpty
              title={tx("No reviews for this product")}
              detail="Try clearing your filters or check back after customers submit reviews."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="w-10 px-3 py-3 text-center">
                    <SelectAllCheckbox
                      checked={selection.allSelected}
                      indeterminate={selection.someSelected}
                      onChange={selection.toggleAll}
                      label={tx("Select all product reviews")}
                    />
                  </th>
                  <th className="w-11 px-2 py-3 text-center">#</th>
                  <th className="px-4 py-3">{tx("Customer")}</th>
                  <th className="px-4 py-3">{tx("Rating")}</th>
                  <th className="px-4 py-3">{tx("Review")}</th>
                  <th className="px-4 py-3">{tx("Status")}</th>
                  <th className="px-4 py-3">{tx("Date")}</th>
                  {canWrite ? <th className="px-4 py-3 text-right">{tx("Actions")}</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((rev, index) => (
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
                    <RowNumberCell index={index} page={page} pageSize={PAGE_SIZE} />
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{rev.customer.fullName}</p>
                      {rev.customer.phone ? (
                        <p className="text-xs text-slate-500">{rev.customer.phone}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StarRating rating={rev.rating} />
                    </td>
                    <td className="max-w-md px-4 py-3">
                      {rev.headline ? (
                        <p className="text-xs font-semibold text-slate-900">
                          {rev.headline}
                        </p>
                      ) : null}
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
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

        {rows ? (
          <InventoryPager
            page={page}
            pages={pages}
            total={total}
            pageSize={PAGE_SIZE}
            onPage={setPage}
          />
        ) : null}
      </section>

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
