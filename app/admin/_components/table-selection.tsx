"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

/**
 * Reusable row-selection hook for standardized admin tables.
 * Automatically scopes selection to the currently rendered row IDs without
 * triggering cascading setState calls inside useEffect.
 */
export function useTableSelection(rowIds: string[]) {
  const [rawSelected, setRawSelected] = useState<Set<string>>(() => new Set());

  const idSet = useMemo(() => new Set(rowIds), [rowIds]);

  const selectedIds = useMemo(() => {
    const next = new Set<string>();
    for (const id of rawSelected) {
      if (idSet.has(id)) next.add(id);
    }
    return next;
  }, [rawSelected, idSet]);

  const selectedCount = selectedIds.size;
  const allSelected = rowIds.length > 0 && selectedCount === rowIds.length;
  const someSelected = selectedCount > 0 && selectedCount < rowIds.length;

  const isSelected = useCallback(
    (id: string) => selectedIds.has(id),
    [selectedIds],
  );

  const toggleOne = useCallback((id: string) => {
    setRawSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    setRawSelected((prev) => {
      const currentlyAll = rowIds.length > 0 && rowIds.every((id) => prev.has(id));
      if (currentlyAll) return new Set();
      return new Set(rowIds);
    });
  }, [rowIds]);

  const clear = useCallback(() => {
    setRawSelected(new Set());
  }, []);

  return {
    selectedIds,
    selectedCount,
    allSelected,
    someSelected,
    isSelected,
    toggleOne,
    toggleAll,
    clear,
  };
}

export function SelectAllCheckbox({
  checked,
  indeterminate = false,
  onChange,
  label = "Select all rows",
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  label?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      checked={checked}
      onChange={onChange}
      className="h-4 w-4 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
    />
  );
}

export function RowSelectCheckbox({
  checked,
  onChange,
  label = "Select row",
}: {
  checked: boolean;
  onChange: () => void;
  label?: string;
}) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      onChange={onChange}
      className="h-4 w-4 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
    />
  );
}

export function RowNumberCell({
  index,
  page = 1,
  pageSize = 20,
  className,
}: {
  index: number;
  page?: number;
  pageSize?: number;
  className?: string;
}) {
  const serial = (Math.max(1, page) - 1) * pageSize + index + 1;
  return (
    <td
      className={cn(
        "w-11 px-2 py-3 text-center text-xs font-medium tabular-nums text-slate-400",
        className,
      )}
    >
      {serial}
    </td>
  );
}

export function BulkSelectionBar({
  count,
  onClear,
  children,
  className,
}: {
  count: number;
  onClear: () => void;
  children?: ReactNode;
  className?: string;
}) {
  const { tx } = useI18n();
  if (count <= 0) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 bg-indigo-50/70 px-4 py-2 text-xs text-indigo-950",
        className,
      )}
    >
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[11px] font-bold text-white tabular-nums">
          {count}
        </span>
        <span className="font-semibold">
          {count === 1 ? tx("1 item selected") : `${count} items selected`}
        </span>
        <button
          type="button"
          onClick={onClear}
          className="font-semibold text-indigo-700 underline-offset-2 hover:underline"
        >
          {tx("Clear")}
        </button>
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}
