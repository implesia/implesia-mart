"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { PrintDocuments } from "@/app/admin/orders/_components/print-documents";
import { printPdfFilename } from "@/lib/admin/download-print-pdf";
import {
  isPrintKind,
  isPrintLayout,
  type PrintKind,
  type PrintLayout,
} from "@/lib/admin/orders-desk";
import type { PrintOrder } from "@/lib/admin/print-sheet";
import { useI18n } from "@/lib/i18n/provider";
import { getDropshipperPrintData } from "@/lib/mart-api/dropshipper";

function PartnerPrintDeskContent() {
  const { tx } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const ids = (params.get("ids") ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
    .slice(0, 100);
  const idKey = ids.join(",");
  const requestedKind = params.get("kind");
  const kind: PrintKind = isPrintKind(requestedKind) ? requestedKind : "invoice";
  const requestedLayout = params.get("layout");
  const layout: PrintLayout = isPrintLayout(requestedLayout) ? requestedLayout : "a4";

  const [orders, setOrders] = useState<PrintOrder[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [loadedKey, setLoadedKey] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const loading = Boolean(idKey) && loadedKey !== idKey;

  useEffect(() => {
    const nextIds = idKey.split(",").filter(Boolean);
    if (nextIds.length === 0) return;
    let cancelled = false;
    void getDropshipperPrintData(nextIds)
      .then((res) => {
        if (!cancelled) {
          setOrders(res.orders);
          setMissing(res.missing);
          setError(null);
          setLoadedKey(idKey);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load print data.");
          setLoadedKey(idKey);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [idKey]);

  function updateParam(key: "kind" | "layout", value: string) {
    const search = new URLSearchParams(params.toString());
    search.set(key, value);
    router.replace(`${pathname}?${search.toString()}`, { scroll: false });
  }

  function printNow() {
    const previousTitle = document.title;
    document.title = " ";
    const restore = () => {
      document.title = previousTitle;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
    window.setTimeout(restore, 1500);
  }

  async function downloadNow() {
    const root = document.getElementById("order-print");
    const sheets = [
      ...(root?.querySelectorAll<HTMLElement>(
        ".sheet-invoice, .sheet-packing-slip, .sheet-label",
      ) ?? []),
    ];
    if (sheets.length === 0) return;
    setDownloading(true);
    setError(null);
    try {
      const { downloadPrintSheets } = await import("@/lib/admin/download-print-pdf");
      await downloadPrintSheets(
        sheets,
        printPdfFilename(
          kind,
          orders.map((o) => o.number),
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download PDF.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-4 print:space-y-0">
      <div className="print-toolbar flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs print:hidden sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            {tx("Partner Branded Invoice & Packing Slip")}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {tx(
              "Prints with your shop name, logo, and helpline (A4 or 80mm thermal). No wholesale prices or internal details are ever shown.",
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={tx("Document type")}
            value={kind}
            onChange={(e) => updateParam("kind", e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
          >
            <option value="invoice">{tx("Invoice (with prices)")}</option>
            <option value="packing_slip">{tx("Packing slip (no prices)")}</option>
            <option value="label">{tx("Parcel label (4×6)")}</option>
            <option value="both">{tx("Invoice + Label")}</option>
          </select>
          {kind !== "label" ? (
            <select
              aria-label={tx("Paper layout")}
              value={layout}
              onChange={(e) => updateParam("layout", e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
            >
              <option value="a4">{tx("A4 (210mm)")}</option>
              <option value="thermal80">{tx("80mm Thermal")}</option>
            </select>
          ) : null}
          <button
            type="button"
            disabled={orders.length === 0}
            onClick={printNow}
            className="rounded-xl bg-[#0b5e56] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#094c45] disabled:opacity-50"
          >
            {tx("Print")}
          </button>
          <button
            type="button"
            disabled={downloading || orders.length === 0}
            onClick={() => void downloadNow()}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {downloading ? tx("Downloading…") : tx("Download PDF")}
          </button>
          <Link
            href="/dropshipper/orders"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            {tx("Back")}
          </Link>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700 print:hidden">
          {error}
        </div>
      ) : null}
      {missing.length > 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 print:hidden">
          {missing.length} {tx("order(s) were skipped because they were not found.")}
        </div>
      ) : null}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 print:hidden">
          {tx("Loading printable documents...")}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 print:hidden">
          {tx("Select one or more orders from My Orders to print.")}
        </div>
      ) : (
        <PrintDocuments orders={orders} kind={kind} layout={layout} />
      )}
    </div>
  );
}

export default function DropshipperOrdersPrintPage() {
  return (
    <Suspense
      fallback={<div className="h-40 animate-pulse rounded-2xl bg-white" aria-busy="true" />}
    >
      <PartnerPrintDeskContent />
    </Suspense>
  );
}
