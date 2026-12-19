"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import {
  isInvoiceLayout,
  isLabelLayout,
  isPrintKind,
  resolveLabelLayout,
  resolvePrintLayout,
  type LabelLayout,
  type PrintKind,
  type PrintLayout,
} from "@/lib/admin/orders-desk";
import { bulkOrderStatus, getPrintData, markOrdersPrinted, type PrintOrder } from "@/lib/mart-api/orders-desk";
import { MartApiError } from "@/lib/mart-api/products";

import { printPdfFilename } from "@/lib/admin/download-print-pdf";

import { adminButtonClass } from "../../_components/admin-ui";
import { PrintDocuments } from "./print-documents";
import { useI18n } from "@/lib/i18n/provider";

export function PrintDesk() {
  const { locale, tx } = useI18n();
  const isBn = locale === "bn";
  const params = useSearchParams();
  const ids = (params.get("ids") ?? "").split(",").map((id) => id.trim()).filter(Boolean).slice(0, 100);
  const idKey = ids.join(",");
  const requestedKind = params.get("kind");
  const kind: PrintKind = isPrintKind(requestedKind) ? requestedKind : "both";
  const requestedLayout = params.get("layout");
  const requestedLabelLayout = params.get("labelLayout");

  // Graceful fallback: legacy `kind=label&layout=thermal80` resolves to `label2x3`.
  const layout: PrintLayout = resolvePrintLayout(kind, requestedLayout);
  const labelLayout: LabelLayout = resolveLabelLayout(
    kind === "label" ? requestedLayout : requestedLabelLayout,
  );

  const router = useRouter();
  const pathname = usePathname();
  const [orders, setOrders] = useState<PrintOrder[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [packing, setPacking] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const nextIds = idKey.split(",").filter(Boolean);
    if (nextIds.length === 0) return;
    let cancelled = false;
    void getPrintData(nextIds)
      .then((next) => {
        if (!cancelled) {
          setOrders(next.orders);
          setMissing(next.missing);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof MartApiError ? reason.message : "Could not load print data.");
      });
    return () => {
      cancelled = true;
    };
  }, [idKey]);

  function changeKind(next: string) {
    if (!isPrintKind(next)) return;
    const search = new URLSearchParams(params.toString());
    search.set("kind", next);
    if (next === "label") {
      search.set("layout", labelLayout);
      search.delete("labelLayout");
    } else if (!isInvoiceLayout(search.get("layout"))) {
      search.set("layout", "a4");
    }
    router.replace(`${pathname}?${search.toString()}`, { scroll: false });
  }

  function changeInvoiceLayout(next: string) {
    if (!isInvoiceLayout(next)) return;
    const search = new URLSearchParams(params.toString());
    search.set("layout", next);
    router.replace(`${pathname}?${search.toString()}`, { scroll: false });
  }

  function changeLabelLayout(next: string) {
    if (!isLabelLayout(next)) return;
    const search = new URLSearchParams(params.toString());
    if (kind === "label") {
      search.set("layout", next);
    } else {
      search.set("labelLayout", next);
    }
    router.replace(`${pathname}?${search.toString()}`, { scroll: false });
  }

  async function printNow() {
    const previousTitle = document.title;
    document.title = " ";
    const restore = () => {
      document.title = previousTitle;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
    window.setTimeout(restore, 1500);
    try {
      const result = await markOrdersPrinted(orders.map((order) => order.id));
      setNotice(result.missing.length ? `Printed. ${result.missing.length} orders were missing.` : "Marked as printed. You can print again.");
    } catch (reason) {
      setError(reason instanceof MartApiError ? reason.message : "Could not record the print.");
    }
  }

  async function downloadNow() {
    const root = document.getElementById("order-print");
    const sheets = [
      ...(root?.querySelectorAll<HTMLElement>(".sheet-invoice, .sheet-packing-slip, .sheet-label") ?? []),
    ];
    if (sheets.length === 0) return;
    setDownloading(true);
    setError(null);
    try {
      const { downloadPrintSheets } = await import("@/lib/admin/download-print-pdf");
      await downloadPrintSheets(
        sheets,
        printPdfFilename(kind, orders.map((order) => order.number)),
      );
    } catch (reason) {
      console.error("Download PDF failed", reason);
      setError(reason instanceof MartApiError ? reason.message : "Could not download the PDF.");
    } finally {
      setDownloading(false);
    }
  }

  async function markPacked() {
    setPacking(true);
    try {
      const results = await bulkOrderStatus("packed", orders.map((order) => order.id));
      const failed = results.filter((row) => !row.ok);
      setNotice(failed.length ? failed.map((row) => row.error).filter(Boolean).join(" ") : "Marked packed.");
    } catch (reason) {
      setError(reason instanceof MartApiError ? reason.message : "Could not mark these packed.");
    } finally {
      setPacking(false);
    }
  }

  return (
    <div className="min-w-0 space-y-4 print:space-y-0">
      <div className="print-toolbar flex flex-col gap-3 rounded-2xl bg-white p-4 ring-1 ring-neutral-200/90 print:hidden lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-neutral-900">{tx("Print")}</h1>
          <p className="mt-1 text-xs text-neutral-600 sm:text-sm">
            {isBn
              ? "হরিজন্টাল A4/A5 ইনভয়েস, ২×৩ বা ৩×৩ লেবেল, এবং প্যাকিং স্লিপ প্রিন্ট করুন। QR কোডে সরাসরি Invoice ID থাকে।"
              : "Print Horizontal A4/A5 invoices, 2×3 or 3×3 shipping labels, or packing slips. QR codes encode the Invoice ID."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={tx("What to print or download")}
            value={kind}
            onChange={(event) => changeKind(event.target.value)}
            className="h-9 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-800 sm:h-10 sm:text-sm"
          >
            <option value="invoice">{tx("Invoice only")}</option>
            <option value="packing_slip">{tx("Packing slip (no prices)")}</option>
            <option value="label">{tx("Label only")}</option>
            <option value="both">{tx("Invoice and label")}</option>
          </select>

          {kind !== "label" ? (
            <select
              aria-label={isBn ? "ইনভয়েস সাইজ" : "Invoice size"}
              value={isInvoiceLayout(layout) ? layout : "a4"}
              onChange={(event) => changeInvoiceLayout(event.target.value)}
              className="h-9 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-800 sm:h-10 sm:text-sm"
            >
              <option value="a4">{isBn ? "A4 হরিজন্টাল (297×210mm)" : "A4 Horizontal (297×210mm)"}</option>
              <option value="a5">{isBn ? "A5 হরিজন্টাল (210×148mm)" : "A5 Horizontal (210×148mm)"}</option>
              <option value="thermal80">{tx("80mm Thermal")}</option>
            </select>
          ) : null}

          {kind === "label" || kind === "both" ? (
            <select
              aria-label={isBn ? "লেবেল সাইজ" : "Label size"}
              value={labelLayout}
              onChange={(event) => changeLabelLayout(event.target.value)}
              className="h-9 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-800 sm:h-10 sm:text-sm"
            >
              <option value="label2x3">{isBn ? "লেবেল ২×৩ ইঞ্চি" : "Label 2×3 in"}</option>
              <option value="label3x3">{isBn ? "লেবেল ৩×৩ ইঞ্চি" : "Label 3×3 in"}</option>
            </select>
          ) : null}

          <button type="button" onClick={() => void printNow()} disabled={orders.length === 0} className={adminButtonClass.primary}>
            {tx("Print")}
          </button>
          <button type="button" onClick={() => void downloadNow()} disabled={downloading || orders.length === 0} className={adminButtonClass.secondary}>
            {downloading ? tx("Downloading…") : tx("Download PDF")}
          </button>
          <button type="button" onClick={() => void markPacked()} disabled={packing || orders.length === 0} className={adminButtonClass.secondary}>
            {packing ? tx("Saving…") : tx("Mark packed")}
          </button>
          <Link href="/admin/orders/ready-to-pack" className={adminButtonClass.secondary}>{tx("Back")}</Link>
        </div>
      </div>
      {notice ? <p role="status" className="print:hidden text-sm text-emerald-800">{notice}</p> : null}
      {error ? <p role="alert" className="print:hidden text-sm text-red-600">{error}</p> : null}
      {missing.length > 0 ? <p className="print:hidden text-sm text-amber-800">{missing.length} {tx("orders were not found.")}</p> : null}
      {ids.length === 0 ? <p className="text-sm text-neutral-600">{tx("Select orders to print.")}</p> : null}
      {orders.length > 0 ? (
        <PrintDocuments
          orders={orders}
          kind={kind}
          layout={layout}
          labelLayout={labelLayout}
        />
      ) : null}
    </div>
  );
}
