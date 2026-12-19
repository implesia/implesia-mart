"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import {
  RowNumberCell,
  RowSelectCheckbox,
  SelectAllCheckbox,
  useTableSelection,
} from "@/app/admin/_components/table-selection";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import { AdminNidViewer } from "@/app/admin/dropshipping/partners/_components/admin-nid-viewer";
import { InventoryPager } from "@/app/admin/inventory/_components/pager";
import {
  buildPartnersUrl,
  parsePartnerStatusParam,
  partnersHeadingForStatus,
  type PartnerStatusFilter,
} from "@/lib/admin/dropshipping-query";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  adjustAdminDropshipperWallet,
  approveAdminDropshippingPartner,
  listAdminDropshippingPartners,
  reactivateAdminDropshippingPartner,
  rejectAdminDropshippingPartner,
  setAdminPartnerAutoForwardLock,
  suspendAdminDropshippingPartner,
  type AdminDropshipperPartner,
  type DropshipperStatus,
  type DropshipperTier,
} from "@/lib/mart-api/admin-dropshipping";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

import { StorefrontDiagnosticCard } from "./_components/storefront-diagnostic-card";

const STATUS_TABS: { value: PartnerStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending KYC" },
  { value: "approved", label: "Approved" },
  { value: "suspended", label: "Suspended" },
  { value: "rejected", label: "Rejected" },
];

const STATUS_BADGE: Record<DropshipperStatus, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  approved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  suspended: "border-rose-200 bg-rose-50 text-rose-700",
  rejected: "border-neutral-200 bg-neutral-100 text-neutral-600",
};

const TIER_BADGE: Record<DropshipperTier, string> = {
  new: "border-sky-200 bg-sky-50 text-sky-700",
  trusted: "border-indigo-200 bg-indigo-50 text-indigo-700",
  pro: "border-purple-200 bg-purple-50 text-purple-700",
};

