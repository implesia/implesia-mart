"use client";

import { useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  costMargin,
  costPriceError,
  costPriceForApi,
  costPriceLiveError,
  formatMarginTaka,
} from "@/lib/admin/cost-price";
import {
  addMissingRows,
  combinations,
  rollup,
  usableGroups,
  variantLabel,
  type VariantCheck,
  type VariantRow,
} from "@/lib/mart-api/admin-variants";
import { percentText } from "@/lib/mart-api/pricing";
import type { ProductOptionGroup } from "@/lib/mart-mock/product-content";
import { cn } from "@/lib/utils";

import { adminFieldClass, FieldLabel } from "../../_components/admin-ui";
import { useI18n } from "@/lib/i18n/provider";

const invalidClass =
  "border-red-400 focus-visible:border-red-500 focus-visible:ring-red-200";

export function ProductVariantsFields({
  formId,
  groups,
  rows,
  basePrice,
  check,
  showErrors,
  onChange,
}: {
  formId: string;
  groups: ProductOptionGroup[];
  rows: VariantRow[];
  /** Pre-fills the price of new variants. */
  basePrice: string;
  check: VariantCheck;
  showErrors: boolean;
  onChange: (rows: VariantRow[]) => void;
}) {
  const { tx } = useI18n();
  const [notice, setNotice] = useState("");
  const usable = usableGroups(groups);
  const possible = combinations(groups).length;
  const summary = rollup(rows);

  function generate() {
    const result = addMissingRows(groups, rows, { price: basePrice });
    onChange(result.rows);
    setNotice(
      result.truncated
        ? `Added ${result.added}. The limit of 100 variants was reached.`
        : result.added === 0
          ? "Every combination already has a variant."
          : `Added ${result.added} variant${result.added === 1 ? "" : "s"}. Set each price and stock below.`,
    );
  }

  function patch(key: string, next: Partial<VariantRow>) {
    onChange(rows.map((row) => (row.key === key ? { ...row, ...next } : row)));
  }

  return (
    <div className="space-y-4" data-testid="variants-editor">
      <p className="text-sm text-neutral-600">
        {tx("Use variants when price, cost, stock, or SKU differ by option, such as a size or weight. Each variant is one combination of your options. Leave this empty for a product with a single price.")}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={generate}
          disabled={usable.length === 0 || possible === 0}
          data-testid="variants-generate"
          className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-white px-3.5 text-sm font-semibold text-neutral-900 ring-1 ring-neutral-200 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <MaterialIcon name="auto_awesome" className="text-[18px]" />
          {rows.length === 0 ? tx("Create variants from options") : tx("Add missing combinations")}
        </button>
        {rows.length > 0 ? (
          <span className="text-xs text-neutral-500">
            {rows.length} {tx("of")} {possible} {tx("possible combination")}{possible === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>

      <p role="status" className="min-h-5 text-xs text-neutral-600">
        {notice}
      </p>

      {usable.length === 0 ? (
        <p className="rounded-xl bg-[#f5f6f8] px-3 py-3 text-sm text-neutral-500">
          {tx("Add an option with at least one value above to create variants.")}
        </p>
      ) : null}

      {showErrors && check.form ? (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {check.form}
        </p>
      ) : null}

      {rows.length > 0 ? (
        <>
          <ul className="space-y-3">
            {rows.map((row, index) => {
              const errors = showErrors ? (check.rows[row.key] ?? {}) : {};
              const label = variantLabel(groups, row.options);
              const id = `${formId}-variant-${index}`;
              const costRaw = row.costPrice ?? "";
              const costErr = errors.costPrice ?? costPriceLiveError(costRaw) ?? undefined;
              const sellingNum = /^\d+$/.test(row.price.trim()) ? Number(row.price.trim()) : null;
              const costNum =
                costRaw.trim() && !costPriceError(costRaw) ? costPriceForApi(costRaw) : null;
              const margin =
                sellingNum != null && costNum != null ? costMargin(sellingNum, costNum) : null;

              return (
                <li
                  key={row.key}
                  data-testid="variant-row"
                  className={cn(
                    "rounded-2xl bg-[#f5f6f8] p-3 sm:p-4",
                    !row.isActive && "opacity-80",
                  )}
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className="text-sm font-semibold text-neutral-900"
                        data-testid="variant-label"
                      >
                        {label}
                      </p>
                      {!row.isActive ? (
                        <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-[11px] font-medium text-neutral-600">
                          {tx("Hidden from shoppers")}
                        </span>
                      ) : null}
                      {margin ? (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums",
                            margin.profit > 0
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70"
                              : margin.profit < 0
                                ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200/70"
                                : "bg-neutral-200/70 text-neutral-700",
                          )}
                        >
                          {margin.profit < 0 ? tx("Loss") : tx("Profit")}{" "}
                          {formatMarginTaka(margin.profit)}
                          {margin.percent != null
                            ? ` (${percentText(Math.abs(margin.percent))}%)`
                            : ""}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1">
                      <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-2 text-sm text-neutral-700">
                        <input
                          type="checkbox"
                          checked={row.isActive}
                          onChange={(event) => patch(row.key, { isActive: event.target.checked })}
                          className="size-4"
                        />
                        {tx("Available")}
                      </label>
                      <button
                        type="button"
                        onClick={() => onChange(rows.filter((item) => item.key !== row.key))}
                        className="grid size-11 place-items-center rounded-xl text-neutral-500 hover:bg-white hover:text-red-500"
                        aria-label={`Remove variant ${label}`}
                      >
                        <MaterialIcon name="delete" className="text-[20px]" />
                      </button>
                    </div>
                  </div>
                  {errors.options ? (
                    <p role="alert" className="mb-3 text-xs text-red-600">
                      {errors.options}
                    </p>
                  ) : null}
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                    <Field
                      id={`${id}-price`}
                      label={tx("Price (৳)")}
                      value={row.price}
                      inputMode="numeric"
                      error={errors.price}
                      onChange={(price) => patch(row.key, { price })}
                    />
                    <Field
                      id={`${id}-cost`}
                      label={tx("Cost price (৳)")}
                      value={costRaw}
                      inputMode="decimal"
                      placeholder={tx("Optional")}
                      error={costErr}
                      onChange={(costPrice) => patch(row.key, { costPrice })}
                    />
                    <Field
                      id={`${id}-compare`}
                      label={tx("Compare-at (৳)")}
                      value={row.compareAtPrice}
                      inputMode="numeric"
                      placeholder={tx("Optional")}
                      error={errors.compareAtPrice}
                      onChange={(compareAtPrice) => patch(row.key, { compareAtPrice })}
                    />
                    <Field
                      id={`${id}-stock`}
                      label={tx("Stock")}
                      value={row.quantity}
                      inputMode="numeric"
                      placeholder={tx("Blank = unlimited")}
                      error={errors.quantity}
                      onChange={(quantity) => patch(row.key, { quantity })}
                    />
                    <Field
                      id={`${id}-weight`}
                      label={tx("Weight (g)")}
                      value={row.weightGrams ?? ""}
                      inputMode="numeric"
                      placeholder={tx("Inherits product weight")}
                      error={errors.weightGrams}
                      onChange={(weightGrams) => patch(row.key, { weightGrams })}
                    />
                    <Field
                      id={`${id}-sku`}
                      label="SKU"
                      value={row.sku}
                      placeholder={tx("Optional")}
                      error={errors.sku}
                      onChange={(sku) => patch(row.key, { sku })}
                    />
                  </div>
                </li>
              );
            })}
          </ul>

          <p
            className="rounded-xl bg-[#f5f6f8] px-3 py-2.5 text-xs text-neutral-600"
            data-testid="variants-rollup"
          >
            {tx("Shown in the product list:")}{" "}
            {summary.price == null
              ? tx("no price yet")
              : `from ৳${summary.price.toLocaleString("en-US")}`}
            ,{" "}
            {summary.quantity == null
              ? tx("stock not limited")
              : `${summary.quantity} in stock${summary.soldOut ? " (sold out)" : ""}`}
            {tx(". The price and stock of the product itself come from its variants.")}
          </p>
        </>
      ) : null}
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  error,
  inputMode,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  inputMode?: "numeric" | "decimal";
  placeholder?: string;
}) {
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <input
        id={id}
        value={value}
        inputMode={inputMode}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(adminFieldClass, error && invalidClass)}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
