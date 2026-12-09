"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Ban,
  CalendarRange,
  Check,
  CheckCircle2,
  CircleDollarSign,
  Copy,
  ExternalLink,
  Globe,
  MessageCircle,
  Package,
  Percent,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Store,
  UserCheck,
  UserX,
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

function formatWholeOrDecimalPercent(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  return Number.isInteger(value) ? `${value}%` : `${value.toFixed(1)}%`;
}

function buildWhatsAppHref(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  const intl = digits.startsWith("880") ? digits : digits.startsWith("0") ? `88${digits}` : digits;
  return `https://wa.me/${intl}`;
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
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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
              setCheckError(messageOf(reason, "Could not fetch live courier history right now."));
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

  function copyValue(key: string, value: string) {
    if (!value || typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(value).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
    });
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
        title={tx("Customer Report & Fraud Check")}
        description={tx("Combined Implesia Mart order history and live Steadfast courier delivery ratio for one Bangladesh mobile number.")}
      />

      <form onSubmit={search} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <div className="flex-1 sm:max-w-sm">
            <label htmlFor="customer-report-phone" className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("Customer Mobile")}
            </label>
            <input
              id="customer-report-phone"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                if (fieldError) setFieldError(null);
              }}
              inputMode="tel"
              autoComplete="tel"
              placeholder="01701577158"
              aria-invalid={Boolean(fieldError || urlError)}
              className={cn(adminFieldClass, "mt-1 font-mono")}
            />
          </div>
          <button type="submit" className={cn(adminButtonClass.primary, "w-full sm:w-auto")}>
            <Search className="h-4 w-4" />
            {tx("Check Customer")}
          </button>
          {report ? (
            <button
              type="button"
              onClick={() => void checkAgain()}
              disabled={checking || !report.courierCheck.enabled}
              title={!report.courierCheck.enabled ? "Enable COURIER_CHECK_ENABLED=true on the backend server first" : undefined}
              className={cn(adminButtonClass.secondary, "w-full sm:w-auto")}
            >
              <RefreshCw className={cn("h-4 w-4", checking && "animate-spin")} />
              {checking ? tx("Checking live…") : report.courierCheck.checkedAt ? tx("Refresh Steadfast") : tx("Check live now")}
            </button>
          ) : null}
        </div>
        <FieldError message={fieldError || (draft.trim() === urlPhone.trim() ? urlError || undefined : undefined)} />
        <p className="mt-1.5 text-[11px] font-medium text-slate-500">
          {tx("11 digits starting with 013–019. +880 and Bangla digits are accepted.")}
        </p>
      </form>

      {loadError ? (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {loadError}
        </p>
      ) : null}

      {waiting ? (
        <div className="flex h-44 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm" aria-busy="true">
          <div className="flex items-center gap-2.5 text-sm font-medium text-slate-500">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" />
            <span>{tx("Loading customer intelligence…")}</span>
          </div>
        </div>
      ) : null}

      {!normalized && !urlError ? (
        <section className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <AdminEmpty
            title={tx("Search a customer")}
            detail="Enter a mobile number to see Implesia Mart past orders alongside live Steadfast delivery ratio and fraud reports."
          />
        </section>
      ) : null}

      {report ? (
        <>
          <CustomerProfileBar report={report} copiedKey={copiedKey} onCopy={copyValue} />

          {/* Main 2-column Intelligence Grid: Steadfast Fraud & Delivery Gauge + Implesia DB Summary */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="xl:col-span-5">
              <SteadfastIntelligenceCard
                phone={report.phone}
                check={report.courierCheck}
                checking={checking}
                error={checkError}
                onCheckAgain={() => void checkAgain()}
              />
            </div>
            <div className="xl:col-span-7">
              <ImplesiaDbSummaryCard report={report} />
            </div>
          </div>

          <OtherCouriersStrip check={report.courierCheck} checking={checking} />
          <OrdersTable report={report} copiedKey={copiedKey} onCopy={copyValue} />
        </>
      ) : null}
    </div>
  );
}

