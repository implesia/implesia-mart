"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import { getNegativeWalletState } from "@/lib/dropshipper/helpers";
import {
  getDropshipperWallet,
  listDropshipOrders,
  type DropshipOrderSummary,
  type DropshipperWalletSummary,
} from "@/lib/mart-api/dropshipper";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { useDropshipperPortal } from "./_components/dropshipper-shell";

export default function DropshipperOverviewPage() {
  const { profile } = useDropshipperPortal();
  const [wallet, setWallet] = useState<DropshipperWalletSummary | null>(null);
  const [recentOrders, setRecentOrders] = useState<DropshipOrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [w, o] = await Promise.all([
          getDropshipperWallet(),
          listDropshipOrders({ page: 1, pageSize: 6 }),
        ]);
        if (!active) return;
        setWallet(w);
        setRecentOrders(o.items);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load dashboard.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const negState = wallet
    ? getNegativeWalletState(wallet.availableBalance, wallet.negativeWalletLimit)
    : null;

  const progressPct = wallet
    ? Math.min(
        100,
        Math.round(
          (wallet.deliveredCount / Math.max(1, wallet.trustedDeliveryThreshold)) * 100,
        ),
      )
    : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Welcome back, {profile.shopName}
          </h1>
          <p className="text-xs text-slate-500">
            Track your wholesale orders, T+{wallet?.payoutUnlockDays ?? 3} profit maturity, and
            delivery success rate.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dropshipper/catalog"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MaterialIcon name="inventory_2" className="text-[16px]" />
            Browse Catalog
          </Link>
          <Link
            href="/dropshipper/orders/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700"
          >
            <MaterialIcon name="add_shopping_cart" className="text-[16px]" />
            Quick Order
          </Link>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Negative Wallet Alert Banner */}
      {negState && negState.isNegative ? (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm",
            negState.isBlocked
              ? "border-rose-300 bg-rose-50 text-rose-900"
              : "border-amber-200 bg-amber-50 text-amber-900",
          )}
        >
          <div className="flex items-center gap-2.5">
            <MaterialIcon name="warning" className="text-[20px] shrink-0" />
            <div>
              <p className="font-bold">
                {negState.isBlocked
                  ? "New Orders Paused — Negative Wallet Limit Reached"
                  : "Negative Wallet Balance Notice"}
              </p>
              <p className="text-xs">
                Your available balance is{" "}
                <span className="font-bold">{formatTaka(wallet?.availableBalance ?? 0)}</span> due
                to RTO deductions. Top up at least{" "}
                <span className="font-bold">{formatTaka(negState.amountNeededToClear)}</span> to
                clear dues.
              </p>
            </div>
          </div>
          <Link
            href="/dropshipper/wallet?tab=topup"
            className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            Top-Up Now
          </Link>
        </div>
      ) : null}

      {/* 4 KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Available Balance</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <MaterialIcon name="account_balance_wallet" className="text-[18px]" />
            </span>
          </div>
          <p
            className={cn(
              "mt-2 text-2xl font-bold tabular-nums",
              (wallet?.availableBalance ?? 0) < 0 ? "text-rose-600" : "text-emerald-700",
            )}
          >
            {loading ? "—" : formatTaka(wallet?.availableBalance ?? 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Min withdrawal: {formatTaka(wallet?.minWithdrawalAmount ?? 500)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">
              Pending Profit (T+{wallet?.payoutUnlockDays ?? 3})
            </p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <MaterialIcon name="schedule" className="text-[18px]" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700 tabular-nums">
            {loading ? "—" : formatTaka(wallet?.pendingBalance ?? 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Total earned: {formatTaka(wallet?.totalEarned ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Active Orders</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <MaterialIcon name="local_shipping" className="text-[18px]" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {loading ? "—" : String(wallet?.activeOrdersCount ?? 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {wallet?.tier === "new"
              ? `Limit: ${wallet.newSellerMaxActiveOrders} active (New Seller)`
              : "Unlimited active orders"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Delivered &amp; RTO %</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <MaterialIcon name="verified" className="text-[18px]" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {loading ? "—" : `${wallet?.deliveredCount ?? 0}`}
            <span className="ml-1.5 text-sm font-semibold text-slate-500">
              · {(wallet?.rtoRate ?? 0).toFixed(1)}% RTO
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {wallet?.returnedCount ?? 0} returned parcel(s)
          </p>
        </div>
      </div>

      {/* New Seller Tier Progress Bar */}
      {wallet && wallet.tier === "new" ? (
        <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/80 to-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-indigo-900">
              <MaterialIcon name="workspace_premium" className="text-[18px] text-indigo-600" />
              New Seller Tier Progress
            </div>
            <span className="font-bold text-indigo-700 tabular-nums">
              {wallet.deliveredCount} / {wallet.trustedDeliveryThreshold} deliveries to unlock
              unlimited active orders
            </span>
          </div>
          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-indigo-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </section>
      ) : null}

      {/* Recent Orders Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900">Recent Dropship Orders</h2>
          <Link
            href="/dropshipper/orders"
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            View All →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold text-slate-500">
                <th className="px-4 py-2.5">Order #</th>
                <th className="px-4 py-2.5">Customer</th>
                <th className="px-4 py-2.5 text-right">COD Total</th>
                <th className="px-4 py-2.5 text-right">Your Profit</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-400">
                    Loading recent orders...
                  </td>
                </tr>
              ) : recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-500">
                    No dropship orders yet.{" "}
                    <Link href="/dropshipper/catalog" className="font-semibold text-indigo-600 underline">
                      Browse catalog
                    </Link>{" "}
                    to place your first order!
                  </td>
                </tr>
              ) : (
                recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5">
                      <p className="font-mono text-xs font-bold text-slate-900">{order.number}</p>
                      <p className="text-[11px] text-slate-400">
                        {formatDhakaDateTime(order.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-2.5">
                      <p className="text-xs font-semibold text-slate-800">{order.customerName}</p>
                      <p className="text-[11px] text-slate-500">
                        {order.phone} · {order.district}
                      </p>
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs font-semibold tabular-nums text-slate-800">
                      {formatTaka(order.customerTotal)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs font-bold tabular-nums text-emerald-700">
                      +{formatTaka(order.profitAmount)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-700">
                        {order.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
