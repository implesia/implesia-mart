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
import {
  BulkSelectionBar,
  RowNumberCell,
  RowSelectCheckbox,
  SelectAllCheckbox,
  useTableSelection,
} from "@/app/admin/_components/table-selection";
import { InventoryPager } from "@/app/admin/inventory/_components/pager";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  fetchAdminReviewsByProduct,
  type AdminProductReviewSummary,
} from "@/lib/mart-api/admin-reviews";
import { MartApiError } from "@/lib/mart-api/products";
import { cn } from "@/lib/utils";

import {
  ReviewProductThumb,
  ReviewSubNav,
  StarRating,
} from "../_components/review-moderation";
import { useI18n } from "@/lib/i18n/provider";

const PAGE_SIZE = 20;

export default function AdminReviewsByProductPage() {
  const { tx } = useI18n();
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<AdminProductReviewSummary[] | null>(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    void fetchAdminReviewsByProduct({
      q: appliedSearch,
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
            : "Could not load product review summary.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [appliedSearch, page]);

  const rowIds = useMemo(() => (rows ?? []).map((r) => r.productId), [rows]);
  const selection = useTableSelection(rowIds);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  }

  return (
    <div className="min-w-0 space-y-4">
      <AdminPageHeader
        title={tx("Reviews by Product")}
        description={tx("Product-level rating summary. Open any product to moderate all of its reviews.")}
      />

      <ReviewSubNav />

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs font-medium text-slate-600">
          {tx("Showing")} <span className="font-bold text-slate-900">{total}</span> {tx("reviewed products")}
        </p>
        <form onSubmit={handleSearch} className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-72">
            <MaterialIcon
              name="search"
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[18px] text-slate-400"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={tx("Search product name or slug...")}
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
              title={tx("No reviewed products found")}
              detail="Products with at least one customer review will appear here."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="w-10 px-3 py-3 text-center">
                    <SelectAllCheckbox
                      checked={selection.allSelected}
                      indeterminate={selection.someSelected}
                      onChange={selection.toggleAll}
                      label={tx("Select all products")}
                    />
                  </th>
                  <th className="w-11 px-2 py-3 text-center">#</th>
                  <th className="px-4 py-3">{tx("Product")}</th>
                  <th className="px-4 py-3 text-right">{tx("Reviews")}</th>
                  <th className="px-4 py-3">{tx("Average Rating")}</th>
                  <th className="px-4 py-3">{tx("Visibility")}</th>
                  <th className="px-4 py-3">{tx("Latest Review")}</th>
                  <th className="px-4 py-3 text-right">{tx("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, index) => (
                  <tr
                    key={row.productId}
                    className={cn(
                      "transition-colors hover:bg-slate-50/70",
                      selection.isSelected(row.productId) && "bg-indigo-50/30",
                    )}
                  >
                    <td className="px-3 py-3 text-center">
                      <RowSelectCheckbox
                        checked={selection.isSelected(row.productId)}
                        onChange={() => selection.toggleOne(row.productId)}
                        label={`Select ${row.name}`}
                      />
                    </td>
                    <RowNumberCell index={index} page={page} pageSize={PAGE_SIZE} />
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ReviewProductThumb src={row.thumbnail} alt={row.name} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {row.name}
                          </p>
                          <p className="truncate text-xs text-slate-500">{row.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                      {row.reviewCount}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <StarRating rating={row.averageRating} />
                        <span className="text-xs font-bold tabular-nums text-slate-700">
                          {row.averageRating.toFixed(1)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="font-semibold text-emerald-700">
                        {row.publishedCount} {tx("live")}
                      </span>
                      {row.hiddenCount > 0 ? (
                        <span className="ml-1.5 text-slate-500">
                          · {row.hiddenCount} {tx("hidden")}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs tabular-nums text-slate-500">
                      {row.latestReviewAt
                        ? formatDhakaDateTime(row.latestReviewAt)
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/reviews/products/${row.productId}`}
                        className={adminButtonClass.secondary}
                      >
                        {tx("View Reviews")}
                      </Link>
                    </td>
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
    </div>
  );
}
