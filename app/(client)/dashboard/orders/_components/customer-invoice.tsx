"use client";

import type { CustomerOrderDetail } from "@/lib/mart-api/customer";
import { qrSvg } from "@/lib/admin/qr";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import { DEFAULT_SITE_CONTACT, type SiteContact } from "@/lib/site-contact";
import { useI18n } from "@/lib/i18n/provider";

const LOGO_PATH = "/images/common/logo.png";

export type CustomerInvoiceOptions = {
  customerEmail?: string | null;
  siteContact?: Pick<SiteContact, "phone" | "email">;
};

type PaymentBadgeInfo = {
  label: "PAID" | "PARTIALLY PAID" | "CASH ON DELIVERY" | "PAYMENT DUE";
  bg: string;
  text: string;
  border: string;
};

function formatBdt(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `৳${safe.toLocaleString("en-US")}`;
}

function formatInvoiceDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

function formatPaymentMethod(method: string): string {
  const norm = (method || "cod").toLowerCase();
  if (norm === "cod") return "Cash on Delivery (COD)";
  if (norm === "bangla_qr") return "Bangla QR (Online)";
  if (norm === "bkash") return "bKash";
  if (norm === "nagad") return "Nagad";
  if (norm === "card") return "Card Payment";
  if (norm === "cash") return "Cash";
  if (norm === "due") return "Due";
  return method.toUpperCase();
}

