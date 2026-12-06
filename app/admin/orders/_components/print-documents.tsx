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
  return Boolean(order.dropshipperId);
}

function partnerTrackingQrUrl(order: PrintOrder): string | null {
  const raw = order.trackingPageUrl?.trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}${raw.startsWith("/") ? raw : `/${raw}`}`;
  }
  return raw;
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
        width={compact || thermal ? 160 : 240}
        height={compact || thermal ? 42 : 64}
        className={thermal ? "h-9 w-auto" : compact ? "h-12 w-auto" : "h-14 w-auto"}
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
              ? "h-8 max-w-[72px] shrink-0 object-contain"
              : compact
                ? "h-10 max-w-[110px] shrink-0 object-contain"
                : "h-12 max-w-[140px] shrink-0 object-contain"
          }
        />
      ) : null}
      <div className="min-w-0">
        <p
          className={
            thermal
              ? "break-words text-sm font-extrabold leading-tight text-neutral-950"
              : compact
                ? "truncate text-sm font-extrabold tracking-tight text-neutral-950"
                : "break-words text-lg font-extrabold tracking-tight text-neutral-950"
          }
        >
          {shopName}
        </p>
        {shopPhone ? (
          <p className={compact || thermal ? "text-[10px] text-neutral-600" : "text-xs text-neutral-600"}>
            {tx("Helpline:")} {shopPhone}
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
}: {
  orders: PrintOrder[];
  kind: "invoice" | "packing_slip" | "label" | "both";
  layout?: "a4" | "thermal80";
}) {
  const isThermal = layout === "thermal80" && kind !== "label";
  const pageRule =
    kind === "label"
      ? "@page { size: 4in 6in; margin: 0; }"
      : isThermal
        ? "@page { size: 80mm auto; margin: 0; }"
        : kind === "invoice" || kind === "packing_slip"
          ? "@page { size: A4; margin: 0; }"
          : `@page { margin: 0; }
           @page invoice { size: A4; margin: 0; }
           @page label { size: 4in 6in; margin: 0; }`;
  return (
    <div id="order-print" className="space-y-6 print:space-y-0">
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
          .sheet-a4 { width: 210mm !important; max-width: none !important; min-height: 297mm !important; }
          .sheet-thermal80 { width: 80mm !important; max-width: 80mm !important; min-height: auto !important; }
          .sheet-label { width: 4in !important; height: 6in !important; }
        }
      `}</style>
      {orders.map((order) => (
        <div key={order.id} className="space-y-6 print:contents">
          {kind === "invoice" || kind === "both" ? (
            <InvoiceSheet order={order} thermal={isThermal} />
          ) : null}
          {kind === "packing_slip" ? (
            <PackingSlipSheet order={order} thermal={isThermal} />
          ) : null}
          {kind === "label" || kind === "both" ? <LabelSheet order={order} /> : null}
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

function InvoiceSheet({ order, thermal = false }: { order: PrintOrder; thermal?: boolean }) {
  const { tx } = useI18n();
  const heading = invoiceHeading(order);
  const discount = order.manualDiscount + (order.couponDiscount ?? 0);
  const courier = [order.courierName.trim(), order.trackingNumber.trim()].filter(Boolean);
  const whiteLabel = isWhiteLabelOrder(order);
  const partnerQr = whiteLabel ? partnerTrackingQrUrl(order) : null;

  return (
    <article
      className={
        thermal
          ? "sheet-invoice sheet-thermal80 mx-auto flex w-[80mm] flex-col bg-white p-2.5 text-[11px] leading-snug text-neutral-950 shadow-sm ring-1 ring-neutral-200 print:mx-0 print:shadow-none print:ring-0"
          : "sheet-invoice sheet-a4 mx-auto flex min-h-[270mm] w-full max-w-[210mm] flex-col bg-white p-5 text-[13px] leading-snug text-neutral-950 shadow-sm ring-1 ring-neutral-200 print:mx-0 print:min-h-[297mm] print:w-[210mm] print:max-w-none print:shadow-none print:ring-0"
      }
    >
      <header className="flex items-start justify-between gap-3">
        <OrderBrandHeader order={order} thermal={thermal} />
        <p className="shrink-0 text-[11px] font-semibold tracking-wide text-neutral-500 uppercase">
          {tx("Invoice")}
        </p>
      </header>
      <div className="mt-2.5 grid gap-0.5">
        {heading.invoiceId ? (
          <p>
            <span className="text-neutral-500">{tx("Invoice ID")}: </span>
            <span className="font-semibold">{heading.invoiceId}</span>
          </p>
        ) : null}
        <p>
          <span className="text-neutral-500">{tx("Order no")}: </span>
          <span className="font-semibold">{heading.orderNumber}</span>
        </p>
      </div>
      <p className="mt-1 text-neutral-700">
        {tx("Created:")} {heading.created}
      </p>
      <section className="mt-2.5 break-words">
        <p className="font-semibold">{order.customerName}</p>
        <p>{order.phone}</p>
        {heading.email ? <p className="break-all">{heading.email}</p> : null}
        {heading.address ? <p className="break-words">{heading.address}</p> : null}
      </section>
      <table className="mt-3 w-full text-left">
        <thead>
          <tr className="border-b border-neutral-300 text-[10px] text-neutral-500">
            <th className="py-1 font-medium">{tx("Item")}</th>
            {!thermal ? <th className="py-1 font-medium">SKU</th> : null}
            {!thermal ? <th className="py-1 font-medium">{tx("Product ID")}</th> : null}
            <th className="py-1 text-right font-medium">{tx("Qty")}</th>
            {!thermal ? <th className="py-1 text-right font-medium">{tx("Unit price")}</th> : null}
            <th className="py-1 text-right font-medium">{tx("Line total")}</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item, index) => (
            <tr
              key={`${item.title}-${index}`}
              className="border-b border-neutral-100 align-top"
            >
              <td className="py-1 pr-2 break-words">
                {item.title}
                {item.variantLabel.trim() ? (
                  <span className="block text-[10px] text-neutral-500">
                    {item.variantLabel}
                  </span>
                ) : null}
              </td>
              {!thermal ? (
                <td className="py-1 pr-2 font-mono text-[11px]">{item.sku.trim() || "—"}</td>
              ) : null}
              {!thermal ? (
                <td className="py-1 pr-2 font-mono text-[11px]">
                  {item.productIdShort || "—"}
                </td>
              ) : null}
              <td className="py-1 text-right tabular-nums">{item.quantity}</td>
              {!thermal ? (
                <td className="py-1 text-right tabular-nums">{formatTaka(item.unitPrice)}</td>
              ) : null}
              <td className="py-1 text-right tabular-nums">{formatTaka(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl
        className={
          thermal
            ? "mt-2 w-full space-y-0.5 border-t border-neutral-200 pt-1.5"
            : "mt-2 ml-auto w-full max-w-[220px] space-y-0.5"
        }
      >
        <Row label={tx("Subtotal")} value={formatTaka(order.subtotal)} />
        <Row
          label={tx("Discount")}
          value={discount > 0 ? `−${formatTaka(discount)}` : formatTaka(0)}
        />
        <Row label={tx("Delivery")} value={formatTaka(order.shipping)} />
        <Row label={tx("Total")} value={formatTaka(order.total)} strong />
        <div className="flex items-baseline justify-between gap-3 border-t border-neutral-300 pt-1">
          <dt className="font-semibold">{tx("COD due")}</dt>
          <dd className={thermal ? "text-sm font-bold tabular-nums" : "text-base font-bold tabular-nums"}>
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
        <p className="mt-1 break-words">
          {order.courierName.trim() ? (
            <span>
              {tx("Courier:")} {order.courierName.trim()}
            </span>
          ) : null}
          {order.courierName.trim() && order.trackingNumber.trim() ? " · " : null}
          {order.trackingNumber.trim() ? (
            <span>
              {tx("Tracking ID:")} {order.trackingNumber.trim()}
            </span>
          ) : null}
        </p>
      ) : null}
      {order.notes.trim() ? (
        <p className="mt-1 break-words">
          <span className="font-semibold">{tx("Note.")} </span>
          {order.notes}
        </p>
      ) : null}
      <footer className="mt-auto flex items-end justify-between gap-3 pt-4">
        <div className="min-w-0">
          <Barcode value={heading.orderNumber} height={thermal ? 28 : 40} />
          <p className="mt-1 font-mono text-[10px]">{heading.orderNumber}</p>
          {whiteLabel && !order.hidePoweredBy ? (
            <p className="mt-1 text-[9px] text-neutral-400">Powered by Implesia</p>
          ) : null}
        </div>
        {!whiteLabel ? (
          <div className="flex flex-col items-center gap-1">
            <Qr value={heading.shopUrl} moduleSize={thermal ? 2 : 3} />
            <p className="text-center text-[10px]">{heading.shopCaption}</p>
          </div>
        ) : partnerQr ? (
          <div className="flex flex-col items-center gap-1">
            <Qr value={partnerQr} moduleSize={2} />
            <p className="text-center text-[9px] text-neutral-600">{tx("Track order")}</p>
          </div>
        ) : null}
      </footer>
    </article>
  );
}

/** Packing Slip: items & quantities only (NO prices, NO totals) for the parcel box. */
function PackingSlipSheet({ order, thermal = false }: { order: PrintOrder; thermal?: boolean }) {
  const { tx } = useI18n();
  const heading = invoiceHeading(order);
  const whiteLabel = isWhiteLabelOrder(order);
  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <article
      className={
        thermal
          ? "sheet-packing-slip sheet-thermal80 mx-auto flex w-[80mm] flex-col bg-white p-2.5 text-[11px] leading-snug text-neutral-950 shadow-sm ring-1 ring-neutral-200 print:mx-0 print:shadow-none print:ring-0"
          : "sheet-packing-slip sheet-a4 mx-auto flex min-h-[270mm] w-full max-w-[210mm] flex-col bg-white p-5 text-[13px] leading-snug text-neutral-950 shadow-sm ring-1 ring-neutral-200 print:mx-0 print:min-h-[297mm] print:w-[210mm] print:max-w-none print:shadow-none print:ring-0"
      }
    >
      <header className="flex items-start justify-between gap-3 border-b border-neutral-200 pb-2.5">
        <OrderBrandHeader order={order} thermal={thermal} />
        <p className="shrink-0 text-[11px] font-bold tracking-wide text-neutral-600 uppercase">
          {tx("Packing Slip")}
        </p>
      </header>
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <p>
          <span className="text-neutral-500">{tx("Order no")}: </span>
          <span className="font-mono font-bold">{heading.orderNumber}</span>
        </p>
        <p className="text-neutral-600">{heading.created}</p>
      </div>
      <section className="mt-2.5 rounded-lg border border-neutral-200 p-2.5 break-words">
        <p className="text-[10px] font-semibold text-neutral-500 uppercase">{tx("Ship To")}</p>
        <p className="font-semibold">{order.customerName}</p>
        <p>{order.phone}</p>
        {heading.address ? <p className="break-words">{heading.address}</p> : null}
      </section>
      <table className="mt-3 w-full text-left">
        <thead>
          <tr className="border-b border-neutral-300 text-[10px] text-neutral-500">
            <th className="py-1 font-medium">{tx("Item")}</th>
            {!thermal ? <th className="py-1 font-medium">SKU</th> : null}
            <th className="py-1 text-right font-medium">{tx("Qty")}</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item, index) => (
            <tr
              key={`${item.title}-${index}`}
              className="border-b border-neutral-100 align-top"
            >
              <td className="py-1.5 pr-2 break-words">
                <span className="font-medium">{item.title}</span>
                {item.variantLabel.trim() ? (
                  <span className="block text-[10px] text-neutral-500">
                    {item.variantLabel}
                  </span>
                ) : null}
              </td>
              {!thermal ? (
                <td className="py-1.5 pr-2 font-mono text-[11px]">{item.sku.trim() || "—"}</td>
              ) : null}
              <td className="py-1.5 text-right font-bold tabular-nums">{item.quantity}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex justify-between border-t border-neutral-300 pt-1.5 font-semibold">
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
        <Barcode value={heading.orderNumber} height={thermal ? 28 : 40} />
        <p className="mt-1 font-mono text-[10px]">{heading.orderNumber}</p>
        {whiteLabel && !order.hidePoweredBy ? (
          <p className="mt-1 text-[9px] text-neutral-400">Powered by Implesia</p>
        ) : null}
      </footer>
    </article>
  );
}

function LabelSheet({ order }: { order: PrintOrder }) {
  const { tx } = useI18n();
  const label = packetLabelModel(order);
  const whiteLabel = isWhiteLabelOrder(order);
  const qrValue = whiteLabel ? partnerTrackingQrUrl(order) : label.statusUrl;

  return (
    <article className="sheet-label mx-auto flex h-[6in] w-[4in] flex-col overflow-hidden bg-white p-3 text-[13px] leading-snug text-neutral-950 shadow-sm ring-1 ring-neutral-200 print:mx-0 print:shadow-none print:ring-0">
      <div className="flex shrink-0 items-start justify-between gap-2">
        <OrderBrandHeader order={order} compact />
        {label.invoiceId ? (
          <p className="shrink-0 pt-1 text-[11px] text-neutral-600">{label.invoiceId}</p>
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
        {label.address ? <p className="max-w-full break-words">{label.address}</p> : null}
        <p className="mt-3">
          {tx("COD amount")}{" "}
          <span className="text-xl font-bold tabular-nums">{formatTaka(label.dueAmount)}</span>
        </p>
        <p>
          {label.itemCount} {label.itemCount === 1 ? "item" : "items"}
        </p>
      </div>
      {label.courier ? <p className="mt-1 shrink-0 truncate">{label.courier}</p> : null}
      <div className="mt-2 flex shrink-0 items-end justify-between gap-3">
        {label.orderDate ? (
          <p className="whitespace-nowrap text-xs text-neutral-600">{label.orderDate}</p>
        ) : (
          <span />
        )}
        {qrValue ? (
          <div className="shrink-0">
            <Qr value={qrValue} moduleSize={2} />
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
