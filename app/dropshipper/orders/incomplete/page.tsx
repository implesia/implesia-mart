"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import {
  listIncompleteOrders,
  updateIncompleteOrderStatus,
  type IncompleteOrder,
} from "@/lib/mart-api/dropshipper-hybrid";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { useDropshipperPortal } from "../../_components/dropshipper-shell";
import { useI18n } from "@/lib/i18n/provider";

const TABS = [
  { value: "", label: "All" },
  { value: "open", label: "Open" },
  { value: "contacted", label: "Contacted" },
  { value: "converted", label: "Converted" },
  { value: "dismissed", label: "Dismissed" },
];

function whatsappHref(phone: string, name: string): string {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.startsWith("88") ? digits : `88${digits}`;
  const text = encodeURIComponent(
    `Assalamu Alaikum ${name || ""}! We noticed you started an order on our store. Would you like us to confirm it for you?`,
  );
  return `https://wa.me/${normalized}?text=${text}`;
}

export default function DropshipperIncompleteOrdersPage() {
  const { tx } = useI18n();
  const { subscription } = useDropshipperPortal();
  const allowed = subscription?.plan.allow_incomplete_recovery ?? false;

  const [statusFilter, setStatusFilter] = useState("open");
  const [items, setItems] = useState<IncompleteOrder[]>([]);
  const [loading, setLoading] = useState(allowed);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const rows = await listIncompleteOrders(statusFilter || undefined);
        if (active) setItems(rows);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load incomplete checkouts.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [allowed, reloadTick, statusFilter]);

  async function setStatus(id: string, next: IncompleteOrder["status"]) {
    setBusyId(id);
    setError("");
    try {
      await updateIncompleteOrderStatus(id, next);
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyId(null);
    }
  }

  if (!allowed) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-[#2bc0b5]/50 bg-white p-8 text-center shadow-2xs space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#d6f7f5] text-[#0b5e56]">
          <MaterialIcon name="shopping_cart_checkout" className="text-[26px]" />
        </div>
        <h1 className="text-lg font-extrabold text-slate-900">
          {tx("Recover Abandoned Checkouts Automatically")}
        </h1>
        <p className="text-xs leading-relaxed text-slate-600">
          {tx("Incomplete Checkout Recovery captures shopper phone numbers & cart items when they drop off mid-checkout on your storefront, so you can call or WhatsApp them and convert lost ad traffic into confirmed orders.")}
        </p>
        <div className="pt-2">
          <Link
            href="/dropshipper/billing"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b5e56] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#094c45]"
          >
            <MaterialIcon name="workspace_premium" className="text-[16px]" />
            {tx("Upgrade to Growth Plan")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {tx("Incomplete Checkout Recovery")}
          </h1>
          <p className="text-xs text-slate-500">
            {tx("Call or WhatsApp shoppers who entered their phone on your storefront checkout and convert them in 1 click.")}
          </p>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setStatusFilter(t.value)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
              statusFilter === t.value
                ? "bg-[#0b5e56] text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200/70",
            )}
          >
            {tx(t.label)}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold text-slate-500">
                <th className="px-4 py-2.5">{tx("Captured")}</th>
                <th className="px-4 py-2.5">{tx("Shopper")}</th>
                <th className="px-4 py-2.5 text-right">{tx("Est. Cart Total")}</th>
                <th className="px-4 py-2.5">{tx("Status")}</th>
                <th className="px-4 py-2.5 text-right">{tx("Recovery Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-400">
                    {tx("Loading incomplete checkouts...")}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-500">
                    {tx("No incomplete checkouts in this tab.")}
                  </td>
                </tr>
              ) : (
                items.map((row) => {
                  const convertParams = new URLSearchParams({
                    incomplete_id: row.id,
                    name: row.customer_name || "",
                    phone: row.phone || "",
                    district: row.district || "Dhaka",
                    area: row.area || "",
                    address: row.address || "",
                  });
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 text-[11px] text-slate-500">
                        <p className="font-semibold text-slate-800">
                          {formatDhakaDateTime(row.created_at)}
                        </p>
                        {row.source_path ? (
                          <p className="truncate max-w-[160px] text-[10px] text-slate-400">
                            {row.source_path}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="text-xs font-semibold text-slate-900">
                          {row.customer_name || tx("Unnamed Shopper")}
                        </p>
                        <p className="font-mono text-[11px] text-slate-600">{row.phone}</p>
                        {row.district || row.address ? (
                          <p className="text-[10px] text-slate-400">
                            {[row.address, row.area, row.district].filter(Boolean).join(", ")}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs font-bold tabular-nums text-slate-900">
                        {formatTaka(row.estimated_total)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase",
                            row.status === "open"
                              ? "bg-amber-100 text-amber-800"
                              : row.status === "converted"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-100 text-slate-600",
                          )}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <a
                            href={`tel:${row.phone}`}
                            onClick={() => {
                              if (row.status === "open") void setStatus(row.id, "contacted");
                            }}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {tx("Call")}
                          </a>
                          <a
                            href={whatsappHref(row.phone, row.customer_name)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              if (row.status === "open") void setStatus(row.id, "contacted");
                            }}
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            {tx("WhatsApp")}
                          </a>
                          <Link
                            href={`/dropshipper/orders/new?${convertParams.toString()}`}
                            className="rounded-lg bg-[#0b5e56] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#094c45]"
                          >
                            {tx("Convert to Order")}
                          </Link>
                          {row.status !== "dismissed" ? (
                            <button
                              type="button"
                              disabled={busyId === row.id}
                              onClick={() => void setStatus(row.id, "dismissed")}
                              className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100"
                            >
                              {tx("Dismiss")}
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