function formatOrderStatus(status: string): string {
  const norm = (status || "").toLowerCase();
  const labels: Record<string, string> = {
    pending: "Pending",
    confirmed: "Confirmed",
    packed: "Packed",
    shipped: "Shipped",
    out_for_delivery: "Out for Delivery",
    delivered: "Delivered",
    cancelled: "Cancelled",
    returned: "Returned",
  };
  return labels[norm] ?? status.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function deriveDeliveryZone(district: string): string {
  const clean = (district || "").trim();
  if (!clean) return "—";
  const lower = clean.toLowerCase();
  if (lower === "dhaka" || lower.includes("dhaka city") || lower.includes("dhaka metro")) {
    return "Inside Dhaka";
  }
  return "Outside Dhaka";
}

function getPaymentBadge(detail: CustomerOrderDetail): PaymentBadgeInfo {
  const due = Math.max(0, Math.round(detail.dueAmount ?? 0));
  const paid = Math.max(0, Math.round(detail.paidAmount ?? 0));
  const method = (detail.paymentMethod || "cod").toLowerCase();

  if (due <= 0 && (paid > 0 || detail.total === 0)) {
    return {
      label: "PAID",
      bg: "#ecfdf5",
      text: "#047857",
      border: "#a7f3d0",
    };
  }
  if (paid > 0 && due > 0) {
    return {
      label: "PARTIALLY PAID",
      bg: "#fffbeb",
      text: "#b45309",
      border: "#fde68a",
    };
  }
  if (method === "cod") {
    return {
      label: "CASH ON DELIVERY",
      bg: "#f1f5f9",
      text: "#334155",
      border: "#cbd5e1",
    };
  }
  return {
    label: "PAYMENT DUE",
    bg: "#fff1f2",
    text: "#be123c",
    border: "#fecdd3",
  };
}

function getVerificationUrl(orderNumber: string): string {
  return `${SITE_URL}/order-status?order=${encodeURIComponent(orderNumber)}`;
}

function generateQrMarkup(orderNumber: string): string {
  try {
    return qrSvg(getVerificationUrl(orderNumber), { moduleSize: 3, quiet: 2 });
  } catch {
    return "";
  }
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Clean, reusable A4 Invoice React component (for on-screen preview or direct print sheets).
 */
export function CustomerInvoice({
  detail,
  customerEmail,
  siteContact,
}: {
  detail: CustomerOrderDetail;
} & CustomerInvoiceOptions) {
  const { tx } = useI18n();
  const contact = siteContact ?? DEFAULT_SITE_CONTACT;
  const badge = getPaymentBadge(detail);
  const qrMarkup = generateQrMarkup(detail.number);
  const locationLine = [detail.area, detail.district].filter(Boolean).join(", ");
  const deliveryZone = deriveDeliveryZone(detail.district);
  const isPaidInFull = Math.max(0, Math.round(detail.dueAmount)) === 0;

  return (
    <article className="customer-invoice-sheet mx-auto flex min-h-[270mm] w-full max-w-[210mm] flex-col bg-white p-8 text-[13px] leading-relaxed text-neutral-900 shadow-sm ring-1 ring-neutral-200 print:mx-0 print:min-h-[273mm] print:w-full print:max-w-none print:p-0 print:shadow-none print:ring-0">
      {/* Header */}
      <header className="flex items-start justify-between gap-6 border-b-2 border-[#0b5e56] pb-5">
        <div className="min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={LOGO_PATH}
            alt={SITE_NAME}
            className="h-12 w-auto object-contain"
          />
          <p className="mt-2 text-[11px] font-medium text-neutral-500">
            {tx("Original Gadgets &amp; Custom Fashion · Nationwide Delivery")}
          </p>
          <p className="mt-1 text-[11px] text-neutral-600">
            {tx("Phone:")} <strong className="font-semibold text-neutral-800">{contact.phone}</strong>
            {" · "}
            {tx("Email:")} <strong className="font-semibold text-neutral-800">{contact.email}</strong>
          </p>
          <p className="text-[11px] font-medium text-[#0b5e56]">{SITE_URL}</p>
        </div>

        <div className="shrink-0 text-right">
          <h1 className="text-2xl font-black tracking-widest text-[#0b5e56] uppercase">
            INVOICE
          </h1>
          <p className="mt-1 font-mono text-sm font-bold text-neutral-950">
            #{detail.number}
          </p>
          <p className="mt-0.5 text-[11px] text-neutral-500">
            {tx("Order Date:")} {formatInvoiceDate(detail.createdAt, true)}
          </p>
          <span
            className="mt-2 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase"
            style={{
              backgroundColor: badge.bg,
              color: badge.text,
              border: `1px solid ${badge.border}`,
            }}
          >
            {badge.label}
          </span>
        </div>
      </header>

      {/* Customer & Shipping Grid */}
      <section className="mt-5 grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4">
          <p className="text-[10px] font-bold tracking-wider text-neutral-500 uppercase">
            {tx("Bill To / Ship To")}
          </p>
          <p className="mt-1.5 text-sm font-bold text-neutral-950">
            {detail.customerName}
          </p>
          <p className="mt-0.5 text-xs text-neutral-700">{detail.phone}</p>
          {customerEmail ? (
            <p className="text-xs text-neutral-600">{customerEmail}</p>
          ) : null}
          <p className="mt-1.5 text-xs leading-snug text-neutral-700">
            {detail.address || "—"}
          </p>
          {locationLine ? (
            <p className="text-xs font-medium text-neutral-800">{locationLine}</p>
          ) : null}
        </div>

        <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4">
          <p className="text-[10px] font-bold tracking-wider text-neutral-500 uppercase">
            {tx("Order &amp; Delivery Details")}
          </p>
          <dl className="mt-1.5 space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-neutral-500">{tx("Delivery Zone")}</dt>
              <dd className="font-semibold text-neutral-900">{deliveryZone}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-neutral-500">{tx("Payment Method")}</dt>
              <dd className="font-semibold text-neutral-900">
                {formatPaymentMethod(detail.paymentMethod)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-neutral-500">{tx("Order Status")}</dt>
              <dd className="font-semibold text-neutral-900">
                {formatOrderStatus(detail.status)}
              </dd>
            </div>
            {detail.courierName ? (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-neutral-500">{tx("Courier")}</dt>
                <dd className="font-semibold text-neutral-900">{detail.courierName}</dd>
              </div>
            ) : null}
            {detail.trackingNumber ? (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-neutral-500">{tx("Tracking ID")}</dt>
                <dd className="font-mono font-semibold text-neutral-900">
                  {detail.trackingNumber}
                </dd>
              </div>
            ) : null}
            {detail.deliveredAt ? (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-neutral-500">{tx("Delivered On")}</dt>
                <dd className="font-semibold text-emerald-700">
                  {formatInvoiceDate(detail.deliveredAt)}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      </section>

      {/* Itemized Product Table */}
      <section className="mt-5 overflow-hidden rounded-xl border border-neutral-200">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-neutral-200 bg-neutral-100/90 text-[11px] font-bold tracking-wide text-neutral-600 uppercase">
              <th className="w-10 px-3 py-2.5 text-center">#</th>
              <th className="px-3 py-2.5">{tx("Item Description")}</th>
              <th className="w-16 px-3 py-2.5 text-center">{tx("Qty")}</th>
              <th className="w-28 px-3 py-2.5 text-right">{tx("Unit Price (BDT)")}</th>
              <th className="w-28 px-3 py-2.5 text-right">{tx("Total (BDT)")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {detail.items.map((item, idx) => (
              <tr key={`${item.slug}-${item.sku ?? idx}`} className="align-top">
                <td className="px-3 py-2.5 text-center tabular-nums text-neutral-500">
                  {idx + 1}
                </td>
                <td className="px-3 py-2.5">
                  <p className="font-semibold text-neutral-950">{item.title}</p>
                  {item.sku ? (
                    <p className="mt-0.5 font-mono text-[11px] text-neutral-500">
                      {tx("SKU:")} {item.sku}
                    </p>
                  ) : null}
                </td>
                <td className="px-3 py-2.5 text-center font-medium tabular-nums text-neutral-800">
                  {item.quantity}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-neutral-700">
                  {formatBdt(item.unitPrice)}
                </td>
                <td className="px-3 py-2.5 text-right font-bold tabular-nums text-neutral-950">
                  {formatBdt(item.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Financial Summary Box */}
      <section className="mt-5 flex justify-end">
        <div className="w-full max-w-[300px] rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 text-xs">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-neutral-600">
              <span>{tx("Subtotal")}</span>
              <span className="font-semibold tabular-nums text-neutral-900">
                {formatBdt(detail.subtotal)}
              </span>
            </div>
            {detail.couponDiscount > 0 ? (
              <div className="flex items-center justify-between text-emerald-700">
                <span>{tx("Coupon Discount")}</span>
                <span className="font-semibold tabular-nums">
                  −{formatBdt(detail.couponDiscount)}
                </span>
              </div>
            ) : null}
            {detail.manualDiscount > 0 ? (
              <div className="flex items-center justify-between text-emerald-700">
                <span>{tx("Discount")}</span>
                <span className="font-semibold tabular-nums">
                  −{formatBdt(detail.manualDiscount)}
                </span>
              </div>
            ) : null}
            <div className="flex items-center justify-between text-neutral-600">
              <span>{tx("Delivery Charge")}</span>
              <span className="font-semibold tabular-nums text-neutral-900">
                {formatBdt(detail.shipping)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-neutral-300 pt-2 text-sm font-extrabold text-neutral-950">
              <span>{tx("Grand Total")}</span>
              <span className="tabular-nums">{formatBdt(detail.total)}</span>
            </div>
            {detail.paidAmount > 0 ? (
              <div className="flex items-center justify-between text-emerald-700">
                <span>{tx("Advance / Paid")}</span>
                <span className="font-semibold tabular-nums">
                  {formatBdt(detail.paidAmount)}
                </span>
              </div>
            ) : null}
          </div>

          <div
            className="mt-3 flex items-center justify-between rounded-lg px-3 py-2 text-sm font-extrabold"
            style={
              isPaidInFull
                ? {
                    backgroundColor: "#ecfdf5",
                    color: "#065f46",
                    border: "1px solid #a7f3d0",
                  }
                : {
                    backgroundColor: "#fffbeb",
                    color: "#92400e",
                    border: "1px solid #fde68a",
                  }
            }
          >
            <span>{isPaidInFull ? tx("Amount Paid") : tx("Amount Due")}</span>
            <span className="tabular-nums">
              {isPaidInFull ? formatBdt(detail.total) : formatBdt(detail.dueAmount)}
            </span>
          </div>
        </div>
      </section>

      {/* Footer with Bottom-Right QR Code */}
      <footer className="mt-auto flex items-end justify-between gap-6 border-t border-neutral-200 pt-5">
        <div className="max-w-md space-y-1 text-[11px] text-neutral-600">
          <p className="text-xs font-bold text-neutral-900">
            {tx("Thank you for shopping with")} {SITE_NAME}!
          </p>
          <p>
            {tx("Need help with your order? Contact us at")}{" "}
            <strong className="font-semibold text-neutral-800">{contact.phone}</strong> {tx("or")}{" "}
            <strong className="font-semibold text-neutral-800">{contact.email}</strong>.
          </p>
          <p className="text-[10px] leading-relaxed text-neutral-500">
            {tx("Please inspect your parcel upon delivery. Keep this invoice as proof of purchase for returns, exchanges, or warranty support.")}
          </p>
        </div>

        {qrMarkup ? (
          <div className="flex shrink-0 flex-col items-center rounded-xl border border-neutral-200 bg-white p-2.5 text-center">
            <div
              className="leading-none"
              dangerouslySetInnerHTML={{ __html: qrMarkup }}
            />
            <p className="mt-1.5 max-w-[140px] text-[9.5px] leading-tight font-semibold text-neutral-700">
              {tx("Scan to verify &amp; visit mart.implesia.com")}
            </p>
          </div>
        ) : null}
      </footer>
    </article>
  );
}

/**
 * Builds a self-contained, A4 print-ready HTML document for an order invoice.
 * Uses pure inline SVG for the bottom-right QR code (zero external requests) and
 * crisp @media print rules with exact color rendering.
 */
export function buildCustomerInvoiceHtml(
  detail: CustomerOrderDetail,
  options: CustomerInvoiceOptions & { origin?: string } = {},
): string {
  const contact = options.siteContact ?? DEFAULT_SITE_CONTACT;
  const badge = getPaymentBadge(detail);
  const qrMarkup = generateQrMarkup(detail.number);
  const locationLine = [detail.area, detail.district].filter(Boolean).join(", ");
  const deliveryZone = deriveDeliveryZone(detail.district);
  const isPaidInFull = Math.max(0, Math.round(detail.dueAmount)) === 0;
  const logoSrc = options.origin ? `${options.origin}${LOGO_PATH}` : LOGO_PATH;

  const itemRows = detail.items
    .map(
      (item, index) => `
      <tr>
        <td class="col-num">${index + 1}</td>
        <td class="col-desc">
          <div class="item-title">${escapeHtml(item.title)}</div>
          ${item.sku ? `<div class="item-sku">SKU: ${escapeHtml(item.sku)}</div>` : ""}
        </td>
        <td class="col-qty">${item.quantity}</td>
        <td class="col-price">${escapeHtml(formatBdt(item.unitPrice))}</td>
        <td class="col-total">${escapeHtml(formatBdt(item.lineTotal))}</td>
      </tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Invoice #${escapeHtml(detail.number)} — ${escapeHtml(SITE_NAME)}</title>
  <style>
    @page {
      size: A4;
      margin: 12mm;
    }
    * {
      box-sizing: border-box;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #111827;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 12.5px;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      width: 100%;
      max-width: 186mm;
      min-height: 273mm;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      background: #ffffff;
    }
    /* Header */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 20px;
      border-bottom: 2px solid #0b5e56;
      padding-bottom: 14px;
    }
    .brand-logo {
      height: 46px;
      width: auto;
      display: block;
      object-fit: contain;
    }
    .brand-fallback {
      display: none;
      font-size: 22px;
      font-weight: 900;
      letter-spacing: -0.02em;
      color: #0b5e56;
    }
    .brand-tagline {
      margin-top: 6px;
      font-size: 11px;
      color: #6b7280;
    }
    .brand-contact {
      margin-top: 3px;
      font-size: 11px;
      color: #374151;
    }
    .brand-url {
      margin-top: 2px;
      font-size: 11px;
      font-weight: 600;
      color: #0b5e56;
    }
    .invoice-meta {
      text-align: right;
      flex-shrink: 0;
    }
    .invoice-title {
      margin: 0;
      font-size: 24px;
      font-weight: 900;
      letter-spacing: 0.12em;
      color: #0b5e56;
      line-height: 1.1;
    }
    .invoice-num {
      margin-top: 5px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 14px;
      font-weight: 700;
      color: #030712;
    }
    .invoice-date {
      margin-top: 2px;
      font-size: 11px;
      color: #6b7280;
    }
    .status-badge {
      display: inline-block;
      margin-top: 8px;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      background: ${badge.bg};
      color: ${badge.text};
      border: 1px solid ${badge.border};
    }
    /* Info Grid */
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin-top: 18px;
    }
    .info-box {
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 13px 15px;
    }
    .box-label {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #6b7280;
      margin-bottom: 6px;
    }
    .customer-name {
      font-size: 14px;
      font-weight: 700;
      color: #030712;
    }
    .info-line {
      font-size: 12px;
      color: #374151;
      margin-top: 2px;
    }
    .info-address {
      font-size: 12px;
      color: #374151;
      margin-top: 6px;
      line-height: 1.45;
    }
    .kv-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 10px;
      font-size: 12px;
      padding: 2px 0;
    }
    .kv-label {
      color: #6b7280;
    }
    .kv-val {
      font-weight: 600;
      color: #111827;
      text-align: right;
    }
    .kv-mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    /* Items Table */
    .table-wrap {
      margin-top: 18px;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      overflow: hidden;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    thead th {
      background: #f3f4f6;
      border-bottom: 1px solid #d1d5db;
      padding: 9px 10px;
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: #4b5563;
      text-align: left;
    }
    tbody td {
      padding: 9px 10px;
      border-bottom: 1px solid #e5e7eb;
      vertical-align: top;
    }
    tbody tr:last-child td {
      border-bottom: none;
    }
    tbody tr {
      break-inside: avoid;
    }
    .col-num {
      width: 36px;
      text-align: center;
      color: #6b7280;
      font-variant-numeric: tabular-nums;
    }
    .col-qty {
      width: 58px;
      text-align: center;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    .col-price {
      width: 110px;
      text-align: right;
      color: #374151;
      font-variant-numeric: tabular-nums;
    }
    .col-total {
      width: 112px;
      text-align: right;
      font-weight: 700;
      color: #030712;
      font-variant-numeric: tabular-nums;
    }
    thead th.col-num, thead th.col-qty { text-align: center; }
    thead th.col-price, thead th.col-total { text-align: right; }
    .item-title {
      font-weight: 600;
      color: #111827;
    }
    .item-sku {
      margin-top: 2px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 10.5px;
      color: #6b7280;
    }
    /* Summary */
    .summary-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
      break-inside: avoid;
    }
    .summary-box {
      width: 295px;
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 13px 15px;
    }
    .sum-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 3.5px 0;
      font-size: 12px;
      color: #4b5563;
      font-variant-numeric: tabular-nums;
    }
    .sum-row strong, .sum-val {
      font-weight: 600;
      color: #111827;
    }
    .sum-discount {
      color: #047857;
    }
    .sum-discount .sum-val {
      color: #047857;
    }
    .sum-grand {
      margin-top: 6px;
      padding-top: 8px;
      border-top: 1.5px solid #cbd5e1;
      font-size: 14px;
      font-weight: 800;
      color: #030712;
    }
    .sum-grand .sum-val {
      font-weight: 800;
      color: #030712;
    }
    .sum-highlight {
      margin-top: 10px;
      padding: 8px 11px;
      border-radius: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13.5px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      background: ${isPaidInFull ? "#ecfdf5" : "#fffbeb"};
      color: ${isPaidInFull ? "#065f46" : "#92400e"};
      border: 1px solid ${isPaidInFull ? "#a7f3d0" : "#fde68a"};
    }
    /* Footer */
    .footer {
      margin-top: auto;
      padding-top: 18px;
      border-top: 1px solid #e5e7eb;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 20px;
      break-inside: avoid;
    }
    .footer-notes {
      max-width: 420px;
      font-size: 11px;
      color: #4b5563;
    }
    .footer-thanks {
      font-size: 12.5px;
      font-weight: 700;
      color: #111827;
      margin-bottom: 4px;
    }
    .footer-policy {
      margin-top: 5px;
      font-size: 10px;
      color: #6b7280;
      line-height: 1.45;
    }
    .qr-card {
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 8px 10px;
      background: #ffffff;
      text-align: center;
    }
    .qr-svg {
      line-height: 0;
    }
    .qr-caption {
      margin-top: 5px;
      max-width: 136px;
      font-size: 9.5px;
      font-weight: 600;
      line-height: 1.3;
      color: #374151;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <header class="header">
      <div>
        <img
          id="invoice-brand-logo"
          class="brand-logo"
          src="${escapeHtml(logoSrc)}"
          alt="${escapeHtml(SITE_NAME)}"
          onerror="this.style.display='none';document.getElementById('invoice-brand-fallback').style.display='block';"
        />
        <div id="invoice-brand-fallback" class="brand-fallback">${escapeHtml(SITE_NAME)}</div>
        <div class="brand-tagline">Original Gadgets &amp; Custom Fashion · Nationwide Delivery</div>
        <div class="brand-contact">
          Phone: <strong>${escapeHtml(contact.phone)}</strong> &nbsp;·&nbsp; Email: <strong>${escapeHtml(contact.email)}</strong>
        </div>
        <div class="brand-url">${escapeHtml(SITE_URL)}</div>
      </div>
      <div class="invoice-meta">
        <h1 class="invoice-title">INVOICE</h1>
        <div class="invoice-num">#${escapeHtml(detail.number)}</div>
        <div class="invoice-date">Order Date: ${escapeHtml(formatInvoiceDate(detail.createdAt, true))}</div>
        <span class="status-badge">${escapeHtml(badge.label)}</span>
      </div>
    </header>

    <section class="info-grid">
      <div class="info-box">
        <div class="box-label">Bill To / Ship To</div>
        <div class="customer-name">${escapeHtml(detail.customerName)}</div>
        <div class="info-line">${escapeHtml(detail.phone)}</div>
        ${options.customerEmail ? `<div class="info-line">${escapeHtml(options.customerEmail)}</div>` : ""}
        <div class="info-address">${escapeHtml(detail.address || "—")}</div>
        ${locationLine ? `<div class="info-line"><strong>${escapeHtml(locationLine)}</strong></div>` : ""}
      </div>

      <div class="info-box">
        <div class="box-label">Order &amp; Delivery Details</div>
        <div class="kv-row">
          <span class="kv-label">Delivery Zone</span>
          <span class="kv-val">${escapeHtml(deliveryZone)}</span>
        </div>
        <div class="kv-row">
          <span class="kv-label">Payment Method</span>
          <span class="kv-val">${escapeHtml(formatPaymentMethod(detail.paymentMethod))}</span>
        </div>
        <div class="kv-row">
          <span class="kv-label">Order Status</span>
          <span class="kv-val">${escapeHtml(formatOrderStatus(detail.status))}</span>
        </div>
        ${
          detail.courierName
            ? `<div class="kv-row">
          <span class="kv-label">Courier</span>
          <span class="kv-val">${escapeHtml(detail.courierName)}</span>
        </div>`
            : ""
        }
        ${
          detail.trackingNumber
            ? `<div class="kv-row">
          <span class="kv-label">Tracking ID</span>
          <span class="kv-val kv-mono">${escapeHtml(detail.trackingNumber)}</span>
        </div>`
            : ""
        }
        ${
          detail.deliveredAt
            ? `<div class="kv-row">
          <span class="kv-label">Delivered On</span>
          <span class="kv-val" style="color:#047857;">${escapeHtml(formatInvoiceDate(detail.deliveredAt))}</span>
        </div>`
            : ""
        }
      </div>
    </section>

    <section class="table-wrap">
      <table>
        <thead>
          <tr>
            <th class="col-num">#</th>
            <th>Item Description</th>
            <th class="col-qty">Qty</th>
            <th class="col-price">Unit Price (BDT)</th>
            <th class="col-total">Total (BDT)</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>
    </section>

    <section class="summary-wrap">
      <div class="summary-box">
        <div class="sum-row">
          <span>Subtotal</span>
          <span class="sum-val">${escapeHtml(formatBdt(detail.subtotal))}</span>
        </div>
        ${
          detail.couponDiscount > 0
            ? `<div class="sum-row sum-discount">
          <span>Coupon Discount</span>
          <span class="sum-val">&minus;${escapeHtml(formatBdt(detail.couponDiscount))}</span>
        </div>`
            : ""
        }
        ${
          detail.manualDiscount > 0
            ? `<div class="sum-row sum-discount">
          <span>Discount</span>
          <span class="sum-val">&minus;${escapeHtml(formatBdt(detail.manualDiscount))}</span>
        </div>`
            : ""
        }
        <div class="sum-row">
          <span>Delivery Charge</span>
          <span class="sum-val">${escapeHtml(formatBdt(detail.shipping))}</span>
        </div>
        <div class="sum-row sum-grand">
          <span>Grand Total</span>
          <span class="sum-val">${escapeHtml(formatBdt(detail.total))}</span>
        </div>
        ${
          detail.paidAmount > 0
            ? `<div class="sum-row sum-discount">
          <span>Advance / Paid</span>
          <span class="sum-val">${escapeHtml(formatBdt(detail.paidAmount))}</span>
        </div>`
            : ""
        }
        <div class="sum-highlight">
          <span>${isPaidInFull ? "Amount Paid" : "Amount Due"}</span>
          <span>${escapeHtml(isPaidInFull ? formatBdt(detail.total) : formatBdt(detail.dueAmount))}</span>
        </div>
      </div>
    </section>

    <footer class="footer">
      <div class="footer-notes">
        <div class="footer-thanks">Thank you for shopping with ${escapeHtml(SITE_NAME)}!</div>
        <div>
          Customer Support: <strong>${escapeHtml(contact.phone)}</strong> &nbsp;·&nbsp; <strong>${escapeHtml(contact.email)}</strong>
        </div>
        <div class="footer-policy">
          Please inspect your parcel upon delivery. Keep this invoice as proof of purchase for
          returns, exchanges, or warranty support.
        </div>
      </div>
      ${
        qrMarkup
          ? `<div class="qr-card">
        <div class="qr-svg">${qrMarkup}</div>
        <div class="qr-caption">Scan to verify &amp; visit mart.implesia.com</div>
      </div>`
          : ""
      }
    </footer>
  </div>
</body>
</html>`;
}

/**
 * Prints the A4 customer invoice via an isolated hidden iframe so zero navbar,
 * sidebar, modal, or button clutter appears on the printed page / PDF.
 */
export function printCustomerInvoice(
  detail: CustomerOrderDetail,
  options: CustomerInvoiceOptions = {},
): void {
  const html = buildCustomerInvoiceHtml(detail, {
    ...options,
    origin: typeof window !== "undefined" ? window.location.origin : "",
  });

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 1500);
    }
  };

  const logoImg = doc.getElementById("invoice-brand-logo") as HTMLImageElement | null;
  if (logoImg && !logoImg.complete) {
    logoImg.onload = () => window.setTimeout(triggerPrint, 80);
    logoImg.onerror = () => window.setTimeout(triggerPrint, 80);
    // Safety fallback in case the image stalls
    window.setTimeout(triggerPrint, 900);
  } else {
    window.setTimeout(triggerPrint, 120);
  }
}
