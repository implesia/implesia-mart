"use client";

import { useEffect, useState } from "react";

import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import { useI18n } from "@/lib/i18n/provider";
import {
  getPartnerBillingHistory,
  type PartnerBillingHistoryItem,
} from "@/lib/mart-api/dropshipper-portal-ux";
import { formatTaka } from "@/lib/mart-mock/store";

export function BillingHistoryCard({ reloadKey = 0 }: { reloadKey?: number }) {
  const { tx } = useI18n();
  const [items, setItems] = useState<PartnerBillingHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await getPartnerBillingHistory();
        if (active) setItems(res.items);
      } catch {
        /* ignore */
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <h2 className="text-sm font-bold text-slate-900">{tx("Payment & Renewal History")}</h2>
      {loading && items.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">{tx("Loading payment history...")}</p>
      ) : items.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">{tx("No subscription payments recorded yet.")}</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-semibold">{tx("Date (Dhaka)")}</th>
                <th className="py-2 pr-3 font-semibold">{tx("Plan")}</th>
                <th className="py-2 pr-3 font-semibold">{tx("Amount")}</th>
                <th className="py-2 pr-3 font-semibold">{tx("Method / TrxID")}</th>
                <th className="py-2 font-semibold">{tx("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it) => (
                <tr key={it.id}>
                  <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">
                    {formatDhakaDateTime(it.created_at)}
                  </td>
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">
                    {it.plan_name} ({it.billing_cycle})
                  </td>
                  <td className="py-2.5 pr-3 font-bold text-slate-900">{formatTaka(it.amount)}</td>
                  <td className="py-2.5 pr-3 text-slate-600">
                    <span className="uppercase">{it.payment_method}</span>
                    {it.transaction_id ? ` · ${it.transaction_id}` : ""}
                  </td>
                  <td className="py-2.5 capitalize font-semibold text-slate-700">{it.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
