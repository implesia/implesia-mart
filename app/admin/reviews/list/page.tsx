"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";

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
} from "../_components/review-moderation";
import { useI18n } from "@/lib/i18n/provider";

const PAGE_SIZE = 20;

export default function AdminReviewsListPage() {
  const { tx } = useI18n();
  const canWrite = useInventoryWriter();
  const notify = useAdminNotify();

  const [ratingFilter, setRatingFilter] = useState<string>("all");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | "published" | "hidden">("all");
  const [sort, setSort] = useState<"newest" | "oldest" | "highest" | "lowest">("newest");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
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
    let cancelled = false;
    void fetchAdminReviews({
      rating: ratingFilter === "all" ? null : Number(ratingFilter),
      isPublished:
        visibilityFilter === "all" ? null : visibilityFilter === "published",
      q: appliedSearch,
      sort,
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
          err instanceof MartApiError ? err.message : "Could not load reviews.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [ratingFilter, visibilityFilter, appliedSearch, sort, page, reloadTick]);

  const rowIds = useMemo(() => (rows ?? []).map((r) => r.id), [rows]);
  const selection = useTableSelection(rowIds);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  }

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
        title={tx("All Customer Reviews")}
        description={tx("Search, filter, edit, publish, hide, or delete customer reviews across all products.")}
      />

      <ReviewSubNav />

      {/* Filters Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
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

          <select
            aria-label={tx("Sort reviews")}
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as "newest" | "oldest" | "highest" | "lowest");
              setPage(1);
            }}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="newest">{tx("Newest First")}</option>
            <option value="oldest">{tx("Oldest First")}</option>
            <option value="highest">{tx("Highest Rating")}</option>
            <option value="lowest">{tx("Lowest Rating")}</option>
          </select>
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-2">
          <div className="relative flex-1 lg:w-72">
            <MaterialIcon
              name="search"
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[18px] text-slate-400"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={tx("Search product, customer, or text...")}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button type="submit" className={adminButtonClass.secondary}>
            {tx("Search")}
          </button>
        </form>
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
              title={tx("No matching reviews")}
              detail="Try clearing or adjusting your active filters."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="w-10 px-3 py-3 text-center">
                    <SelectAllCheckbox
                      checked={selection.allSelected}
                      indeterminate={selection.someSelected}
                      onChange={selection.toggleAll}
                      label={tx("Select all reviews")}
                    />
                  </th>
                  <th className="w-11 px-2 py-3 text-center">#</th>
                  <th className="px-4 py-3">{tx("Product")}</th>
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
                        label={`Select review ${rev.id}`}
                      />
                    </td>
                    <RowNumberCell index={index} page={page} pageSize={PAGE_SIZE} />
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
                      <p className="font-medium text-slate-900">{rev.customer.fullName}</p>
                      {rev.customer.phone ? (
                        <p className="text-xs text-slate-500">{rev.customer.phone}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StarRating rating={rev.rating} />
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      {rev.headline ? (
                        <p className="truncate text-xs font-semibold text-slate-900">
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
