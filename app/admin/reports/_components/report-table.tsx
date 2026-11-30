"use client";

import { useMemo } from "react";

import {
  BulkSelectionBar,
  RowNumberCell,
  RowSelectCheckbox,
  SelectAllCheckbox,
  useTableSelection,
} from "@/app/admin/_components/table-selection";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

export type ReportColumn<T> = {
  id: string;
  label: string;
  align?: "left" | "right";
  sortValue: (row: T) => string | number | null;
  render: (row: T) => React.ReactNode;
};

export function ReportTable<T>({
  caption,
  rows,
  columns,
  sort,
  direction,
  onSort,
  rowKey,
  page = 1,
  pageSize = 20,
}: {
  caption: string;
  rows: T[];
  columns: ReportColumn<T>[];
  sort: string;
  direction: "asc" | "desc";
  onSort: (column: string) => void;
  rowKey: (row: T) => string;
  page?: number;
  pageSize?: number;
}) {
  const { tx } = useI18n();
  const rowIds = useMemo(() => rows.map((row) => rowKey(row)), [rows, rowKey]);
  const selection = useTableSelection(rowIds);

  return (
    <div>
      <BulkSelectionBar count={selection.selectedCount} onClear={selection.clear} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[44rem] text-left text-sm">
          <caption className="sr-only">{tx(caption)}</caption>

          {/* Table Header */}
          <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="w-10 px-3 py-2.5 text-center font-semibold">
                <SelectAllCheckbox
                  checked={selection.allSelected}
                  indeterminate={selection.someSelected}
                  onChange={selection.toggleAll}
                  label={`Select all rows in ${caption}`}
                />
              </th>
              <th className="w-11 px-2 py-2.5 text-center font-semibold">#</th>
              {columns.map((column) => {
                const active = sort === column.id;
                const ariaSort = active ? (direction === "asc" ? "ascending" : "descending") : "none";
                return (
                  <th
                    key={column.id}
                    aria-sort={ariaSort}
                    className={cn(
                      "whitespace-nowrap px-4 py-2.5 font-semibold",
                      column.align === "right" && "text-right",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => onSort(column.id)}
                      className={cn(
                        "group inline-flex items-center gap-1 rounded-md px-1 py-0.5 transition-colors hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2bc0b5]/40",
                        column.align === "right" && "ml-auto",
                        active ? "text-slate-900" : "text-slate-500",
                      )}
                    >
                      {tx(column.label)}
                      <span
                        aria-hidden
                        className={cn(
                          "inline-flex shrink-0 transition-all duration-200",
                          active ? "text-[#2bc0b5]" : "text-slate-300 opacity-0 group-hover:opacity-100",
                        )}
                      >
                        {active ? (
                          direction === "asc" ? (
                            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7l4-4m0 0l4 4m-4-4v18" />
                            </svg>
                          ) : (
                            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M16 17l-4 4m0 0l-4-4m4 4V3" />
                            </svg>
                          )
                        ) : (
                          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l4-4 4 4m0 6l-4 4-4-4" />
                          </svg>
                        )}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-slate-100">
            {rows.map((row, index) => {
              const id = rowKey(row);
              return (
                <tr
                  key={id}
                  className={cn(
                    "group transition-colors hover:bg-slate-50/80",
                    selection.isSelected(id) && "bg-indigo-50/30",
                  )}
                >
                  <td className="px-3 py-3 text-center">
                    <RowSelectCheckbox
                      checked={selection.isSelected(id)}
                      onChange={() => selection.toggleOne(id)}
                      label={`Select row ${index + 1}`}
                    />
                  </td>
                  <RowNumberCell index={index} page={page} pageSize={pageSize} />
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      className={cn(
                        "px-4 py-3 text-slate-700",
                        column.align === "right" && "text-right tabular-nums",
                        column.id === columns[0]?.id && "font-medium text-slate-900",
                      )}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function sortRows<T>(
  rows: T[],
  columns: ReportColumn<T>[],
  sort: string,
  direction: "asc" | "desc",
) {
  const column = columns.find((item) => item.id === sort) ?? columns[0];
  if (!column) return rows;
  const factor = direction === "asc" ? 1 : -1;
  return [...rows].sort((left, right) => {
    const a = column.sortValue(left);
    const b = column.sortValue(right);
    if (a == null && b == null) return 0;
    if (a == null) return 1;
    if (b == null) return -1;
    if (typeof a === "number" && typeof b === "number") return (a - b) * factor;
    return String(a).localeCompare(String(b)) * factor;
  });
}
