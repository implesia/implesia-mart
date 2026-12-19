"use client";

import { code128Svg } from "@/lib/admin/barcode";
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  isPaymentMethod,
  isPaymentStatus,
  resolveLabelLayout,
  resolvePrintLayout,
  type LabelLayout,
  type PrintKind,
  type PrintLayout,
} from "@/lib/admin/orders-desk";
import {
  invoiceHeading,
  invoiceQrValue,
  packetLabelModel,
  type PrintOrder,
} from "@/lib/admin/print-sheet";
import { qrSvg } from "@/lib/admin/qr";
import { mediaUrl } from "@/lib/mart-api/products";
import { formatTaka } from "@/lib/mart-mock/store";
import { useI18n } from "@/lib/i18n/provider";

const LOGO = "/images/common/logo.png";

function isWhiteLabelOrder(order: PrintOrder): boolean {
  return Boolean(order.dropshipperId);
}

function OrderBrandHeader({
  order,
  compact = false,
  thermal = false,
}: {
  order: PrintOrder;
  compact?: boolean;
  thermal?: boolean;
}) {
  const { tx } = useI18n();
  if (!isWhiteLabelOrder(order)) {
    return (
      <BrandLogo
        width={compact || thermal ? 140 : 210}
        height={compact || thermal ? 36 : 54}
        className={thermal ? "h-8 w-auto" : compact ? "h-7 w-auto" : "h-11 w-auto"}
      />
    );
  }
  const shopName = order.whiteLabelShopName?.trim() || tx("Partner Shop");
  const shopPhone = order.whiteLabelShopPhone?.trim() || "";
  const shopAddress = order.whiteLabelShopAddress?.trim() || "";
  const logoSrc = order.whiteLabelLogoUrl?.trim()
    ? mediaUrl(order.whiteLabelLogoUrl.trim())
    : "";
  return (
    <div className="flex min-w-0 items-center gap-2">
      {logoSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoSrc}
          alt={shopName}
          className={
            thermal
              ? "h-7 max-w-[64px] shrink-0 object-contain"
              : compact
                ? "h-6 max-w-[56px] shrink-0 object-contain"
                : "h-11 max-w-[120px] shrink-0 object-contain"
          }
        />
      ) : null}
      <div className="min-w-0">
        <p
          className={
            thermal
              ? "break-words text-sm font-extrabold leading-tight text-neutral-950"
              : compact
                ? "truncate text-[11px] font-extrabold leading-tight tracking-tight text-neutral-950"
                : "break-words text-base font-extrabold tracking-tight text-neutral-950"
          }
        >
          {shopName}
        </p>
        {shopPhone ? (
          <p className={compact ? "text-[9px] text-neutral-600" : "text-xs text-neutral-600"}>
            {compact ? shopPhone : `${tx("Helpline:")} ${shopPhone}`}
          </p>
        ) : null}
        {shopAddress && !compact ? (
          <p className={thermal ? "break-words text-[9px] text-neutral-500" : "break-words text-[11px] text-neutral-500"}>
            {shopAddress}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function PrintDocuments({
  orders,
  kind,
  layout = "a4",
  labelLayout,
}: {
  orders: PrintOrder[];
  kind: PrintKind;
  layout?: PrintLayout;
  labelLayout?: LabelLayout;
}) {
  const effectiveInvoiceLayout = resolvePrintLayout(
    kind === "label" ? "invoice" : kind,
    layout,
  );
  const effectiveLabelLayout: LabelLayout =
    labelLayout ??
    resolveLabelLayout(kind === "label" ? layout : layout === "label3x3" ? "label3x3" : "label2x3");

  const isThermal = effectiveInvoiceLayout === "thermal80" && kind !== "label";
  const isA5 = effectiveInvoiceLayout === "a5" && kind !== "label";
  const labelPageSize = effectiveLabelLayout === "label3x3" ? "3in 3in" : "2in 3in";
  const invoicePageSize = isThermal
    ? "80mm auto"
    : isA5
      ? "A5 landscape"
      : "A4 landscape";

  const pageRule =
    kind === "label"
      ? `@page { size: ${labelPageSize}; margin: 0; }`
      : kind === "invoice" || kind === "packing_slip"
        ? `@page { size: ${invoicePageSize}; margin: 0; }`
        : `@page { margin: 0; }
           @page invoice { size: ${invoicePageSize}; margin: 0; }
           @page label { size: ${labelPageSize}; margin: 0; }`;

  return (
    <div id="order-print" className="space-y-6 overflow-x-auto pb-2 print:space-y-0 print:overflow-visible print:pb-0">
      <style>{`
        ${pageRule}
        .sheet-invoice, .sheet-packing-slip { page: invoice; break-after: page; }
        .sheet-label { page: label; break-after: page; }
        .sheet-invoice thead, .sheet-packing-slip thead { display: table-header-group; }
        .sheet-invoice tr, .sheet-packing-slip tr { break-inside: avoid; }
        #order-print > :last-child .sheet-invoice:last-of-type,
        #order-print > :last-child .sheet-packing-slip:last-of-type,
        #order-print > :last-child .sheet-label:last-of-type,
        #order-print > .sheet-invoice:last-child,
        #order-print > .sheet-packing-slip:last-child,
        #order-print > .sheet-label:last-child { break-after: auto; }
        @media print {
          html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .sheet-invoice, .sheet-packing-slip, .sheet-label {
            box-shadow: none !important;
            outline: none !important;
            margin: 0 !important;
          }
          .sheet-a4-landscape { width: 297mm !important; max-width: none !important; min-height: 210mm !important; }
          .sheet-a5-landscape { width: 210mm !important; max-width: none !important; min-height: 148mm !important; }
          .sheet-thermal80 { width: 80mm !important; max-width: 80mm !important; min-height: auto !important; }
          .sheet-label-2x3 { width: 2in !important; height: 3in !important; }
          .sheet-label-3x3 { width: 3in !important; height: 3in !important; }
        }
      `}</style>
      {orders.map((order) => (
        <div key={order.id} className="space-y-6 print:contents">
          {kind === "invoice" || kind === "both" ? (
            <InvoiceSheet
              order={order}
              size={isThermal ? "thermal80" : isA5 ? "a5" : "a4"}
            />
          ) : null}
          {kind === "packing_slip" ? (
            <PackingSlipSheet
              order={order}
              size={isThermal ? "thermal80" : isA5 ? "a5" : "a4"}
            />
          ) : null}
          {kind === "label" || kind === "both" ? (
            <LabelSheet order={order} size={effectiveLabelLayout} />
          ) : null}
        </div>
      ))}
    </div>
  );
}

function BrandLogo({
  width,
  height,
  className,
}: {
  width: number;
  height: number;
  className: string;
}) {
  const { tx } = useI18n();
  return (
    // Same-origin raster, not next/image, so the PDF capture can read the pixels.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={LOGO}
      alt={tx("Implesia Mart")}
      width={width}
      height={height}
      className={className}
    />
  );
}

function Barcode({
  value,
  height = 36,
  barWidth = 1.5,
  className = "",
}: {
  value: string;
  height?: number;
  barWidth?: number;
  className?: string;
}) {
  let svg = "";
  try {
    svg = code128Svg(value, { barWidth, height });
  } catch {
    return null;
  }
  return (
    <div
      className={`max-w-full overflow-hidden ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

function Qr({ value, moduleSize }: { value: string; moduleSize: number }) {
  let svg = "";
  try {
    svg = qrSvg(value, { moduleSize, quiet: 2 });
  } catch {
    return null;
  }
  return <div className="shrink-0" dangerouslySetInnerHTML={{ __html: svg }} />;
}

function InvoiceSheet({
  order,
  size = "a4",
}: {
  order: PrintOrder;
  size?: "a4" | "a5" | "thermal80";
}) {
  const { tx } = useI18n();
  const thermal = size === "thermal80";
  const isA5 = size === "a5";
  const heading = invoiceHeading(order);
  const qrPayload = invoiceQrValue(order);
  const discount = order.manualDiscount + (order.couponDiscount ?? 0);
  const courier = [order.courierName.trim(), order.trackingNumber.trim()].filter(Boolean);
  const whiteLabel = isWhiteLabelOrder(order);

  if (thermal) {
    return (
      <article className="sheet-invoice sheet-thermal80 mx-auto flex w-[80mm] flex-col bg-white px-3 py-3 text-[11px] leading-snug text-neutral-950 shadow-sm ring-1 ring-neutral-200 print:mx-0 print:shadow-none print:ring-0">
        <header className="flex items-start justify-between gap-2 border-b border-neutral-200 pb-2">
          <OrderBrandHeader order={order} thermal />
          <p className="shrink-0 text-[10px] font-bold tracking-wide text-neutral-600 uppercase">
            {tx("Invoice")}
          </p>
        </header>
        <div className="mt-2 grid gap-0.5 text-[11px]">
          {heading.invoiceId ? (
            <p>
              <span className="text-neutral-500">{tx("Invoice ID")}: </span>
              <span className="font-mono font-bold">{heading.invoiceId}</span>
            </p>
          ) : null}
          <p>
            <span className="text-neutral-500">{tx("Order no")}: </span>
            <span className="font-mono font-semibold">{heading.orderNumber}</span>
          </p>
          <p className="text-neutral-600">
            {tx("Created:")} {heading.created}
          </p>
        </div>
        <section className="mt-2 border-t border-neutral-200 pt-2 break-words">
          <p className="font-bold">{order.customerName}</p>
          <p>{order.phone}</p>
          {heading.address ? <p className="break-words">{heading.address}</p> : null}
        </section>
        <table className="mt-2.5 w-full text-left">
          <thead>
            <tr className="border-b border-neutral-300 text-[10px] text-neutral-500">
              <th className="py-1 font-medium">{tx("Item")}</th>
              <th className="py-1 text-right font-medium">{tx("Qty")}</th>
              <th className="py-1 text-right font-medium">{tx("Line total")}</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item, index) => (
              <tr key={`${item.title}-${index}`} className="border-b border-neutral-100 align-top">
                <td className="py-1 pr-1.5 break-words">
                  {item.title}
                  {item.variantLabel.trim() ? (
                    <span className="block text-[9px] text-neutral-500">{item.variantLabel}</span>
                  ) : null}
                </td>
                <td className="py-1 text-right tabular-nums">{item.quantity}</td>
                <td className="py-1 text-right tabular-nums">{formatTaka(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mt-2 w-full space-y-0.5 border-t border-neutral-200 pt-1.5">
          <Row label={tx("Subtotal")} value={formatTaka(order.subtotal)} />
          <Row
            label={tx("Discount")}
            value={discount > 0 ? `−${formatTaka(discount)}` : formatTaka(0)}
          />
          <Row label={tx("Delivery")} value={formatTaka(order.shipping)} />
          <Row label={tx("Total")} value={formatTaka(order.total)} strong />
          <div className="flex items-baseline justify-between gap-2 border-t border-neutral-300 pt-1">
            <dt className="font-bold">{tx("COD due")}</dt>
            <dd className="text-sm font-extrabold tabular-nums">{formatTaka(order.dueAmount)}</dd>
          </div>
        </dl>
        <footer className="mt-3 flex items-end justify-between gap-2 border-t border-neutral-200 pt-2">
          <div className="min-w-0">
            <Barcode value={heading.orderNumber} height={24} barWidth={1.1} />
            <p className="mt-0.5 font-mono text-[9px]">{heading.orderNumber}</p>
            {whiteLabel && !order.hidePoweredBy ? (
              <p className="mt-0.5 text-[8px] text-neutral-400">Powered by Implesia</p>
            ) : null}
          </div>
          {qrPayload ? (
            <div className="flex flex-col items-center gap-0.5">
              <Qr value={qrPayload} moduleSize={2} />
              <p className="font-mono text-[8px] font-semibold text-neutral-700">{qrPayload}</p>
            </div>
          ) : null}
        </footer>
      </article>
    );
  }

  // Steadfast-style Horizontal Landscape Invoice (A4 Landscape: 297×210mm, A5 Landscape: 210×148mm)
  return (
    <article
      className={
        isA5
          ? "sheet-invoice sheet-a5-landscape mx-auto flex min-h-[148mm] w-[210mm] flex-col bg-white px-7 py-5 text-[11px] leading-snug text-neutral-950 shadow-sm ring-1 ring-neutral-200 print:mx-0 print:min-h-[148mm] print:w-[210mm] print:max-w-none print:shadow-none print:ring-0"
          : "sheet-invoice sheet-a4-landscape mx-auto flex min-h-[210mm] w-[297mm] flex-col bg-white px-10 py-7 text-[13px] leading-snug text-neutral-950 shadow-sm ring-1 ring-neutral-200 print:mx-0 print:min-h-[210mm] print:w-[297mm] print:max-w-none print:shadow-none print:ring-0"
      }
    >
      {/* Top Horizontal Header Bar */}
      <header className="flex items-start justify-between gap-6 border-b-2 border-neutral-900 pb-3">
        <div className="min-w-0 flex-1">
          <OrderBrandHeader order={order} compact={isA5} />
        </div>

        <div className="flex shrink-0 items-center gap-4">
          <div className="text-right space-y-0.5">
            <p className={isA5 ? "text-xs font-black tracking-widest text-neutral-900 uppercase" : "text-base font-black tracking-widest text-neutral-900 uppercase"}>
              {tx("Invoice")}
            </p>
            {heading.invoiceId ? (
              <p className="font-mono font-bold text-neutral-950">
                <span className="font-sans font-normal text-neutral-500">{tx("Invoice ID")}: </span>
                {heading.invoiceId}
              </p>
            ) : null}
            <p className="font-mono font-semibold text-neutral-800">
              <span className="font-sans font-normal text-neutral-500">{tx("Order no")}: </span>
              {heading.orderNumber}
            </p>
            <p className="text-[11px] text-neutral-600">
              {tx("Created:")} {heading.created}
            </p>
          </div>

          {qrPayload ? (
            <div className="flex flex-col items-center rounded-lg border border-neutral-200 bg-white p-1.5">
              <Qr value={qrPayload} moduleSize={isA5 ? 2 : 2.5} />
              <p className="mt-1 font-mono text-[9px] font-bold tracking-tight text-neutral-800">
                {qrPayload}
              </p>
            </div>
          ) : null}
        </div>
      </header>

      {/* Side-by-Side Customer & Dispatch Info Strip */}
      <div className={isA5 ? "mt-3 grid grid-cols-12 gap-3" : "mt-4 grid grid-cols-12 gap-5"}>
        <section className="col-span-7 rounded-xl border border-neutral-200 bg-neutral-50/70 px-3.5 py-2.5 break-words">
          <p className="text-[10px] font-bold tracking-wider text-neutral-500 uppercase">
            {tx("Ship To")}
          </p>
          <p className={isA5 ? "mt-0.5 text-xs font-bold text-neutral-950" : "mt-0.5 text-sm font-bold text-neutral-950"}>
            {order.customerName}
          </p>
          <p className="font-mono font-semibold text-neutral-800">{order.phone}</p>
          {heading.address ? <p className="mt-0.5 text-neutral-700 break-words">{heading.address}</p> : null}
          {heading.email ? <p className="text-[11px] text-neutral-500 break-all">{heading.email}</p> : null}
        </section>

        <section className="col-span-5 rounded-xl border border-neutral-200 bg-neutral-50/70 px-3.5 py-2.5 space-y-1">
          <p className="text-[10px] font-bold tracking-wider text-neutral-500 uppercase">
            {tx("Payment & Courier")}
          </p>
          <p>
            <span className="text-neutral-500">{tx("Payment:")} </span>
            <span className="font-semibold">
              {isPaymentMethod(order.paymentMethod)
                ? tx(PAYMENT_METHOD_LABEL[order.paymentMethod])
                : order.paymentMethod}
            </span>
            {" · "}
            <span className="font-semibold">
              {isPaymentStatus(order.paymentStatus)
                ? tx(PAYMENT_STATUS_LABEL[order.paymentStatus])
                : order.paymentStatus}
            </span>
          </p>
          {courier.length > 0 ? (
            <p className="break-words">
              {order.courierName.trim() ? (
                <span>
                  <span className="text-neutral-500">{tx("Courier:")} </span>
                  <span className="font-semibold">{order.courierName.trim()}</span>
                </span>
              ) : null}
              {order.courierName.trim() && order.trackingNumber.trim() ? " · " : null}
              {order.trackingNumber.trim() ? (
                <span className="font-mono font-bold">
                  {order.trackingNumber.trim()}
                </span>
              ) : null}
            </p>
          ) : null}
          <div className="flex items-baseline justify-between border-t border-neutral-200 pt-1">
            <span className="text-[11px] font-bold uppercase text-neutral-600">{tx("COD due")}</span>
            <span className={isA5 ? "text-base font-black tabular-nums text-neutral-950" : "text-lg font-black tabular-nums text-neutral-950"}>
              {formatTaka(order.dueAmount)}
            </span>
          </div>
        </section>
      </div>

      {/* Items Table */}
      <table className={isA5 ? "mt-3 w-full text-left" : "mt-4 w-full text-left"}>
        <thead>
          <tr className="border-y border-neutral-300 bg-neutral-100/80 text-[10px] font-bold uppercase tracking-wider text-neutral-600">
            <th className="px-2 py-1.5 w-8">#</th>
            <th className="px-2 py-1.5">{tx("Item")}</th>
            <th className="px-2 py-1.5">SKU</th>
            <th className="px-2 py-1.5 text-right">{tx("Qty")}</th>
            <th className="px-2 py-1.5 text-right">{tx("Unit price")}</th>
            <th className="px-2 py-1.5 text-right">{tx("Line total")}</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item, index) => (
            <tr
              key={`${item.title}-${index}`}
              className="border-b border-neutral-200/80 align-top"
            >
              <td className="px-2 py-1.5 font-mono text-neutral-500">{index + 1}</td>
              <td className="px-2 py-1.5 pr-3 break-words font-medium text-neutral-950">
                {item.title}
                {item.variantLabel.trim() ? (
                  <span className="block text-[10px] font-normal text-neutral-500">
                    {item.variantLabel}
                  </span>
                ) : null}
              </td>
              <td className="px-2 py-1.5 font-mono text-[11px] text-neutral-600">
                {item.sku.trim() || item.productIdShort || "—"}
              </td>
              <td className="px-2 py-1.5 text-right font-semibold tabular-nums">{item.quantity}</td>
              <td className="px-2 py-1.5 text-right tabular-nums">{formatTaka(item.unitPrice)}</td>
              <td className="px-2 py-1.5 text-right font-semibold tabular-nums">
                {formatTaka(item.lineTotal)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Bottom Horizontal Summary & Barcode Footer */}
      <footer className="mt-auto flex items-end justify-between gap-6 pt-4">
        <div className="min-w-0 flex-1 space-y-2">
          {order.notes.trim() ? (
            <p className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs break-words">
              <span className="font-bold">{tx("Note.")} </span>
              {order.notes}
            </p>
          ) : null}
          <div>
            <Barcode value={heading.orderNumber} height={isA5 ? 26 : 34} barWidth={1.4} />
            <p className="mt-0.5 font-mono text-[10px] text-neutral-700">{heading.orderNumber}</p>
            {whiteLabel && !order.hidePoweredBy ? (
              <p className="mt-0.5 text-[9px] text-neutral-400">Powered by Implesia</p>
            ) : null}
          </div>
        </div>

        <dl className={isA5 ? "w-56 shrink-0 space-y-0.5 rounded-xl border border-neutral-200 bg-neutral-50/70 px-3 py-2" : "w-68 shrink-0 space-y-1 rounded-xl border border-neutral-200 bg-neutral-50/70 px-4 py-3"}>
          <Row label={tx("Subtotal")} value={formatTaka(order.subtotal)} />
          <Row
            label={tx("Discount")}
            value={discount > 0 ? `−${formatTaka(discount)}` : formatTaka(0)}
          />
          <Row label={tx("Delivery")} value={formatTaka(order.shipping)} />
          <Row label={tx("Total")} value={formatTaka(order.total)} strong />
          <div className="flex items-baseline justify-between gap-3 border-t border-neutral-300 pt-1.5">
            <dt className="font-bold">{tx("COD due")}</dt>
            <dd className={isA5 ? "text-sm font-black tabular-nums" : "text-base font-black tabular-nums"}>
              {formatTaka(order.dueAmount)}
            </dd>
          </div>
        </dl>
      </footer>
    </article>
  );
}

/** Packing Slip: items & quantities only (NO prices, NO totals) for the parcel box. */
function PackingSlipSheet({
  order,
  size = "a4",
}: {
  order: PrintOrder;
  size?: "a4" | "a5" | "thermal80";
}) {
  const { tx } = useI18n();
  const thermal = size === "thermal80";
  const isA5 = size === "a5";
  const heading = invoiceHeading(order);
  const qrPayload = invoiceQrValue(order);
  const whiteLabel = isWhiteLabelOrder(order);
  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <article
      className={
        thermal
          ? "sheet-packing-slip sheet-thermal80 mx-auto flex w-[80mm] flex-col bg-white px-3 py-3 text-[11px] leading-snug text-neutral-950 shadow-sm ring-1 ring-neutral-200 print:mx-0 print:shadow-none print:ring-0"
          : isA5
            ? "sheet-packing-slip sheet-a5-landscape mx-auto flex min-h-[148mm] w-[210mm] flex-col bg-white px-7 py-5 text-[11px] leading-snug text-neutral-950 shadow-sm ring-1 ring-neutral-200 print:mx-0 print:min-h-[148mm] print:w-[210mm] print:max-w-none print:shadow-none print:ring-0"
            : "sheet-packing-slip sheet-a4-landscape mx-auto flex min-h-[210mm] w-[297mm] flex-col bg-white px-10 py-7 text-[13px] leading-snug text-neutral-950 shadow-sm ring-1 ring-neutral-200 print:mx-0 print:min-h-[210mm] print:w-[297mm] print:max-w-none print:shadow-none print:ring-0"
      }
    >
      <header className="flex items-start justify-between gap-3 border-b-2 border-neutral-900 pb-2.5">
        <OrderBrandHeader order={order} thermal={thermal} compact={isA5} />
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-xs font-black tracking-widest text-neutral-900 uppercase">
              {tx("Packing Slip")}
            </p>
            <p className="font-mono text-xs font-bold">{heading.orderNumber}</p>
            <p className="text-[11px] text-neutral-600">{heading.created}</p>
          </div>
          {!thermal && qrPayload ? <Qr value={qrPayload} moduleSize={2} /> : null}
        </div>
      </header>
      <section className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50/70 p-3 break-words">
        <p className="text-[10px] font-bold text-neutral-500 uppercase">{tx("Ship To")}</p>
        <p className="font-bold">{order.customerName}</p>
        <p className="font-mono">{order.phone}</p>
        {heading.address ? <p className="break-words">{heading.address}</p> : null}
      </section>
      <table className="mt-3 w-full text-left">
        <thead>
          <tr className="border-y border-neutral-300 bg-neutral-100/80 text-[10px] font-bold uppercase text-neutral-600">
            <th className="px-2 py-1.5">{tx("Item")}</th>
            {!thermal ? <th className="px-2 py-1.5">SKU</th> : null}
            <th className="px-2 py-1.5 text-right">{tx("Qty")}</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item, index) => (
            <tr
              key={`${item.title}-${index}`}
              className="border-b border-neutral-100 align-top"
            >
              <td className="px-2 py-1.5 pr-2 break-words">
                <span className="font-medium">{item.title}</span>
                {item.variantLabel.trim() ? (
                  <span className="block text-[10px] text-neutral-500">
                    {item.variantLabel}
                  </span>
                ) : null}
              </td>
              {!thermal ? (
                <td className="px-2 py-1.5 font-mono text-[11px]">{item.sku.trim() || "—"}</td>
              ) : null}
              <td className="px-2 py-1.5 text-right font-bold tabular-nums">{item.quantity}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex justify-between border-t border-neutral-300 pt-1.5 font-bold">
        <span>{tx("Total items")}</span>
        <span className="tabular-nums">{totalQty}</span>
      </div>
      {order.notes.trim() ? (
        <p className="mt-2 break-words text-xs">
          <span className="font-semibold">{tx("Note.")} </span>
          {order.notes}
        </p>
      ) : null}
      <footer className="mt-auto pt-4">
        <Barcode value={heading.orderNumber} height={thermal ? 24 : 34} />
        <p className="mt-1 font-mono text-[10px]">{heading.orderNumber}</p>
        {whiteLabel && !order.hidePoweredBy ? (
          <p className="mt-1 text-[9px] text-neutral-400">Powered by Implesia</p>
        ) : null}
      </footer>
    </article>
  );
}

/**
 * Thermal-printer-friendly shipping label in 2×3 in (`label2x3`) or 3×3 in (`label3x3`).
 * QR code always encodes Invoice ID / Order Number directly (never a shop URL).
 */
function LabelSheet({
  order,
  size = "label2x3",
}: {
  order: PrintOrder;
  size?: LabelLayout;
}) {
  const { tx } = useI18n();
  const label = packetLabelModel(order);
  const qrPayload = invoiceQrValue(order);
  const is3x3 = size === "label3x3";

  return (
    <article
      className={
        is3x3
          ? "sheet-label sheet-label-3x3 mx-auto flex h-[3in] w-[3in] flex-col justify-between overflow-hidden border border-neutral-900 bg-white p-2.5 text-[10px] leading-tight text-neutral-950 shadow-sm print:mx-0 print:border-0 print:shadow-none"
          : "sheet-label sheet-label-2x3 mx-auto flex h-[3in] w-[2in] flex-col justify-between overflow-hidden border border-neutral-900 bg-white p-2 text-[9px] leading-tight text-neutral-950 shadow-sm print:mx-0 print:border-0 print:shadow-none"
      }
    >
      {/* Top Header: Brand + Invoice ID */}
      <div className="flex shrink-0 items-center justify-between gap-1.5 border-b border-neutral-900 pb-1">
        <OrderBrandHeader order={order} compact />
        <div className="shrink-0 text-right">
          <p className="font-mono text-[9px] font-black tracking-tight text-neutral-950">
            {label.invoiceId || label.number}
          </p>
          {label.orderDate ? (
            <p className="text-[8px] text-neutral-600">{label.orderDate}</p>
          ) : null}
        </div>
      </div>

      {/* Recipient Block */}
      <div className="mt-1 min-h-0 flex-1 space-y-0.5 overflow-hidden">
        <p className="text-[8px] font-bold tracking-wider text-neutral-500 uppercase">
          {tx("Ship To")}
        </p>
        <p className={is3x3 ? "truncate text-xs font-extrabold text-neutral-950" : "truncate text-[10px] font-extrabold text-neutral-950"}>
          {label.customerName}
        </p>
        <p className={is3x3 ? "font-mono text-[11px] font-bold text-neutral-950" : "font-mono text-[10px] font-bold text-neutral-950"}>
          {label.phone}
        </p>
        {label.address ? (
          <p className={is3x3 ? "line-clamp-3 text-[9.5px] text-neutral-800 break-words" : "line-clamp-3 text-[8.5px] text-neutral-800 break-words"}>
            {label.address}
          </p>
        ) : null}
      </div>

      {/* High-Contrast COD Box + Courier / Tracking */}
      <div className="my-1 flex shrink-0 items-center justify-between gap-1.5 rounded border border-neutral-900 bg-neutral-950 px-2 py-1 text-white">
        <span className="text-[8px] font-bold uppercase tracking-wider">
          {tx("COD")} ({label.itemCount} {label.itemCount === 1 ? "pc" : "pcs"})
        </span>
        <span className={is3x3 ? "text-sm font-black tabular-nums" : "text-xs font-black tabular-nums"}>
          {formatTaka(label.dueAmount)}
        </span>
      </div>

      {label.courier ? (
        <p className="truncate font-mono text-[8.5px] font-bold text-neutral-800">
          {label.courier}
        </p>
      ) : null}

      {/* Bottom Barcode + QR (= Invoice ID / Order Number) */}
      <div className="mt-1 flex shrink-0 items-end justify-between gap-1.5 border-t border-neutral-300 pt-1">
        <div className="min-w-0 flex-1">
          <Barcode
            value={label.number}
            height={is3x3 ? 24 : 20}
            barWidth={is3x3 ? 1.15 : 0.9}
          />
          <p className="mt-0.5 truncate font-mono text-[8px] font-bold text-neutral-900">
            {label.number}
          </p>
        </div>
        {qrPayload ? (
          <div className="shrink-0">
            <Qr value={qrPayload} moduleSize={is3x3 ? 1.7 : 1.35} />
          </div>
        ) : null}
      </div>
    </article>
  );
}

function Row({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className={strong ? "font-semibold" : "text-neutral-600"}>{label}</dt>
      <dd className={strong ? "font-semibold tabular-nums" : "tabular-nums"}>{value}</dd>
    </div>
  );
}
