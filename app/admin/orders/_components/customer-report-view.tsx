"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ComponentType, type FormEvent } from "react";
import {
  Ban,
  CalendarRange,
  CheckCircle2,
  CircleDollarSign,
  Globe,
  Package,
  Percent,
  RefreshCw,
  Search,
  Store,
} from "lucide-react";

import {
  COURIER_NOT_CONFIGURED_MESSAGE,
  CUSTOMER_REPORT_STATUSES,
  courierCheckIsUnconfigured,
  customerReportPhoneError,
  formatSuccessRate,
  isCustomerReportStatus,
  type CourierCheck,
  type CourierProviderRow,
  type CustomerReport,
} from "@/lib/admin/customer-report";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import { isOrderOrigin, normalizeBdPhone } from "@/lib/admin/orders-desk";
import { getCustomerReport, refreshCustomerCourierCheck } from "@/lib/mart-api/customer-report";
import { MartApiError } from "@/lib/mart-api/products";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import {
  ADMIN_ORDER_STATUS_LABEL,
  AdminEmpty,
  AdminPageHeader,
  FieldError,
  OrderStatusBadge,
  adminButtonClass,
  adminFieldClass,
} from "../../_components/admin-ui";
import { OriginBadge } from "./order-badges";
import { RiskBadge } from "./customer-risk-badge";
import { useI18n } from "@/lib/i18n/provider";

type LoadState = {
  phone: string;
  report: CustomerReport | null;
  error: string | null;
};

function messageOf(reason: unknown, fallback: string) {
  return reason instanceof MartApiError ? reason.message : fallback;
}