function NidOcrBadge({ partner }: { partner: AdminDropshipperPartner }) {
  const { tx } = useI18n();
  const status = partner.nidCheckStatus;
  if (status === "passed") {
    return (
      <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
        {tx("NID Passed")}
      </span>
    );
  }
  if (status === "needs_review") {
    return (
      <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
        {tx("NID Review")}
      </span>
    );
  }
  if (partner.hasNidFront && partner.hasNidBack) {
    return (
      <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
        {tx("NID Uploaded")}
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-400">
      {tx("No NID")}
    </span>
  );
}

function AdminDropshippingPartnersInner() {
  const { tx } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { canRead, canWrite, isSuperadmin } = useAdminPermissions("dropshipping");

  const statusFilter = parsePartnerStatusParam(searchParams.get("status"));
  const queryText = (searchParams.get("q") ?? "").trim();
  const heading = partnersHeadingForStatus(statusFilter);

  const [searchDraft, setSearchDraft] = useState<{ syncedFrom: string; value: string }>({
    syncedFrom: queryText,
    value: queryText,
  });
  const search = searchDraft.syncedFrom === queryText ? searchDraft.value : queryText;

  const [pageState, setPageState] = useState<{ key: string; page: number }>({
    key: `${statusFilter}::${queryText}`,
    page: 1,
  });
  const filterKey = `${statusFilter}::${queryText}`;
  const page = pageState.key === filterKey ? pageState.page : 1;

  function setPage(next: number) {
    setPageState({ key: filterKey, page: next });
  }

  function navigateFilters(nextStatus: PartnerStatusFilter, nextQuery: string) {
    setPageState({ key: `${nextStatus}::${nextQuery.trim()}`, page: 1 });
    router.replace(buildPartnersUrl({ status: nextStatus, q: nextQuery }), { scroll: false });
  }

  const [items, setItems] = useState<AdminDropshipperPartner[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [selected, setSelected] = useState<AdminDropshipperPartner | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [reasonModal, setReasonModal] = useState<{
    mode: "reject" | "suspend" | "lock_auto_forward";
    partner: AdminDropshipperPartner;
    reason: string;
  } | null>(null);

  const [adjustModal, setAdjustModal] = useState<{
    partner: AdminDropshipperPartner;
    amount: string;
    reason: string;
  } | null>(null);

  const rowIds = useMemo(() => items.map((i) => i.id), [items]);
  const selection = useTableSelection(rowIds);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    async function fetchPartners() {
      setLoading(true);
      setError("");
      try {
        const res = await listAdminDropshippingPartners({
          status: statusFilter === "all" ? null : statusFilter,
          q: queryText || undefined,
          page,
          pageSize: 20,
        });
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setPages(res.pages);
        setSelected((prev) =>
          prev ? (res.items.find((x) => x.id === prev.id) ?? prev) : null,
        );
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load partners.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void fetchPartners();
    return () => {
      active = false;
    };
  }, [canRead, page, queryText, statusFilter, refreshKey]);

  function reload() {
    setRefreshKey((k) => k + 1);
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  }

  async function handleApprove(partner: AdminDropshipperPartner) {
    setActionBusy(true);
    setError("");
    try {
      const updated = await approveAdminDropshippingPartner(partner.id);
      setSelected(updated);
      showToast(`Approved ${updated.shopName}.`);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approve failed.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleReactivate(partner: AdminDropshipperPartner) {
    setActionBusy(true);
    setError("");
    try {
      const updated = await reactivateAdminDropshippingPartner(partner.id);
      setSelected(updated);
      showToast(`Reactivated ${updated.shopName}.`);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reactivate failed.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleUnlockAutoForward(partner: AdminDropshipperPartner) {
    setActionBusy(true);
    setError("");
    try {
      const updated = await setAdminPartnerAutoForwardLock(partner.id, {
        locked: false,
        reason: "",
      });
      setSelected(updated);
      showToast(`Unlocked auto-forward for ${updated.shopName}.`);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to unlock auto-forward.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleReasonSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reasonModal) return;
    setActionBusy(true);
    setError("");
    try {
      const updated =
        reasonModal.mode === "reject"
          ? await rejectAdminDropshippingPartner(reasonModal.partner.id, reasonModal.reason.trim())
          : reasonModal.mode === "lock_auto_forward"
            ? await setAdminPartnerAutoForwardLock(reasonModal.partner.id, {
                locked: true,
                reason: reasonModal.reason.trim(),
              })
            : await suspendAdminDropshippingPartner(
                reasonModal.partner.id,
                reasonModal.reason.trim(),
              );
      setSelected(updated);
      setReasonModal(null);
      showToast(
        reasonModal.mode === "reject"
          ? `Rejected ${updated.shopName}.`
          : reasonModal.mode === "lock_auto_forward"
            ? `Locked auto-forward OFF for ${updated.shopName}.`
            : `Suspended ${updated.shopName}.`,
      );
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleAdjustSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustModal) return;
    const numeric = Number(adjustModal.amount);
    if (!Number.isInteger(numeric) || numeric === 0) {
      setError("Enter a non-zero whole taka amount (positive to credit, negative to debit).");
      return;
    }
    setActionBusy(true);
    setError("");
    try {
      const updated = await adjustAdminDropshipperWallet(adjustModal.partner.id, {
        amount: numeric,
        reason: adjustModal.reason.trim(),
      });
      setSelected(updated);
      setAdjustModal(null);
      showToast(`Adjusted wallet for ${updated.shopName} by ${numeric > 0 ? "+" : ""}${numeric} BDT.`);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Wallet adjustment failed.");
    } finally {
      setActionBusy(false);
    }
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-600">
        {tx("You do not have permission to view Dropshipping Partners.")}
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-4">
      <AdminPageHeader
        title={tx(heading.title)}
        description={tx(heading.description)}
      />

      {toast ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          {toast}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <StorefrontDiagnosticCard />

      {/* Filter Tabs & Search */}
      <div className="flex flex-col gap-3 rounded-xl border border-neutral-200/90 bg-white p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => navigateFilters(tab.value, queryText)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                statusFilter === tab.value
                  ? "bg-neutral-900 text-white shadow-xs"
                  : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200/70",
              )}
            >
              {tx(tab.label)}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigateFilters(statusFilter, search.trim());
          }}
          className="flex min-w-0 items-center gap-2"
        >
          <input
            type="search"
            value={search}
            onChange={(e) => setSearchDraft({ syncedFrom: queryText, value: e.target.value })}
            placeholder={tx("Search shop, phone, slug...")}
            className={cn(adminFieldClass, "min-w-0 flex-1 py-1.5 text-xs sm:w-56 sm:flex-none")}
          />
          <button type="submit" className={adminButtonClass.secondary}>
            {tx("Search")}
          </button>
        </form>
      </div>

      {/* Responsive Mobile Cards (<md) + Standardized Desktop Table (md+) */}
      <div className="overflow-hidden rounded-xl border border-neutral-200/90 bg-white shadow-xs">
        {/* Mobile Cards (<md) */}
        <div className="divide-y divide-neutral-100 md:hidden">
          {loading ? (
            <div className="px-4 py-10 text-center text-sm text-neutral-500">
              {tx("Loading partners...")}
            </div>
          ) : items.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-neutral-500">
              {tx("No dropshipper partners found.")}
            </div>
          ) : (
            items.map((partner) => (
              <div key={partner.id} className="space-y-2.5 p-3.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {partner.shopLogoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={partner.shopLogoUrl}
                        alt={partner.shopName}
                        className="h-9 w-9 shrink-0 rounded-lg border border-neutral-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 text-xs font-bold text-indigo-700">
                        {partner.shopName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <Link
                        href={`/admin/dropshipping/partners/${encodeURIComponent(partner.id)}`}
                        className="block truncate font-semibold text-neutral-900 hover:text-indigo-600"
                      >
                        {partner.shopName}
                      </Link>
                      <p className="truncate text-[11px] text-neutral-500">
                        {partner.userFullName} · {partner.shopPhone}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize",
                      STATUS_BADGE[partner.status],
                    )}
                  >
                    {partner.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={cn(
                      "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase",
                      TIER_BADGE[partner.tier],
                    )}
                  >
                    {partner.tier}
                  </span>
                  <NidOcrBadge partner={partner} />
                  {partner.storeSlug ? (
                    <>
                      <span
                        className={cn(
                          "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold",
                          partner.storePublished
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-amber-200 bg-amber-50 text-amber-800",
                        )}
                      >
                        {partner.storePublished ? tx("Live") : tx("Draft")}
                      </span>
                      <Link
                        href={`/s/${partner.storeSlug}`}
                        prefetch={false}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold text-indigo-600 hover:underline"
                      >
                        /s/{partner.storeSlug}
                        <MaterialIcon name="open_in_new" className="text-[12px]" />
                      </Link>
                    </>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-lg border border-neutral-100 bg-neutral-50/70 p-2 tabular-nums">
                  <div>
                    <p className="text-[10px] text-neutral-500">{tx("Wallet (Avail / Pend)")}</p>
                    <p className="font-semibold text-emerald-700">
                      {formatTaka(partner.availableBalance)}{" "}
                      <span className="font-normal text-neutral-500">
                        / {formatTaka(partner.pendingBalance)}
                      </span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-neutral-500">{tx("Del / Ret / RTO")}</p>
                    <p className="font-semibold text-neutral-800">
                      {partner.deliveredCount} / {partner.returnedCount} ·{" "}
                      {partner.rtoRate.toFixed(1)}%
                    </p>
                  </div>
                </div>

                <div className="flex justify-end gap-1.5">
                  <Link
                    href={`/admin/dropshipping/partners/${encodeURIComponent(partner.id)}`}
                    className={adminButtonClass.primary}
                  >
                    {tx("360° View")}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSelected(partner)}
                    className={adminButtonClass.secondary}
                  >
                    {tx("Quick Drawer")}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table (md+) */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[66rem] text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50/80 text-xs font-semibold text-neutral-600">
                <th className="w-10 px-3 py-2.5 text-center">#</th>
                <th className="w-10 px-2 py-2.5">
                  <SelectAllCheckbox
                    checked={selection.allSelected}
                    indeterminate={selection.someSelected}
                    onChange={selection.toggleAll}
                  />
                </th>
                <th className="px-3 py-2.5">{tx("Shop & Owner")}</th>
                <th className="px-3 py-2.5">{tx("Storefront")}</th>
                <th className="px-3 py-2.5">{tx("Phone")}</th>
                <th className="px-3 py-2.5">{tx("Tier & KYC")}</th>
                <th className="px-3 py-2.5 text-right">{tx("Del / Ret / RTO")}</th>
                <th className="px-3 py-2.5 text-right">{tx("Wallet (Avail / Pend)")}</th>
                <th className="px-3 py-2.5">{tx("Status")}</th>
                <th className="px-3 py-2.5 text-right">{tx("Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-sm text-neutral-500">
                    {tx("Loading partners...")}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-sm text-neutral-500">
                    {tx("No dropshipper partners found.")}
                  </td>
                </tr>
              ) : (
                items.map((partner, idx) => (
                  <tr
                    key={partner.id}
                    className="transition hover:bg-neutral-50/70"
                  >
                    <RowNumberCell index={idx} page={page} pageSize={20} />
                    <td className="px-2 py-2.5">
                      <RowSelectCheckbox
                        checked={selection.isSelected(partner.id)}
                        onChange={() => selection.toggleOne(partner.id)}
                        label={`Select ${partner.shopName}`}
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2.5">
                        {partner.shopLogoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={partner.shopLogoUrl}
                            alt={partner.shopName}
                            className="h-9 w-9 rounded-lg border border-neutral-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-indigo-200 bg-indigo-50 text-xs font-bold text-indigo-700">
                            {partner.shopName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <Link
                            href={`/admin/dropshipping/partners/${encodeURIComponent(partner.id)}`}
                            className="block truncate font-semibold text-neutral-900 hover:text-indigo-600 hover:underline"
                          >
                            {partner.shopName}
                          </Link>
                          <p className="truncate text-xs text-neutral-500">
                            {partner.userFullName}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-xs">
                      {partner.storeSlug ? (
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold",
                                partner.storePublished
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-amber-200 bg-amber-50 text-amber-800",
                              )}
                            >
                              {partner.storePublished ? tx("Live") : tx("Draft")}
                            </span>
                            <Link
                              href={`/s/${partner.storeSlug}`}
                              prefetch={false}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 font-mono font-semibold text-indigo-600 hover:underline"
                            >
                              /s/{partner.storeSlug}
                              <MaterialIcon name="open_in_new" className="text-[12px]" />
                            </Link>
                          </div>
                          {partner.storePublishedAt ? (
                            <p className="text-[10px] text-neutral-500">
                              {formatDhakaDateTime(partner.storePublishedAt)}
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-neutral-400">{tx("No store")}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-neutral-700">
                      {partner.shopPhone}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={cn(
                            "inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase",
                            TIER_BADGE[partner.tier],
                          )}
                        >
                          {partner.tier}
                        </span>
                        <NidOcrBadge partner={partner} />
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right text-xs tabular-nums">
                      <span className="font-semibold text-emerald-700">
                        {partner.deliveredCount}
                      </span>
                      {" / "}
                      <span className="font-semibold text-rose-700">
                        {partner.returnedCount}
                      </span>
                      {" · "}
                      <span
                        className={cn(
                          "font-semibold",
                          partner.rtoRate >= 25 ? "text-rose-600" : "text-neutral-600",
                        )}
                      >
                        RTO {partner.rtoRate.toFixed(1)}%
                      </span>
                      <div className="mt-0.5 flex flex-wrap items-center justify-end gap-1.5 text-[10px]">
                        <span
                          className={cn(
                            "font-medium",
                            partner.cancelRate >= 20 ? "text-rose-600" : "text-neutral-500",
                          )}
                        >
                          Cancel {partner.cancelRate.toFixed(1)}%
                        </span>
                        {partner.autoForwardEligible ? (
                          <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-700 ring-1 ring-emerald-200/80">
                            {tx("Auto-Transfer Eligible")}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right text-xs tabular-nums">
                      <p
                        className={cn(
                          "font-semibold",
                          partner.availableBalance < 0
                            ? "text-rose-600"
                            : "text-emerald-700",
                        )}
                      >
                        {formatTaka(partner.availableBalance)}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {tx("Pend:")} {formatTaka(partner.pendingBalance)}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize",
                          STATUS_BADGE[partner.status],
                        )}
                      >
                        {partner.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="flex justify-end gap-1.5">
                        <Link
                          href={`/admin/dropshipping/partners/${encodeURIComponent(partner.id)}`}
                          className={adminButtonClass.primary}
                        >
                          {tx("360° View")}
                        </Link>
                        <button
                          type="button"
                          onClick={() => setSelected(partner)}
                          className={adminButtonClass.secondary}
                        >
                          {tx("Quick Drawer")}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-neutral-100 px-4 py-2.5">
          <InventoryPager
            page={page}
            pages={pages}
            total={total}
            pageSize={20}
            onPage={(next) => setPage(next)}
          />
        </div>
      </div>

      {/* Partner Detail Drawer */}
      {selected ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
          onClick={() => setSelected(null)}
        >
          <div
            className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-neutral-200 bg-white px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-neutral-900">
                  {selected.shopName}
                </h2>
                <p className="text-xs text-neutral-500">
                  {selected.userFullName} {tx("· Applied")}{" "}
                  {selected.createdAt ? formatDhakaDateTime(selected.createdAt) : "—"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="space-y-5 p-5 text-sm">
              {/* Status & Wallet Cards */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-lg border border-neutral-200 p-3">
                  <p className="text-[11px] text-neutral-500">{tx("Available")}</p>
                  <p
                    className={cn(
                      "mt-0.5 text-base font-bold tabular-nums",
                      selected.availableBalance < 0 ? "text-rose-600" : "text-emerald-700",
                    )}
                  >
                    {formatTaka(selected.availableBalance)}
                  </p>
                </div>
                <div className="rounded-lg border border-neutral-200 p-3">
                  <p className="text-[11px] text-neutral-500">{tx("Pending (T+3)")}</p>
                  <p className="mt-0.5 text-base font-bold text-amber-700 tabular-nums">
                    {formatTaka(selected.pendingBalance)}
                  </p>
                </div>
                <div className="rounded-lg border border-neutral-200 p-3">
                  <p className="text-[11px] text-neutral-500">{tx("Locked Payout")}</p>
                  <p className="mt-0.5 text-base font-bold text-indigo-700 tabular-nums">
                    {formatTaka(selected.lockedWithdrawalBalance)}
                  </p>
                </div>
              </div>

              {/* Shop & Payout Info */}
              <div className="rounded-xl border border-neutral-200 p-4 space-y-2 text-xs">
                <p className="font-semibold text-neutral-900">{tx("Business & Payout Details")}</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-neutral-500">{tx("Shop Phone:")}</span>{" "}
                    <span className="font-medium text-neutral-900">{selected.shopPhone}</span>
                  </div>
                  <div>
                    <span className="text-neutral-500">{tx("Slug:")}</span>{" "}
                    <span className="font-mono text-neutral-900">/{selected.shopSlug}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-neutral-500">{tx("Address:")}</span>{" "}
                    <span className="text-neutral-900">{selected.shopAddress || "—"}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-neutral-500">{tx("Business Link:")}</span>{" "}
                    {selected.businessUrl ? (
                      <a
                        href={selected.businessUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-indigo-600 underline"
                      >
                        {selected.businessUrl}
                      </a>
                    ) : (
                      "—"
                    )}
                  </div>
                  <div>
                    <span className="text-neutral-500">{tx("Payout Method:")}</span>{" "}
                    <span className="font-semibold uppercase text-neutral-900">
                      {selected.payoutMethod}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500">{tx("Account No:")}</span>{" "}
                    <span className="font-mono font-semibold text-neutral-900">
                      {selected.payoutAccountNumber}
                    </span>
                  </div>
                  {selected.bankName ? (
                    <div className="col-span-2">
                      <span className="text-neutral-500">{tx("Bank:")}</span>{" "}
                      <span className="text-neutral-900">
                        {selected.bankName} ({selected.bankBranch || tx("Main")})
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* NID Documents (private short-lived signed URLs) */}
              <AdminNidViewer
                profileId={selected.id}
                nidNumber={selected.nidNumber}
                hasNidFront={selected.hasNidFront}
                hasNidBack={selected.hasNidBack}
                hasLegacyUnmigratedNid={selected.hasLegacyUnmigratedNid}
              />

              {/* Auto-Forward Order Routing Control */}
              <div className="rounded-xl border border-neutral-200 p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-neutral-900">
                    {tx("Auto-Forward Order Routing")}
                  </span>
                  {selected.autoForwardLocked ? (
                    <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      {tx("Locked OFF by Admin")}
                    </span>
                  ) : selected.autoForwardOrders ? (
                    <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                      {tx("Auto-Forward ON")}
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-700">
                      {tx("Auto-Forward OFF")}
                    </span>
                  )}
                </div>
                {selected.autoForwardLocked && selected.autoForwardLockReason ? (
                  <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-800">
                    <span className="font-semibold">{tx("Lock Reason:")}</span>{" "}
                    {selected.autoForwardLockReason}
                  </p>
                ) : null}
                {canWrite ? (
                  <div className="pt-1">
                    {selected.autoForwardLocked ? (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleUnlockAutoForward(selected)}
                        className={adminButtonClass.secondary}
                      >
                        {tx("Unlock Auto-Forward")}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          setReasonModal({
                            mode: "lock_auto_forward",
                            partner: selected,
                            reason: "",
                          })
                        }
                        className="inline-flex h-8 items-center justify-center rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                      >
                        {tx("Lock Auto-Forward OFF")}
                      </button>
                    )}
                  </div>
                ) : null}
              </div>

              {selected.rejectionReason ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                  <span className="font-semibold">{tx("Note / Reason:")}</span> {selected.rejectionReason}
                </div>
              ) : null}

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-4">
                {canWrite && selected.status === "pending" ? (
                  <>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleApprove(selected)}
                      className={adminButtonClass.primary}
                    >
                      {tx("Approve Partner")}
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() =>
                        setReasonModal({ mode: "reject", partner: selected, reason: "" })
                      }
                      className={"inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50"}
                    >
                      {tx("Reject")}
                    </button>
                  </>
                ) : null}
                {canWrite && selected.status === "approved" ? (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      setReasonModal({ mode: "suspend", partner: selected, reason: "" })
                    }
                    className={"inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50"}
                  >
                    {tx("Suspend Partner")}
                  </button>
                ) : null}
                {canWrite &&
                (selected.status === "suspended" || selected.status === "rejected") ? (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleReactivate(selected)}
                    className={adminButtonClass.primary}
                  >
                    {tx("Reactivate Partner")}
                  </button>
                ) : null}
                {isSuperadmin ? (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      setAdjustModal({ partner: selected, amount: "", reason: "" })
                    }
                    className={adminButtonClass.secondary}
                  >
                    <MaterialIcon name="account_balance_wallet" className="text-[16px]" />
                    {tx("Adjust Wallet")}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Reject / Suspend / Auto-Forward Lock Modal */}
      {reasonModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleReasonSubmit}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-bold text-neutral-900">
              {reasonModal.mode === "reject"
                ? tx("Reject KYC Application")
                : reasonModal.mode === "lock_auto_forward"
                  ? tx("Lock Auto-Forward OFF")
                  : tx("Suspend Partner")}
            </h3>
            <p className="text-xs text-neutral-600">
              {tx("Shop:")} <span className="font-semibold">{reasonModal.partner.shopName}</span>
            </p>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                {tx("Reason")}{" "}
                {reasonModal.mode === "reject" || reasonModal.mode === "lock_auto_forward"
                  ? "*"
                  : tx("(optional)")}
              </label>
              <textarea
                rows={3}
                required={
                  reasonModal.mode === "reject" || reasonModal.mode === "lock_auto_forward"
                }
                minLength={
                  reasonModal.mode === "reject" || reasonModal.mode === "lock_auto_forward" ? 3 : 0
                }
                value={reasonModal.reason}
                onChange={(e) =>
                  setReasonModal({ ...reasonModal, reason: e.target.value })
                }
                className={adminFieldClass}
                placeholder={tx("Explain the reason clearly...")}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReasonModal(null)}
                className={adminButtonClass.secondary}
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className={"inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50"}
              >
                {actionBusy ? tx("Saving...") : tx("Confirm")}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Superadmin Wallet Adjust Modal */}
      {adjustModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleAdjustSubmit}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-bold text-neutral-900">
              {tx("Superadmin Wallet Adjustment")}
            </h3>
            <p className="text-xs text-neutral-600">
              {tx("Partner:")} <span className="font-semibold">{adjustModal.partner.shopName}</span> {tx("· Current Available:")}{" "}
              <span className="font-semibold">
                {formatTaka(adjustModal.partner.availableBalance)}
              </span>
            </p>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                {tx("Amount in BDT (positive to credit, negative to debit) *")}
              </label>
              <input
                type="number"
                required
                value={adjustModal.amount}
                onChange={(e) =>
                  setAdjustModal({ ...adjustModal, amount: e.target.value })
                }
                className={adminFieldClass}
                placeholder={tx("e.g. 500 or -200")}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                {tx("Audit Reason *")}
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={adjustModal.reason}
                onChange={(e) =>
                  setAdjustModal({ ...adjustModal, reason: e.target.value })
                }
                className={adminFieldClass}
                placeholder={tx("e.g. Manual compensation for courier error")}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAdjustModal(null)}
                className={adminButtonClass.secondary}
              >
                {tx("Cancel")}
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className={adminButtonClass.primary}
              >
                {actionBusy ? tx("Applying...") : tx("Apply Adjustment")}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export default function AdminDropshippingPartnersPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">
          Loading...
        </div>
      }
    >
      <AdminDropshippingPartnersInner />
    </Suspense>
  );
}
