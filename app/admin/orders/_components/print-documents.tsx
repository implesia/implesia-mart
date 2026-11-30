"use client";

import { code128Svg } from "@/lib/admin/barcode";
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  isPaymentMethod,
  isPaymentStatus,
} from "@/lib/admin/orders-desk";
import {
  invoiceHeading,
  packetLabelModel,
  type PrintOrder,
} from "@/lib/admin/print-sheet";
import { qrSvg } from "@/lib/admin/qr";
import { mediaUrl } from "@/lib/mart-api/products";
import { formatTaka } from "@/lib/mart-mock/store";
import { useI18n } from "@/lib/i18n/provider";

const LOGO = "/images/common/logo.png";

function isWhiteLabelOrder(order: PrintOrder): boolean {
  return Boolean(order.dropshipperId && order.whiteLabelShopName?.trim());
}

function OrderBrandHeader({
  order,
  compact = false,
}: {
  order: PrintOrder;
  compact?: boolean;
}) {
  const { tx } = useI18n();
  if (!isWhiteLabelOrder(order)) {
    return (
      <BrandLogo
        width={compact ? 200 : 240}
        height={compact ? 52 : 64}
        className={compact ? "h-12 w-auto" : "h-14 w-auto"}
      />
    );
  }
  const shopName = order.whiteLabelShopName?.trim() || "";
  const shopPhone = order.whiteLabelShopPhone?.trim() || "";
  const logoSrc = order.whiteLabelLogoUrl?.trim()
    ? mediaUrl(order.whiteLabelLogoUrl.trim())
    : "";
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {logoSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoSrc}
          alt={shopName}
          className={compact ? "h-10 max-w-[110px] object-contain" : "h-12 max-w-[140px] object-contain"}
        />
      ) : null}
      <div className="min-w-0">
        <p
          className={
            compact
              ? "truncate text-sm font-extrabold tracking-tight text-neutral-950"
              : "truncate text-lg font-extrabold tracking-tight text-neutral-950"
          }
        >
          {shopName}
        </p>
        {shopPhone ? (
          <p className={compact ? "text-[10px] text-neutral-600" : "text-xs text-neutral-600"}>
            {tx("Helpline:")} {shopPhone}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function PrintDocuments({
  orders,
  kind,
}: {
  orders: PrintOrder[];
  kind: "invoice" | "label" | "both";
}) {
  const pageRule =
    kind === "label"
      ? "@page { size: 4in 6in; margin: 0; }"
      : kind === "invoice"
        ? "@page { size: A4; margin: 0; }"
        : `@page { margin: 0; }
           @page invoice { size: A4; margin: 0; }
           @page label { size: 4in 6in; margin: 0; }`;
  return (
    <div id="order-print" className="space-y-6 print:space-y-0">
      <style>{`
        ${pageRule}
        .sheet-invoice { page: invoice; break-after: page; }
        .sheet-label { page: label; break-after: page; }
        #order-print > :last-child .sheet-invoice:last-of-type,
        #order-print > :last-child .sheet-label:last-of-type,
        #order-print > .sheet-invoice:last-child,
        #order-print > .sheet-label:last-child { break-after: auto; }
        @media print {
          html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .sheet-invoice, .sheet-label {
            box-shadow: none !important;
            outline: none !important;
            margin: 0 !important;
          }
          .sheet-invoice { width: 210mm !important; max-width: none !important; min-height: 297mm !important; }
          .sheet-label { width: 4in !important; height: 6in !important; }
        }
      `}</style>
      {orders.map((order) => (
        <div key={order.id} className="space-y-6 print:contents">
          {kind !== "label" ? <InvoiceSheet order={order} /> : null}
          {kind !== "invoice" ? <LabelSheet order={order} /> : null}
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
  height = 40,
  className = "",
}: {
  value: string;
  height?: number;
  className?: string;
}) {
  let svg = "";
  try {
    svg = code128Svg(value, { barWidth: 1.6, height });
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

function InvoiceSheet({ order }: { order: PrintOrder }) {
  const { tx } = useI18n();
  const heading = invoiceHeading(order);
  const discount = order.manualDiscount + (order.couponDiscount ?? 0);
  const courier = [
    order.courierName.trim(),
    order.trackingNumber.trim(),
  ].filter(Boolean);
  return (
    <article className="sheet-invoice mx-auto flex min-h-[270mm] w-full max-w-[210mm] flex-col bg-white p-5 text-[13px] leading-snug text-neutral-950 shadow-sm ring-1 ring-neutral-200 print:mx-0 print:min-h-[297mm] print:w-[210mm] print:max-w-none print:shadow-none print:ring-0">
      <header className="flex items-start justify-between gap-4">
        <OrderBrandHeader order={order} />
        <p className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">
          {tx("Invoice")}
        </p>
      </header>
      <div className="mt-3 grid gap-0.5">
        <p>
          <span className="text-neutral-500">{tx("Invoice ID")}</span>
        </p>
        <p className="font-semibold">{heading.invoiceId || "—"}</p>
        <p className="mt-1 text-neutral-500">{tx("Order no")}</p>
        <p className="font-semibold">{heading.orderNumber}</p>
      </div>
      <p className="mt-2 text-neutral-700">{tx("Created:")} {heading.created}</p>
      {/* TODO: Add estimated delivery */}
      {/* {heading.estimatedDelivery ? (
        <p className="text-neutral-700">
          Estimated delivery: {heading.estimatedDelivery}
        </p>
      ) : null} */}
      <section className="mt-3">
        <p className="font-semibold">{order.customerName}</p>
        <p>{order.phone}</p>
        {heading.email ? <p>{heading.email}</p> : null}
        {heading.address ? <p>{heading.address}</p> : null}
      </section>
      <table className="mt-3 w-full text-left">
        <thead>
          <tr className="border-b border-neutral-300 text-[11px] text-neutral-500">
            <th className="py-1 font-medium">{tx("Item")}</th>
            <th className="py-1 font-medium">SKU</th>
            <th className="py-1 font-medium">{tx("Product ID")}</th>
            <th className="py-1 text-right font-medium">{tx("Qty")}</th>
            <th className="py-1 text-right font-medium">{tx("Unit price")}</th>
            <th className="py-1 text-right font-medium">{tx("Line total")}</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item, index) => (
            <tr
              key={`${item.title}-${index}`}
              className="border-b border-neutral-100 align-top"
            >
              <td className="py-1 pr-2">
                {item.title}
                {item.variantLabel.trim() ? (
                  <span className="block text-[11px] text-neutral-500">
                    {item.variantLabel}
                  </span>
                ) : null}
              </td>
              <td className="py-1 pr-2 font-mono text-[11px]">
                {item.sku.trim() || "—"}
              </td>
              <td className="py-1 pr-2 font-mono text-[11px]">
                {item.productIdShort || "—"}
              </td>
              <td className="py-1 text-right tabular-nums">{item.quantity}</td>
              <td className="py-1 text-right tabular-nums">
                {formatTaka(item.unitPrice)}
              </td>
              <td className="py-1 text-right tabular-nums">
                {formatTaka(item.lineTotal)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="mt-2 ml-auto w-full max-w-[220px] space-y-0.5">
        <Row label={tx("Subtotal")} value={formatTaka(order.subtotal)} />
        <Row
          label={tx("Discount")}
          value={discount > 0 ? `−${formatTaka(discount)}` : formatTaka(0)}
        />
        <Row label={tx("Delivery")} value={formatTaka(order.shipping)} />
        <Row label={tx("Total")} value={formatTaka(order.total)} strong />
        <div className="flex items-baseline justify-between gap-3 border-t border-neutral-300 pt-1">
          <dt className="font-semibold">{tx("COD due")}</dt>
          <dd className="text-base font-bold tabular-nums">
            {formatTaka(order.dueAmount)}
          </dd>
        </div>
      </dl>
      <p className="mt-2">
        {tx("Payment:")}{" "}
        {isPaymentMethod(order.paymentMethod)
          ? tx(PAYMENT_METHOD_LABEL[order.paymentMethod])
          : order.paymentMethod}
        {" · "}
        {isPaymentStatus(order.paymentStatus)
          ? tx(PAYMENT_STATUS_LABEL[order.paymentStatus])
          : order.paymentStatus}
      </p>
      {courier.length > 0 ? (
        <p className="mt-1">
          {order.courierName.trim() ? (
            <span>{tx("Courier:")} {order.courierName.trim()}</span>
          ) : null}
          {order.courierName.trim() && order.trackingNumber.trim()
            ? " · "
            : null}
          {order.trackingNumber.trim() ? (
            <span>{tx("Tracking ID:")} {order.trackingNumber.trim()}</span>
          ) : null}
        </p>
      ) : null}
      {order.notes.trim() ? (
        <p className="mt-1">
          <span className="font-semibold">{tx("Note.")} </span>
          {order.notes}
        </p>
      ) : null}
      <footer className="mt-auto flex items-end justify-between gap-4 pt-4">
        <div className="min-w-0">
          <Barcode value={heading.orderNumber} />
          <p className="mt-1 font-mono text-[11px]">{heading.orderNumber}</p>
        </div>
        {!isWhiteLabelOrder(order) ? (
          <div className="flex flex-col items-center gap-1">
            <Qr value={heading.shopUrl} moduleSize={3} />
            <p className="text-center text-[11px]">{heading.shopCaption}</p>
          </div>
        ) : null}
      </footer>
    </article>
  );
}

function LabelSheet({ order }: { order: PrintOrder }) {
  const { tx } = useI18n();
  const label = packetLabelModel(order);
  return (
    <article className="sheet-label mx-auto flex h-[6in] w-[4in] flex-col overflow-hidden bg-white p-3 text-[13px] leading-snug text-neutral-950 shadow-sm ring-1 ring-neutral-200 print:mx-0 print:shadow-none print:ring-0">
      <div className="flex shrink-0 items-start justify-between gap-2">
        <OrderBrandHeader order={order} compact />
        {label.invoiceId ? (
          <p className="shrink-0 pt-1 text-[11px] text-neutral-600">
            {label.invoiceId}
          </p>
        ) : null}
      </div>
      <div className="mt-2 flex min-h-0 flex-1 flex-col items-center overflow-hidden text-center">
        <p className="text-base font-semibold">{label.number}</p>
        <Barcode
          value={label.number}
          height={36}
          className="mx-auto flex justify-center [&_svg]:block"
        />
        <p className="mt-2 font-semibold">{label.customerName}</p>
        <p>{label.phone}</p>
        {label.address ? <p className="max-w-full">{label.address}</p> : null}
        <p className="mt-3">
          {tx("COD amount")}{" "}
          <span className="text-xl font-bold tabular-nums">
            {formatTaka(label.dueAmount)}
          </span>
        </p>
        <p>
          {label.itemCount} {label.itemCount === 1 ? "item" : "items"}
        </p>
      </div>
      {label.courier ? (
        <p className="mt-1 shrink-0 truncate">{label.courier}</p>
      ) : null}
      <div className="mt-2 flex shrink-0 items-end justify-between gap-3">
        {label.orderDate ? (
          <p className="whitespace-nowrap text-xs text-neutral-600">
            {label.orderDate}
          </p>
        ) : (
          <span />
        )}
        <div className="shrink-0">
          <Qr value={label.statusUrl} moduleSize={2} />
        </div>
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
      <dd className={strong ? "font-semibold tabular-nums" : "tabular-nums"}>
        {value}
      </dd>
    </div>
  );
}
