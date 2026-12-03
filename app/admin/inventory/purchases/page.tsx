"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { formatDhakaDate, formatTakaAmount, grandTotal } from "@/lib/admin/inventory";
import { formatReportMoney } from "@/lib/admin/reports";
import {
  downloadInventoryExport,
  fetchPurchases,
  fetchSuppliers,
  saveSupplier,
  type Purchase,
  type Supplier,
} from "@/lib/mart-api/inventory";
import { MartApiError } from "@/lib/mart-api/products";
import { fetchSuppliersReport } from "@/lib/mart-api/reports";
import { cn } from "@/lib/utils";

import {
  AdminEmpty,
  AdminLoading,
  AdminNotice,
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "../../_components/admin-ui";
import { useAdminNotify } from "../../_components/confirm-delete";
import {
  ImpactDeleteModal,
  type ImpactDeleteTarget,
} from "../../_components/impact-delete-modal";
import {
  BulkSelectionBar,
  RowNumberCell,
  RowSelectCheckbox,
  SelectAllCheckbox,
  useTableSelection,
} from "../../_components/table-selection";
import { useIsSuperadmin } from "../../_components/use-superadmin";
import { ExportExcelButton, ImportExcelButton } from "../_components/excel-actions";
import { InventoryDialog } from "../_components/inventory-dialog";
import { InventorySubNav } from "../_components/inventory-nav";
import { InventoryPager } from "../_components/pager";
import { useInventoryWriter } from "../_components/use-inventory-role";
import { useI18n } from "@/lib/i18n/provider";

function invoiceTotal(purchase: Purchase) {
  return grandTotal(
    purchase.items.map((item) => ({ quantity: item.quantity, unitCost: item.unitCost })),
  );
}

const PAGE_SIZE = 20;

type SupplierDraft = { name: string; phone: string; address: string; note: string };

export default function PurchasesPage() {
  const { tx } = useI18n();
  const canWrite = useInventoryWriter();
  const canDelete = useIsSuperadmin();
  const notify = useAdminNotify();
  const editFormId = useId();

  const [supplierId, setSupplierId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierStats, setSupplierStats] = useState<
    Record<string, { linkedProducts: number; purchases: number; spend: number }>
  >({});
  const [rows, setRows] = useState<Purchase[] | null>(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  // Quick supplier modal states
  const [viewingSupplier, setViewingSupplier] = useState<Supplier | null>(null);
  const [editingSupplier, setEditingSupplier] = useState<{
    id: string;
    draft: SupplierDraft;
  } | null>(null);
  const [savingSupplier, setSavingSupplier] = useState(false);
  const [supplierEditError, setSupplierEditError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ImpactDeleteTarget | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchSuppliers({ page: 1, pageSize: 100 })
      .then((result) => {
        if (!cancelled) setSuppliers(result.items);
      })
      .catch(() => {
        if (!cancelled) setSuppliers([]);
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  useEffect(() => {
    let cancelled = false;
    void fetchSuppliersReport({ preset: "this_year" })
      .then((report) => {
        if (cancelled) return;
        const next: Record<
          string,
          { linkedProducts: number; purchases: number; spend: number }
        > = {};
        for (const item of report.items) {
          next[item.supplierId] = {
            linkedProducts: item.linkedProductsCount,
            purchases: item.purchaseCount,
            spend: item.totalPurchaseSpend,
          };
        }
        setSupplierStats(next);
      })
      .catch(() => {
        /* non-blocking stats */
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  useEffect(() => {
    let cancelled = false;
    void fetchPurchases({
      supplierId: supplierId || null,
      from: from || null,
      to: to || null,
      page,
      pageSize: PAGE_SIZE,
    })
      .then((result) => {
        if (cancelled) return;
        setRows(result.items);
        setTotal(result.total);
        setPages(result.pages);
        setError("");
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setRows([]);
        setError(reason instanceof MartApiError ? reason.message : "Could not load purchases.");
      });
    return () => {
      cancelled = true;
    };
  }, [supplierId, from, to, page, reload]);

  const supplierById = useMemo(() => {
    const map = new Map<string, Supplier>();
    for (const s of suppliers) map.set(s.id, s);
    return map;
  }, [suppliers]);

  const rowIds = useMemo(() => (rows ?? []).map((r) => r.id), [rows]);
  const selection = useTableSelection(rowIds);

  const exportFile = useCallback(
    () =>
      downloadInventoryExport("purchases", {
        from: from || null,
        to: to || null,
      }),
    [from, to],
  );

  const pageSummary = useMemo(() => {
    const items = rows ?? [];
    let spend = 0;
    let units = 0;
    for (const p of items) {
      spend += invoiceTotal(p);
      units += p.items.reduce((sum, line) => sum + line.quantity, 0);
    }
    return { spend, units };
  }, [rows]);

  function openViewSupplier(purchase: Purchase) {
    const found = supplierById.get(purchase.supplierId);
    if (found) {
      setViewingSupplier(found);
    } else {
      setViewingSupplier({
        id: purchase.supplierId,
        name: purchase.supplierName,
        phone: "",
        address: "",
        note: "",
        createdAt: "",
        updatedAt: "",
      });
    }
  }

  function openEditSupplier(supplier: Supplier) {
    setSupplierEditError("");
    setEditingSupplier({
      id: supplier.id,
      draft: {
        name: supplier.name,
        phone: supplier.phone,
        address: supplier.address,
        note: supplier.note,
      },
    });
  }

  async function handleSaveSupplier(event: FormEvent) {
    event.preventDefault();
    if (!editingSupplier || savingSupplier) return;
    if (!editingSupplier.draft.name.trim()) {
      setSupplierEditError("Supplier name is required.");
      return;
    }
    setSavingSupplier(true);
    setSupplierEditError("");
    try {
      const updated = await saveSupplier(
        {
          name: editingSupplier.draft.name.trim(),
          phone: editingSupplier.draft.phone.trim(),
          address: editingSupplier.draft.address.trim(),
          note: editingSupplier.draft.note.trim(),
        },
        editingSupplier.id,
      );
      setEditingSupplier(null);
      if (viewingSupplier?.id === updated.id) setViewingSupplier(updated);
      setReload((v) => v + 1);
      notify(`Updated supplier "${updated.name}".`, "ok");
    } catch (reason) {
      setSupplierEditError(
        reason instanceof MartApiError ? reason.message : "Could not update supplier.",
      );
    } finally {
      setSavingSupplier(false);
    }
  }

  return (
    <div className="min-w-0 space-y-4">
      <AdminPageHeader
        title={tx("Purchases")}
        description={tx("Stock you bought. The server updates on-hand quantity and cost price when a purchase is saved. Excel export uses the date range.")}
        action={
          <div className="flex flex-wrap gap-2">
            <ExportExcelButton onExport={exportFile} filename="purchases.xlsx" />
            <ImportExcelButton
              kinds={["purchases"]}
              canConfirm={canWrite}
              onImported={() => setReload((value) => value + 1)}
            />
            {canWrite ? (
              <Link href="/admin/inventory/purchases/new" className={adminButtonClass.primary}>
                <MaterialIcon name="add" className="text-[18px]" />
                {tx("New purchase")}
              </Link>
            ) : null}
          </div>
        }
      />

      <InventorySubNav />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {tx("Total Purchases")}
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-950">
            {rows ? total : "—"}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">{tx("Matching invoices")}</p>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {tx("Purchase Spend")}
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[#0b3d39]">
            {rows ? formatTakaAmount(pageSummary.spend) : "—"}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">{tx("Current page total")}</p>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {tx("Units Purchased")}
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">
            {rows ? `+${pageSummary.units.toLocaleString("en-US")}` : "—"}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">{tx("Stock received on page")}</p>
        </div>
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {tx("Active Suppliers")}
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-950">
            {suppliers.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">{tx("Available vendors")}</p>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl bg-white ring-1 ring-neutral-200/90">
        <div className="grid gap-3 border-b border-neutral-100 px-4 py-4 sm:grid-cols-3 sm:px-5">
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium text-neutral-700">{tx("Supplier")}</span>
            <select
              value={supplierId}
              onChange={(event) => {
                setSupplierId(event.target.value);
                setPage(1);
              }}
              className={adminFieldClass}
            >
              <option value="">{tx("All suppliers")}</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium text-neutral-700">{tx("From")}</span>
            <input
              type="date"
              value={from}
              onChange={(event) => {
                setFrom(event.target.value);
                setPage(1);
              }}
              className={adminFieldClass}
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block font-medium text-neutral-700">{tx("To")}</span>
            <input
              type="date"
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
                setPage(1);
              }}
              className={adminFieldClass}
            />
          </label>
        </div>

        <BulkSelectionBar count={selection.selectedCount} onClear={selection.clear} />

        {rows == null ? <AdminLoading /> : null}
        {error ? (
          <div className="p-4">
            <AdminNotice tone="warning">{error}</AdminNotice>
          </div>
        ) : null}
        {rows && rows.length === 0 && !error ? (
          <AdminEmpty
            title={tx("No purchases in this view")}
            detail="Record a purchase when stock arrives."
          />
        ) : null}
        {rows && rows.length > 0 ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">{tx("Purchases")}</caption>
                <thead className="bg-slate-50/70 text-xs font-semibold tracking-wide text-neutral-500 uppercase">
                  <tr>
                    <th className="w-10 px-3 py-3 text-center">
                      <SelectAllCheckbox
                        checked={selection.allSelected}
                        indeterminate={selection.someSelected}
                        onChange={selection.toggleAll}
                        label={tx("Select all purchases")}
                      />
                    </th>
                    <th className="w-11 px-2 py-3 text-center">#</th>
                    <th className="px-4 py-3">{tx("Date")}</th>
                    <th className="px-4 py-3">{tx("Supplier")}</th>
                    <th className="px-4 py-3">{tx("Invoice")}</th>
                    <th className="px-4 py-3 text-right">{tx("Items")}</th>
                    <th className="px-4 py-3 text-right">{tx("Total")}</th>
                    <th className="px-4 py-3 text-right">{tx("Supplier Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((purchase, index) => {
                    const supplier = supplierById.get(purchase.supplierId);
                    const totalQty = purchase.items.reduce((s, item) => s + item.quantity, 0);
                    return (
                      <tr
                        key={purchase.id}
                        className={cn(
                          "border-t border-neutral-100 transition-colors hover:bg-slate-50/60",
                          selection.isSelected(purchase.id) && "bg-indigo-50/30",
                        )}
                      >
                        <td className="px-3 py-3 text-center">
                          <RowSelectCheckbox
                            checked={selection.isSelected(purchase.id)}
                            onChange={() => selection.toggleOne(purchase.id)}
                            label={`Select purchase ${purchase.invoiceNo || purchase.id}`}
                          />
                        </td>
                        <RowNumberCell index={index} page={page} pageSize={PAGE_SIZE} />
                        <td className="px-4 py-3 whitespace-nowrap text-neutral-700">
                          {formatDhakaDate(purchase.purchasedOn)}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => openViewSupplier(purchase)}
                            className="group inline-flex items-center gap-1.5 text-left font-semibold text-neutral-950 transition hover:text-indigo-700"
                          >
                            <span>{purchase.supplierName}</span>
                            <MaterialIcon
                              name="open_in_new"
                              className="text-[14px] text-slate-400 opacity-0 transition group-hover:opacity-100"
                            />
                          </button>
                          {supplier?.phone ? (
                            <span className="block text-xs text-slate-500">{supplier.phone}</span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-neutral-700">
                          {purchase.invoiceNo || "—"}
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-medium tabular-nums text-slate-600">
                          {totalQty} {tx("units")}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums text-neutral-950">
                          {formatTakaAmount(invoiceTotal(purchase))}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              title={tx("View supplier")}
                              onClick={() => openViewSupplier(purchase)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                              <MaterialIcon name="visibility" className="text-[15px]" />
                              {tx("View")}
                            </button>
                            {canWrite && supplier ? (
                              <button
                                type="button"
                                title={tx("Edit supplier")}
                                onClick={() => openEditSupplier(supplier)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                              >
                                <MaterialIcon name="edit" className="text-[15px]" />
                                {tx("Edit")}
                              </button>
                            ) : null}
                            {canDelete && supplier ? (
                              <button
                                type="button"
                                title={tx("Delete supplier")}
                                onClick={() =>
                                  setDeleteTarget({
                                    entity: "supplier",
                                    id: supplier.id,
                                    label: supplier.name,
                                  })
                                }
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50/70 px-2 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
                              >
                                <MaterialIcon name="delete" className="text-[15px]" />
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-neutral-100 md:hidden">
              {rows.map((purchase, index) => {
                const supplier = supplierById.get(purchase.supplierId);
                return (
                  <li key={purchase.id} className="space-y-1.5 px-4 py-4">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openViewSupplier(purchase)}
                        className="font-semibold text-neutral-950 hover:text-indigo-700"
                      >
                        #{(page - 1) * PAGE_SIZE + index + 1} · {purchase.supplierName}
                      </button>
                      <span className="text-sm font-semibold tabular-nums">
                        {formatTakaAmount(invoiceTotal(purchase))}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600">
                      {formatDhakaDate(purchase.purchasedOn)} {tx("· Invoice")} {purchase.invoiceNo || "—"}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => openViewSupplier(purchase)}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        {tx("View Supplier")}
                      </button>
                      {canWrite && supplier ? (
                        <button
                          type="button"
                          onClick={() => openEditSupplier(supplier)}
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700"
                        >
                          {tx("Edit Supplier")}
                        </button>
                      ) : null}
                      {canDelete && supplier ? (
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              entity: "supplier",
                              id: supplier.id,
                              label: supplier.name,
                            })
                          }
                          className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700"
                        >
                          {tx("Delete")}
                        </button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}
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

      {/* View Supplier Modal */}
      {viewingSupplier ? (
        <InventoryDialog
          titleId="purchase-view-supplier-title"
          onClose={() => setViewingSupplier(null)}
          title={viewingSupplier.name}
          description={tx("Supplier details, contact information, and purchase totals.")}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {tx("Purchases")}
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
                  {supplierStats[viewingSupplier.id]?.purchases ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {tx("Products")}
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">
                  {supplierStats[viewingSupplier.id]?.linkedProducts ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {tx("YTD Spend")}
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-[#0b3d39]">
                  {formatReportMoney(supplierStats[viewingSupplier.id]?.spend ?? 0)}
                </p>
              </div>
            </div>

            <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
              <div className="flex justify-between gap-4 px-3.5 py-2.5">
                <dt className="text-slate-500">{tx("Phone")}</dt>
                <dd className="font-medium text-slate-900">{viewingSupplier.phone || "—"}</dd>
              </div>
              <div className="flex justify-between gap-4 px-3.5 py-2.5">
                <dt className="text-slate-500">{tx("Address")}</dt>
                <dd className="text-right font-medium text-slate-900">
                  {viewingSupplier.address || "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4 px-3.5 py-2.5">
                <dt className="text-slate-500">{tx("Notes")}</dt>
                <dd className="text-right text-slate-700">{viewingSupplier.note || "—"}</dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                {canWrite ? (
                  <button
                    type="button"
                    onClick={() => openEditSupplier(viewingSupplier)}
                    className={adminButtonClass.secondary}
                  >
                    <MaterialIcon name="edit" className="text-[16px]" />
                    {tx("Edit Supplier")}
                  </button>
                ) : null}
                {canDelete ? (
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewingSupplier;
                      setViewingSupplier(null);
                      setDeleteTarget({
                        entity: "supplier",
                        id: target.id,
                        label: target.name,
                      });
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
                  >
                    <MaterialIcon name="delete" className="text-[16px]" />
                    {tx("Delete")}
                  </button>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setViewingSupplier(null)}
                className={adminButtonClass.primary}
              >
                {tx("Close")}
              </button>
            </div>
          </div>
        </InventoryDialog>
      ) : null}

      {/* Edit Supplier Modal */}
      {editingSupplier ? (
        <InventoryDialog
          titleId="purchase-edit-supplier-title"
          onClose={() => setEditingSupplier(null)}
          title={tx("Edit Supplier")}
          description={tx("Update supplier contact details. Changes apply across all linked purchases.")}
        >
          <form onSubmit={(e) => void handleSaveSupplier(e)} className="space-y-3.5">
            {supplierEditError ? <AdminNotice tone="warning">{supplierEditError}</AdminNotice> : null}
            <div>
              <label
                htmlFor={`${editFormId}-name`}
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                {tx("Supplier Name")}
              </label>
              <input
                id={`${editFormId}-name`}
                required
                value={editingSupplier.draft.name}
                onChange={(e) =>
                  setEditingSupplier((cur) =>
                    cur ? { ...cur, draft: { ...cur.draft, name: e.target.value } } : cur,
                  )
                }
                placeholder={tx("e.g. Dhaka Fabrics Ltd.")}
                className={adminFieldClass}
              />
            </div>
            <div>
              <label
                htmlFor={`${editFormId}-phone`}
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                {tx("Phone")}
              </label>
              <input
                id={`${editFormId}-phone`}
                value={editingSupplier.draft.phone}
                onChange={(e) =>
                  setEditingSupplier((cur) =>
                    cur ? { ...cur, draft: { ...cur.draft, phone: e.target.value } } : cur,
                  )
                }
                placeholder="01XXXXXXXXX"
                className={adminFieldClass}
              />
            </div>
            <div>
              <label
                htmlFor={`${editFormId}-address`}
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                {tx("Address")}
              </label>
              <input
                id={`${editFormId}-address`}
                value={editingSupplier.draft.address}
                onChange={(e) =>
                  setEditingSupplier((cur) =>
                    cur ? { ...cur, draft: { ...cur.draft, address: e.target.value } } : cur,
                  )
                }
                placeholder={tx("Full market / warehouse address")}
                className={adminFieldClass}
              />
            </div>
            <div>
              <label
                htmlFor={`${editFormId}-note`}
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                {tx("Note")}
              </label>
              <textarea
                id={`${editFormId}-note`}
                rows={2}
                value={editingSupplier.draft.note}
                onChange={(e) =>
                  setEditingSupplier((cur) =>
                    cur ? { ...cur, draft: { ...cur.draft, note: e.target.value } } : cur,
                  )
                }
                placeholder={tx("Payment terms, contact person, or delivery notes")}
                className={`${adminFieldClass} h-auto py-2`}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingSupplier(null)}
                className={adminButtonClass.secondary}
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={savingSupplier}
                className={adminButtonClass.primary}
              >
                {savingSupplier ? tx("Saving…") : tx("Save Changes")}
              </button>
            </div>
          </form>
        </InventoryDialog>
      ) : null}

      {/* Superadmin Impact Delete Modal */}
      {deleteTarget ? (
        <ImpactDeleteModal
          target={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleted={() => {
            setDeleteTarget(null);
            setReload((v) => v + 1);
            notify("Supplier removed.", "ok");
          }}
        />
      ) : null}
    </div>
  );
}