function CustomerProfileBar({
  report,
  copiedKey,
  onCopy,
}: {
  report: CustomerReport;
  copiedKey: string | null;
  onCopy: (key: string, value: string) => void;
}) {
  const { tx } = useI18n();
  const waHref = buildWhatsAppHref(report.phone);
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-1 ring-inset",
            report.customer
              ? "bg-indigo-50 text-indigo-600 ring-indigo-200"
              : "bg-slate-100 text-slate-500 ring-slate-200",
          )}
        >
          {report.customer ? <UserCheck className="h-5 w-5" /> : <UserX className="h-5 w-5" />}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-semibold text-slate-900">
              {report.customer?.name || tx("Guest Customer (No saved account)")}
            </h2>
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                report.customer
                  ? "bg-indigo-50 text-indigo-700 ring-indigo-200"
                  : "bg-slate-100 text-slate-600 ring-slate-200",
              )}
            >
              {report.customer ? tx("Registered") : tx("Guest")}
            </span>
            <RiskBadge level={report.courierCheck.riskLevel} />
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-500">
            <span className="font-mono font-semibold text-slate-700">{report.phone}</span>
            {report.customer?.email ? <span>· {report.customer.email}</span> : null}
            <span>
              · {report.summary.totalOrders} {tx(report.summary.totalOrders === 1 ? "Implesia order" : "Implesia orders")}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onCopy("phone", report.phone)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          {copiedKey === "phone" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-slate-400" />}
          {copiedKey === "phone" ? tx("Copied") : tx("Copy")}
        </button>
        <a
          href={`tel:${report.phone}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <Phone className="h-3.5 w-3.5 text-indigo-600" />
          {tx("Call")}
        </a>
        {waHref ? (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100/70"
          >
            <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
            WhatsApp
          </a>
        ) : null}
      </div>
    </section>
  );
}

/**
 * Dynamic semi-circle arc gauge inspired by Steadfast's Customer Fraud Check card.
 * Green arc = delivered %, Red arc = cancelled %, light slate = remaining track.
 */
function DeliveryRatioGauge({
  deliveredPct,
  cancelledPct,
}: {
  deliveredPct: number;
  cancelledPct: number;
}) {
  const clampedDelivered = Math.max(0, Math.min(100, deliveredPct));
  const clampedCancelled = Math.max(0, Math.min(100 - clampedDelivered, cancelledPct));
  const radius = 58;
  const cx = 74;
  const cy = 72;
  const arcLength = Math.PI * radius; // semi-circle circumference

  const deliveredLen = (clampedDelivered / 100) * arcLength;
  const cancelledLen = (clampedCancelled / 100) * arcLength;
  // Leave a tiny crisp gap between green and red arcs when both are visible
  const gap = clampedDelivered > 0 && clampedCancelled > 0 ? 3 : 0;
  const greenDash = Math.max(0, deliveredLen - gap / 2);
  const redDash = Math.max(0, cancelledLen - gap / 2);
  const redOffset = -(deliveredLen + gap / 2);

  return (
    <div className="relative flex w-[148px] shrink-0 flex-col items-center">
      <svg viewBox="0 0 148 86" className="h-[86px] w-[148px] overflow-visible" role="img" aria-label={`${clampedDelivered}% delivered, ${clampedCancelled}% cancelled`}>
        {/* Track */}
        <path
          d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="12"
          strokeLinecap="round"
        />
        {/* Delivered arc (Emerald) */}
        {greenDash > 0 ? (
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke="#10b981"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={`${greenDash} ${arcLength}`}
            strokeDashoffset="0"
          />
        ) : null}
        {/* Cancelled arc (Red) */}
        {redDash > 0 ? (
          <path
            d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
            fill="none"
            stroke="#ef4444"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={`${redDash} ${arcLength}`}
            strokeDashoffset={redOffset}
          />
        ) : null}
      </svg>
      <div className="-mt-11 text-center">
        <p className="text-2xl font-bold tabular-nums leading-none tracking-tight text-slate-900">
          {formatWholeOrDecimalPercent(clampedDelivered)}
        </p>
        <p className="mt-1 text-[11px] font-medium text-slate-500">Delivered</p>
      </div>
    </div>
  );
}

function SteadfastIntelligenceCard({
  phone,
  check,
  checking,
  error,
  onCheckAgain,
}: {
  phone: string;
  check: CourierCheck;
  checking: boolean;
  error: string | null;
  onCheckAgain: () => void;
}) {
  const { tx } = useI18n();
  const unconfigured = courierCheckIsUnconfigured(check);
  const sf = check.providers.find((p) => p.provider.toLowerCase() === "steadfast");
  const isUncached = sf?.status === "error" && sf.errorMessage === "No cached result";

  // Derive gauge ratios from Steadfast's ratio fields OR fallback to counts/successRate
  const hasCounts = sf != null && sf.totalParcels > 0 && (sf.delivered > 0 || sf.returnedOrCancelled > 0);
  const deliveredPct =
    sf?.deliveryRatio != null
      ? sf.deliveryRatio
      : sf?.successRate != null
        ? Math.round(sf.successRate * 10) / 10
        : null;
  const cancelledPct =
    sf?.cancellationRatio != null
      ? sf.cancellationRatio
      : hasCounts && sf
        ? Math.round((sf.returnedOrCancelled / Math.max(1, sf.delivered + sf.returnedOrCancelled)) * 1000) / 10
        : deliveredPct != null
          ? Math.max(0, Math.round((100 - deliveredPct) * 10) / 10)
          : null;

  const volumeDisplay =
    sf?.volumeRange || (hasCounts && sf ? String(sf.totalParcels) : sf?.status === "ok" ? "0" : "—");
  const fraudCount = sf?.fraudReportsCount ?? 0;
  const hasFraudFlags = fraudCount > 0 || (sf?.fraudCategories?.length ?? 0) > 0 || (sf?.fraudKeywords?.length ?? 0) > 0;

  return (
    <section
      id="courier-history"
      aria-busy={checking}
      className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            <h2 className="text-sm font-semibold text-slate-900">{tx("Steadfast Courier Check")}</h2>
            {sf && sf.status !== "not_configured" && !isUncached ? <ProviderStatus status={sf.status} /> : null}
          </div>
          <p className="mt-0.5 text-[11px] font-medium text-slate-500">
            {check.checkedAt
              ? `${tx("Updated")} ${formatDhakaDateTime(check.checkedAt)}`
              : tx("No live check cached yet")}
          </p>
        </div>
        <button
          type="button"
          onClick={onCheckAgain}
          disabled={checking || !check.enabled}
          title={!check.enabled ? "Enable COURIER_CHECK_ENABLED=true on the backend server first" : undefined}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", checking && "animate-spin")} />
          {checking ? tx("Checking…") : tx("Check")}
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </p>
      ) : null}

      {unconfigured ? (
        <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
          <ShieldAlert className="h-7 w-7 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-700">{COURIER_NOT_CONFIGURED_MESSAGE}</p>
        </div>
      ) : !sf || sf.status === "not_configured" ? (
        <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
          <p className="text-sm font-medium text-slate-600">{tx("Steadfast API is not configured.")}</p>
        </div>
      ) : isUncached ? (
        <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-amber-200/80 bg-amber-50/50 p-6 text-center">
          <RefreshCw className={cn("h-6 w-6 text-amber-600", checking && "animate-spin")} />
          <p className="mt-2 text-sm font-semibold text-amber-900">
            {checking ? tx("Fetching live Steadfast data…") : tx("Not checked on Steadfast yet")}
          </p>
          <p className="mt-1 text-xs text-amber-800/80">
            {check.enabled
              ? tx("Click Check to fetch live delivery ratio & fraud reports for ") + phone
              : tx("Enable COURIER_CHECK_ENABLED=true on the backend server.")}
          </p>
        </div>
      ) : sf.status === "error" ? (
        <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/60 p-6 text-center">
          <AlertTriangle className="h-6 w-6 text-rose-600" />
          <p className="mt-2 text-sm font-semibold text-rose-800">{sf.errorMessage || tx("Steadfast check failed")}</p>
          <button
            type="button"
            onClick={onCheckAgain}
            disabled={checking || !check.enabled}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", checking && "animate-spin")} />
            {tx("Retry live check")}
          </button>
        </div>
      ) : (
        <div className="mt-4 flex flex-1 flex-col justify-between gap-4">
          {/* Steadfast-style Gauge + Breakdown Row */}
          <div className="flex flex-wrap items-center justify-around gap-4 rounded-xl border border-slate-100 bg-slate-50/40 px-4 py-4">
            <DeliveryRatioGauge
              deliveredPct={deliveredPct ?? 0}
              cancelledPct={cancelledPct ?? 0}
            />
            <div className="space-y-2.5">
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-bold tabular-nums text-emerald-600">
                  {formatWholeOrDecimalPercent(deliveredPct)}
                </span>
                <span className="text-sm font-medium text-slate-600">{tx("Delivered")}</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-bold tabular-nums text-rose-500">
                  {formatWholeOrDecimalPercent(cancelledPct)}
                </span>
                <span className="text-sm font-medium text-slate-600">{tx("Cancelled")}</span>
              </div>
              {hasCounts ? (
                <p className="text-[11px] font-medium text-slate-500">
                  {sf.delivered} delivered · {sf.returnedOrCancelled} cancelled
                </p>
              ) : null}
            </div>
          </div>

          {/* Bottom 2 Tiles matching Steadfast UI: PARCEL VOLUME & MERCHANT REPORTS */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 px-3.5 py-3">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                <Package className="h-3.5 w-3.5 text-emerald-600" />
                <span>{tx("Parcel Volume")}</span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums tracking-tight text-slate-900">
                  {volumeDisplay}
                </span>
                {sf.volumeBand ? (
                  <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold capitalize text-emerald-800 ring-1 ring-emerald-200/70">
                    {sf.volumeBand}
                  </span>
                ) : null}
              </div>
            </div>

            <div
              className={cn(
                "rounded-xl border px-3.5 py-3",
                hasFraudFlags
                  ? "border-rose-200 bg-rose-50/70"
                  : "border-slate-200/80 bg-slate-50/80",
              )}
            >
              <div
                className={cn(
                  "flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider",
                  hasFraudFlags ? "text-rose-700" : "text-slate-600",
                )}
              >
                {hasFraudFlags ? (
                  <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5 text-slate-500" />
                )}
                <span>{tx("Merchant Reports")}</span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span
                  className={cn(
                    "text-2xl font-bold tabular-nums tracking-tight",
                    hasFraudFlags ? "text-rose-700" : "text-slate-900",
                  )}
                >
                  {fraudCount}
                </span>
                {sf.reportedByYou ? (
                  <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                    {tx("Reported by you")}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Fraud categories / keywords if any */}
          {((sf.fraudCategories?.length ?? 0) > 0 || (sf.fraudKeywords?.length ?? 0) > 0) ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50/60 px-3 py-2">
              <p className="text-[11px] font-semibold text-rose-800">{tx("Fraud flags")}</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {[...(sf.fraudCategories ?? []), ...(sf.fraudKeywords ?? [])].map((tag) => (
                  <span key={tag} className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-rose-700 ring-1 ring-rose-200">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {check.stale ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900 ring-1 ring-amber-200">
              {checking
                ? tx("Fetching fresh Steadfast history…")
                : tx("Cached result is older than the refresh window. Click Check for live data.")}
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}

function ImplesiaDbSummaryCard({ report }: { report: CustomerReport }) {
  const { tx } = useI18n();
  const { summary } = report;
  const cancelledOrReturned = summary.cancelledCount + summary.returnedCount;

  const kpis = [
    {
      label: tx("Total Orders"),
      value: String(summary.totalOrders),
      sub: `${summary.onlineCount} online · ${summary.offlineCount} offline`,
      icon: Package,
      tone: "bg-indigo-50 text-indigo-600 ring-indigo-100",
    },
    {
      label: tx("Delivered"),
      value: String(summary.deliveredCount),
      sub: tx("Completed in Implesia"),
      icon: CheckCircle2,
      tone: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    },
    {
      label: tx("Cancelled / Returned"),
      value: String(cancelledOrReturned),
      sub: `${summary.cancelledCount} cancelled · ${summary.returnedCount} returned`,
      icon: Ban,
      tone: "bg-rose-50 text-rose-600 ring-rose-100",
    },
    {
      label: tx("Implesia Success"),
      value: formatSuccessRate(summary.successRate),
      sub: tx("Delivered vs closed"),
      icon: Percent,
      tone: "bg-sky-50 text-sky-600 ring-sky-100",
    },
    {
      label: tx("Total Spent"),
      value: formatTaka(summary.totalSpent),
      sub: tx("Delivered revenue"),
      icon: CircleDollarSign,
      tone: "bg-violet-50 text-violet-600 ring-violet-100",
    },
    {
      label: tx("Channel Split"),
      value: `${summary.onlineCount} / ${summary.offlineCount}`,
      sub: tx("Online / Offline"),
      icon: summary.onlineCount >= summary.offlineCount ? Globe : Store,
      tone: "bg-amber-50 text-amber-600 ring-amber-100",
    },
  ];

  return (
    <section
      aria-label={tx("Implesia Mart DB summary")}
      className="flex h-full flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:p-5"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{tx("Implesia Mart History")}</h2>
            <p className="mt-0.5 text-[11px] font-medium text-slate-500">
              {tx("Direct order metrics from Implesia Mart database")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500">
            <span className="inline-flex items-center gap-1">
              <CalendarRange className="h-3.5 w-3.5 text-slate-400" />
              {tx("First:")} <strong className="text-slate-700">{formatDhakaDateTime(summary.firstOrderAt)}</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              {tx("Last:")} <strong className="text-slate-700">{formatDhakaDateTime(summary.lastOrderAt)}</strong>
            </span>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {kpis.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{item.label}</span>
                  <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md ring-1 ring-inset", item.tone)}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p className="mt-2 text-lg font-bold tabular-nums leading-tight text-slate-900">{item.value}</p>
                <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">{item.sub}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Compact 7-status pipeline strip */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{tx("Status Breakdown")}</p>
        <ul className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-7">
          {CUSTOMER_REPORT_STATUSES.map((status) => {
            const count = summary.byStatus[status];
            return (
              <li
                key={status}
                className={cn(
                  "rounded-lg px-2.5 py-2 text-center ring-1 ring-inset",
                  count > 0
                    ? "bg-indigo-50/70 text-indigo-950 ring-indigo-200/80"
                    : "bg-slate-50/70 text-slate-500 ring-slate-200/60",
                )}
              >
                <p className="truncate text-[10px] font-semibold uppercase tracking-wide">
                  {tx(ADMIN_ORDER_STATUS_LABEL[status])}
                </p>
                <p className="mt-0.5 text-base font-bold tabular-nums">{count}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function OtherCouriersStrip({
  check,
  checking,
}: {
  check: CourierCheck;
  checking: boolean;
}) {
  const { tx } = useI18n();
  const others = check.providers.filter((p) => p.provider.toLowerCase() !== "steadfast");
  if (others.length === 0) return null;

  const configured = others.filter((p) => p.status !== "not_configured");
  const unconfigured = others.filter((p) => p.status === "not_configured");

  return (
    <section className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)] sm:px-5">
      {configured.length > 0 ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {configured.map((row) => (
            <div key={row.provider} className="rounded-lg border border-slate-200 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold capitalize text-slate-900">{row.provider}</span>
                <ProviderStatus status={row.status} />
              </div>
              {row.status === "error" ? (
                <p className="mt-1 text-xs font-medium text-rose-700">
                  {row.errorMessage === "No cached result"
                    ? checking
                      ? tx("Checking…")
                      : tx("Not checked yet")
                    : row.errorMessage || tx("Check failed")}
                </p>
              ) : (
                <p className="mt-1 text-xs font-medium text-slate-600">
                  {row.totalParcels} {tx("parcels ·")} {row.delivered} {tx("delivered ·")} {formatSuccessRate(row.successRate)}
                </p>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {unconfigured.length > 0 ? (
        <p className={cn("text-xs font-medium text-slate-500", configured.length > 0 && "mt-2.5 border-t border-slate-100 pt-2.5")}>
          {tx("Other couriers not connected:")}{" "}
          <span className="capitalize text-slate-600">{unconfigured.map((p) => p.provider).join(", ")}</span>
        </p>
      ) : null}
    </section>
  );
}

function OrdersTable({
  report,
  copiedKey,
  onCopy,
}: {
  report: CustomerReport;
  copiedKey: string | null;
  onCopy: (key: string, value: string) => void;
}) {
  const { tx } = useI18n();
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-900">{tx("Implesia Orders History")}</h2>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-600">
            {report.orders.length}
          </span>
        </div>
      </div>

      {report.orders.length === 0 ? (
        <AdminEmpty title={tx("No orders for this number")} detail="A later order with this phone will show up here." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50/95 px-4 py-2.5 font-semibold backdrop-blur">{tx("Order")}</th>
                <th className="px-4 py-2.5 font-semibold">{tx("Status")}</th>
                <th className="px-4 py-2.5 font-semibold">{tx("Origin")}</th>
                <th className="px-4 py-2.5 font-semibold">{tx("Placed (Dhaka)")}</th>
                <th className="px-4 py-2.5 font-semibold">{tx("Tracking")}</th>
                <th className="px-4 py-2.5 text-right font-semibold">{tx("Total")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.orders.map((order) => (
                <tr key={order.id} className="group hover:bg-slate-50/80">
                  <td className="sticky left-0 z-10 bg-white px-4 py-3 group-hover:bg-slate-50/80">
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-indigo-700 hover:text-indigo-900"
                    >
                      <span>{order.number}</span>
                      <ExternalLink className="h-3 w-3 opacity-60" />
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {isCustomerReportStatus(order.status) ? (
                      <OrderStatusBadge status={order.status} />
                    ) : (
                      <span className="text-xs font-medium text-slate-600">{order.status || "—"}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {isOrderOrigin(order.origin) ? (
                      <OriginBadge origin={order.origin} />
                    ) : (
                      <span className="text-xs font-medium text-slate-600">{order.origin || "—"}</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-600">
                    {formatDhakaDateTime(order.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-600">
                    {order.trackingNumber ? (
                      <button
                        type="button"
                        onClick={() => onCopy(`trk-${order.id}`, order.trackingNumber)}
                        className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 transition hover:bg-slate-200"
                        title={tx("Copy tracking number")}
                      >
                        <span>{order.trackingNumber}</span>
                        {copiedKey === `trk-${order.id}` ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3 text-slate-400" />
                        )}
                      </button>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                    {formatTaka(order.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ProviderStatus({ status }: { status: CourierProviderRow["status"] }) {
  const label = {
    not_configured: "Not configured",
    ok: "Live",
    error: "Error",
    unverified: "Unverified",
  }[status];
  const tone = {
    not_configured: "bg-slate-100 text-slate-600 ring-slate-200",
    ok: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    error: "bg-rose-50 text-rose-800 ring-rose-200",
    unverified: "bg-amber-50 text-amber-900 ring-amber-200",
  }[status];
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset", tone)}>{label}</span>;
}