export function CustomerReportView() {
  const { tx } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const urlPhone = params.get("phone") ?? "";
  const [draft, setDraft] = useState(urlPhone);
  const [seenUrl, setSeenUrl] = useState(urlPhone);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);

  if (urlPhone !== seenUrl) {
    setSeenUrl(urlPhone);
    setDraft(urlPhone);
    setFieldError(null);
    setCheckError(null);
  }

  const normalized = normalizeBdPhone(urlPhone);
  const urlError = urlPhone.trim() ? customerReportPhoneError(urlPhone) : null;

  useEffect(() => {
    if (!normalized) return;
    let cancelled = false;
    void getCustomerReport(normalized)
      .then(async (report) => {
        if (cancelled) return;
        setLoaded({ phone: normalized, report, error: null });
        // Automatically fetch live Steadfast/courier history on first visit when enabled and not cached yet.
        const shouldAutoCheck =
          report.courierCheck.enabled &&
          !courierCheckIsUnconfigured(report.courierCheck) &&
          report.courierCheck.checkedAt === null;
        if (shouldAutoCheck) {
          setChecking(true);
          setCheckError(null);
          try {
            const fresh = await refreshCustomerCourierCheck(normalized);
            if (!cancelled) {
              setLoaded((current) => {
                if (!current?.report || current.phone !== normalized) return current;
                return { ...current, report: { ...current.report, courierCheck: fresh } };
              });
            }
          } catch (reason: unknown) {
            if (!cancelled) {
              setCheckError(
                messageOf(reason, "Could not fetch live courier history right now."),
              );
            }
          } finally {
            if (!cancelled) setChecking(false);
          }
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setLoaded({
            phone: normalized,
            report: null,
            error: messageOf(reason, "Could not load this customer report. The API may not be deployed yet."),
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [normalized]);

  function search(event: FormEvent) {
    event.preventDefault();
    const error = customerReportPhoneError(draft);
    setFieldError(error);
    if (error) return;
    const phone = normalizeBdPhone(draft);
    if (!phone) return;
    const next = `/admin/orders/customer-report?phone=${encodeURIComponent(phone)}`;
    if (phone === normalized) {
      setLoaded(null);
      void getCustomerReport(phone)
        .then((report) => setLoaded({ phone, report, error: null }))
        .catch((reason: unknown) => {
          setLoaded({
            phone,
            report: null,
            error: messageOf(reason, "Could not load this customer report. The API may not be deployed yet."),
          });
        });
      return;
    }
    router.replace(next, { scroll: false });
  }

  const report = loaded?.phone === normalized ? loaded.report : null;
  const loadError = loaded?.phone === normalized ? loaded.error : null;
  const waiting = Boolean(normalized) && loaded?.phone !== normalized;

  async function checkAgain() {
    if (!normalized || checking) return;
    setChecking(true);
    setCheckError(null);
    try {
      const next = await refreshCustomerCourierCheck(normalized);
      setLoaded((current) => {
        if (!current?.report || current.phone !== normalized) return current;
        return { ...current, report: { ...current.report, courierCheck: next } };
      });
    } catch (reason) {
      setCheckError(messageOf(reason, "Could not refresh the courier check. The API may not be deployed yet."));
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="min-w-0 space-y-4 pb-10">
      <AdminPageHeader
        title={tx("Customer Report")}
        description={tx("Orders and courier history for one Bangladesh mobile. The link keeps ?phone= so other staff can open the same report. No storefront tracking is sent.")}
      />

      <form onSubmit={search} className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-5">
        <label htmlFor="customer-report-phone" className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {tx("Phone")}
        </label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <input
            id="customer-report-phone"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              if (fieldError) setFieldError(null);
            }}
            inputMode="tel"
            autoComplete="tel"
            placeholder="01712345678"
            aria-invalid={Boolean(fieldError || urlError)}
            className={cn(adminFieldClass, "sm:max-w-xs")}
          />
          <button type="submit" className={cn(adminButtonClass.primary, "w-full sm:w-auto")}>
            <Search className="h-4 w-4" />
            {tx("Search")}
          </button>
        </div>
        <FieldError message={fieldError || (draft.trim() === urlPhone.trim() ? urlError || undefined : undefined)} />
        <p className="mt-2 text-[11px] font-medium text-slate-500">
          {tx("11 digits, starting with 013–019. +880 and Bangla digits are accepted.")}
        </p>
      </form>

      {loadError ? (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {loadError}
        </p>
      ) : null}

      {waiting ? (
        <div className="flex h-40 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm" aria-busy="true">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" />
        </div>
      ) : null}

      {!normalized && !urlError ? (
        <section className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <AdminEmpty title={tx("Search a customer")} detail="Enter a mobile number to see past orders, the success rate, and courier history." />
        </section>
      ) : null}

      {report ? (
        <>
          <section className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:px-5">
            <p className="text-sm font-semibold text-slate-900">{report.customer?.name || tx("No saved account")}</p>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              {report.phone}
              {report.customer?.email ? ` · ${report.customer.email}` : ""}
            </p>
          </section>

          <SummaryGrid report={report} />
          <StatusBreakdown report={report} />
          <OrdersTable report={report} />
          <CourierHistory
            check={report.courierCheck}
            checking={checking}
            error={checkError}
            onCheckAgain={() => void checkAgain()}
          />
        </>
      ) : null}
    </div>
  );
}

function SummaryGrid({ report }: { report: CustomerReport }) {
  const { tx } = useI18n();
  const { summary } = report;
  const cancelledOrReturned = summary.cancelledCount + summary.returnedCount;
  const cards = [
    { label: "Total orders", value: String(summary.totalOrders), hint: "Every status", icon: Package, tone: "indigo" as const },
    { label: "Delivered", value: String(summary.deliveredCount), hint: "Completed", icon: CheckCircle2, tone: "emerald" as const },
    {
      label: "Cancelled or returned",
      value: String(cancelledOrReturned),
      hint: `${summary.cancelledCount} cancelled · ${summary.returnedCount} returned`,
      icon: Ban,
      tone: "rose" as const,
    },
    { label: "Success rate", value: formatSuccessRate(summary.successRate), hint: "From the report", icon: Percent, tone: "sky" as const },
    { label: "Total spent", value: formatTaka(summary.totalSpent), hint: "As returned by the API", icon: CircleDollarSign, tone: "violet" as const },
    {
      label: "Online vs offline",
      value: `${summary.onlineCount} / ${summary.offlineCount}`,
      hint: "Online / offline",
      icon: summary.onlineCount >= summary.offlineCount ? Globe : Store,
      tone: "amber" as const,
    },
    { label: "First order", value: formatDhakaDateTime(summary.firstOrderAt), hint: "Asia/Dhaka", icon: CalendarRange, tone: "slate" as const },
    { label: "Last order", value: formatDhakaDateTime(summary.lastOrderAt), hint: "Asia/Dhaka", icon: CalendarRange, tone: "blue" as const },
  ];
  return (
    <section aria-label={tx("Customer summary")} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((card) => (
        <Kpi key={card.label} {...card} />
      ))}
    </section>
  );
}

function Kpi({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  icon: ComponentType<{ className?: string }>;
  tone: "indigo" | "violet" | "emerald" | "amber" | "sky" | "blue" | "rose" | "slate";
}) {
  const toneStyles = {
    indigo: "bg-indigo-50 text-indigo-600 ring-indigo-100",
    violet: "bg-violet-50 text-violet-600 ring-violet-100",
    emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    amber: "bg-amber-50 text-amber-600 ring-amber-100",
    sky: "bg-sky-50 text-sky-600 ring-sky-100",
    blue: "bg-blue-50 text-blue-600 ring-blue-100",
    rose: "bg-rose-50 text-rose-600 ring-rose-100",
    slate: "bg-slate-100 text-slate-600 ring-slate-200",
  };
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</h2>
        <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset", toneStyles[tone])}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 break-words text-base font-semibold tabular-nums leading-snug tracking-tight text-slate-900 sm:text-xl">{value}</p>
      <p className="mt-0.5 text-[11px] font-medium text-slate-500">{hint}</p>
    </article>
  );
}

function StatusBreakdown({ report }: { report: CustomerReport }) {
  const { tx } = useI18n();
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-5">
      <h2 className="text-sm font-semibold text-slate-900">{tx("Status breakdown")}</h2>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {CUSTOMER_REPORT_STATUSES.map((status) => (
          <li key={status} className="rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-slate-100">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx(ADMIN_ORDER_STATUS_LABEL[status])}
            </p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">{report.summary.byStatus[status]}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function OrdersTable({ report }: { report: CustomerReport }) {
  const { tx } = useI18n();
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      <div className="border-b border-slate-100 px-4 py-3 sm:px-5">
        <h2 className="text-sm font-semibold text-slate-900">{tx("Orders")}</h2>
      </div>
      {report.orders.length === 0 ? (
        <AdminEmpty title={tx("No orders for this number")} detail="A later order with this phone will show up here." />
      ) : (
        <>
          <ul className="divide-y divide-slate-100 md:hidden">
            {report.orders.map((order) => (
              <li key={order.id} className="space-y-2 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/admin/orders/${order.id}`} className="text-sm font-semibold text-indigo-700 hover:text-indigo-900">
                    {order.number}
                  </Link>
                  <span className="text-sm font-semibold tabular-nums text-slate-900">{formatTaka(order.total)}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isCustomerReportStatus(order.status) ? <OrderStatusBadge status={order.status} /> : (
                    <span className="text-xs font-medium text-slate-600">{order.status || "—"}</span>
                  )}
                  {isOrderOrigin(order.origin) ? <OriginBadge origin={order.origin} /> : (
                    <span className="text-xs font-medium text-slate-600">{order.origin || "—"}</span>
                  )}
                </div>
                <p className="text-[11px] font-medium text-slate-500">
                  {formatDhakaDateTime(order.createdAt)}
                  {order.trackingNumber ? ` · ${order.trackingNumber}` : ""}
                </p>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/40 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">{tx("Order")}</th>
                  <th className="px-4 py-2.5 font-semibold">{tx("Status")}</th>
                  <th className="px-4 py-2.5 font-semibold">{tx("Origin")}</th>
                  <th className="px-4 py-2.5 font-semibold">{tx("Placed")}</th>
                  <th className="px-4 py-2.5 font-semibold">{tx("Tracking")}</th>
                  <th className="px-4 py-2.5 text-right font-semibold">{tx("Total")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.orders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <Link href={`/admin/orders/${order.id}`} className="font-medium text-slate-900 hover:text-indigo-700">
                        {order.number}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      {isCustomerReportStatus(order.status) ? <OrderStatusBadge status={order.status} /> : order.status || "—"}
                    </td>
                    <td className="px-4 py-3">
                      {isOrderOrigin(order.origin) ? <OriginBadge origin={order.origin} /> : order.origin || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-500">{formatDhakaDateTime(order.createdAt)}</td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-600">{order.trackingNumber || "—"}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">{formatTaka(order.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function CourierHistory({
  check,
  checking,
  error,
  onCheckAgain,
}: {
  check: CourierCheck;
  checking: boolean;
  error: string | null;
  onCheckAgain: () => void;
}) {
  const { tx } = useI18n();
  const unconfigured = courierCheckIsUnconfigured(check);
  return (
    <section
      id="courier-history"
      aria-busy={checking}
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{tx("Courier history")}</h2>
          <p className="mt-1 text-[11px] font-medium text-slate-500">
            {check.checkedAt ? `Last checked ${formatDhakaDateTime(check.checkedAt)}` : tx("No courier check stored yet")}
          </p>
        </div>
        <button
          type="button"
          onClick={onCheckAgain}
          disabled={checking || !check.enabled}
          title={!check.enabled ? "Enable COURIER_CHECK_ENABLED=true on the backend server first" : undefined}
          className={cn(adminButtonClass.secondary, "w-full sm:w-auto")}
        >
          <RefreshCw className={cn("h-4 w-4", checking && "animate-spin")} />
          {checking ? tx("Checking…") : check.checkedAt ? tx("Check again") : tx("Check live now")}
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
          {error}
        </p>
      ) : null}

      {unconfigured ? (
        <p className="mt-4 text-sm font-medium leading-relaxed text-slate-700">{COURIER_NOT_CONFIGURED_MESSAGE}</p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{tx("Combined success")}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{formatSuccessRate(check.totals.successRate)}</p>
            </div>
            <RiskBadge level={check.riskLevel} />
            <p className="text-xs font-medium text-slate-500">
              {check.totals.totalParcels} {tx("parcels ·")} {check.totals.delivered} {tx("delivered ·")} {check.totals.returnedOrCancelled} {tx("returned or cancelled")}
            </p>
          </div>
          {!check.enabled ? (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2.5 text-xs font-medium leading-relaxed text-amber-900 ring-1 ring-amber-200">
              {tx("Live courier API check is currently turned off on the server (")}<code className="rounded bg-amber-100 px-1 py-0.5 font-mono">{tx("COURIER_CHECK_ENABLED=false")}</code>{tx("). Set")}{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">{tx("COURIER_CHECK_ENABLED=true")}</code> {tx("in the backend environment and restart the API to fetch live Steadfast parcel history.")}
            </p>
          ) : check.stale ? (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 ring-1 ring-amber-200">
              {checking
                ? tx("Fetching fresh courier history from configured providers…")
                : tx("This courier check is out of date. Check again for a fresh result.")}
            </p>
          ) : null}
          <ul className="mt-4 space-y-2">
            {check.providers.map((provider) => (
              <ProviderRow key={provider.provider} row={provider} enabled={check.enabled} checking={checking} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function ProviderRow({
  row,
  enabled,
  checking,
}: {
  row: CourierProviderRow;
  enabled: boolean;
  checking: boolean;
}) {
  const { tx } = useI18n();
  const isUncached = row.status === "error" && row.errorMessage === "No cached result";
  return (
    <li className="rounded-lg border border-slate-200 px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold capitalize text-slate-900">{row.provider}</p>
        {isUncached ? (
          <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
            {checking ? tx("Checking…") : enabled ? tx("Not checked yet") : tx("Disabled")}
          </span>
        ) : (
          <ProviderStatus status={row.status} />
        )}
      </div>
      {row.status === "not_configured" ? (
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{COURIER_NOT_CONFIGURED_MESSAGE}</p>
      ) : (
        <p className="mt-1.5 text-xs font-medium text-slate-500">
          {row.totalParcels} {tx("parcels ·")} {row.delivered} {tx("delivered ·")} {row.returnedOrCancelled} {tx("returned or cancelled ·")} {formatSuccessRate(row.successRate)}
        </p>
      )}
      {isUncached ? (
        <p className="mt-1 text-xs font-medium text-slate-500">
          {checking
            ? tx("Requesting live parcel history from Steadfast…")
            : enabled
              ? tx("Click “Check live now” to fetch parcel history from this courier.")
              : tx("Enable COURIER_CHECK_ENABLED=true on the backend to query this courier.")}
        </p>
      ) : row.status === "error" ? (
        <p className="mt-1 text-sm font-medium text-rose-700">{row.errorMessage || tx("This courier check failed.")}</p>
      ) : null}
      {row.status === "unverified" ? (
        <p className="mt-1 text-xs font-medium text-amber-800">{tx("This provider did not confirm the result.")}</p>
      ) : null}
    </li>
  );
}

function ProviderStatus({ status }: { status: CourierProviderRow["status"] }) {
  const label = {
    not_configured: "Not configured",
    ok: "OK",
    error: "Error",
    unverified: "Unverified",
  }[status];
  const tone = {
    not_configured: "bg-slate-100 text-slate-600 ring-slate-200",
    ok: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    error: "bg-rose-50 text-rose-800 ring-rose-200",
    unverified: "bg-amber-50 text-amber-900 ring-amber-200",
  }[status];
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset", tone)}>{label}</span>;
}
