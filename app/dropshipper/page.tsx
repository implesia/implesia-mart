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
import {
  getPartnerMarketingStats,
  type PartnerMarketingStats,
} from "@/lib/mart-api/dropshipper-marketing";
import { mediaUrl } from "@/lib/mart-api/media-url";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { useDropshipperPortal } from "./_components/dropshipper-shell";
import { OnboardingChecklistCard } from "./_components/onboarding-checklist-card";
import { useI18n } from "@/lib/i18n/provider";

export default function DropshipperOverviewPage() {
  const { tx } = useI18n();
  const { profile, analyticsOverview, subscription, storeSlug, storePublished } =
    useDropshipperPortal();
  const [wallet, setWallet] = useState<DropshipperWalletSummary | null>(null);
  const [recentOrders, setRecentOrders] = useState<DropshipOrderSummary[]>([]);
  const [marketingStats, setMarketingStats] = useState<PartnerMarketingStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [w, o, m] = await Promise.all([
          getDropshipperWallet(),
          listDropshipOrders({ page: 1, pageSize: 8 }),
          getPartnerMarketingStats(5).catch(() => null),
        ]);
        if (!active) return;
        setWallet(w);
        setRecentOrders(o.items);
        setMarketingStats(m);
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

  const implesiaOrders = analyticsOverview?.implesia_orders_count ?? 0;
  const externalOrders = analyticsOverview?.external_orders_count ?? 0;
  const totalSplit = Math.max(1, implesiaOrders + externalOrders);
  const implesiaPct = Math.round((implesiaOrders / totalSplit) * 100);
  const externalPct = Math.round((externalOrders / totalSplit) * 100);

  return (
    <div className="space-y-5">
      <OnboardingChecklistCard />
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {tx("Welcome back,")} {profile.shopName}
          </h1>
          <p className="text-xs text-slate-500">
            {tx("Executive summary of your storefront, Implesia & external orders, ad-adjusted net profit, and T+")}{wallet?.payoutUnlockDays ?? 3} {tx("wallet maturity.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={
              storeSlug
                ? storePublished
                  ? `/s/${storeSlug}`
                  : `/preview/store/${storeSlug}`
                : "/dropshipper/storefront"
            }
            target={storeSlug ? "_blank" : undefined}
            rel={storeSlug ? "noopener noreferrer" : undefined}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0b5e56] hover:text-[#0b5e56]"
          >
            <MaterialIcon name="storefront" className="text-[16px]" />
            {storeSlug
              ? storePublished
                ? tx("View Store")
                : tx("Preview (draft)")
              : tx("Storefront Studio")}
          </Link>
          <Link
            href="/dropshipper/catalog"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MaterialIcon name="inventory_2" className="text-[16px]" />
            {tx("Implesia Catalog")}
          </Link>
          <Link
            href="/dropshipper/orders/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b5e56] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#094c45]"
          >
            <MaterialIcon name="add_shopping_cart" className="text-[16px]" />
            {tx("Create Offline Order")}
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
            <MaterialIcon name="warning" className="shrink-0 text-[20px]" />
            <div>
              <p className="font-bold">
                {negState.isBlocked
                  ? tx("New Orders Paused — Negative Wallet Limit Reached")
                  : tx("Negative Wallet Balance Notice")}
              </p>
              <p className="text-xs">
                {tx("Available balance is")}{" "}
                <span className="font-bold">{formatTaka(wallet?.availableBalance ?? 0)}</span> {tx("due to RTO deductions. Top up at least")}{" "}
                <span className="font-bold">{formatTaka(negState.amountNeededToClear)}</span> {tx("to clear dues.")}
              </p>
            </div>
          </div>
          <Link
            href="/dropshipper/wallet?tab=topup"
            className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            {tx("Top-Up Now")}
          </Link>
        </div>
      ) : null}

      {/* 6 Executive KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">{tx("Available Wallet Balance")}</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#d6f7f5] text-[#0b5e56]">
              <MaterialIcon name="account_balance_wallet" className="text-[18px]" />
            </span>
          </div>
          <p
            className={cn(
              "mt-2 text-2xl font-extrabold tabular-nums",
              (wallet?.availableBalance ?? 0) < 0 ? "text-rose-600" : "text-[#0b5e56]",
            )}
          >
            {loading ? "—" : formatTaka(wallet?.availableBalance ?? 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {tx("Min payout:")} {formatTaka(wallet?.minWithdrawalAmount ?? 500)} {tx("· Pending:")}{" "}
            {formatTaka(wallet?.pendingBalance ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">{tx("True Net Profit (Ad-Adjusted)")}</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <MaterialIcon name="monitoring" className="text-[18px]" />
            </span>
          </div>
          <p
            className={cn(
              "mt-2 text-2xl font-extrabold tabular-nums",
              (analyticsOverview?.net_profit_bdt ?? 0) < 0 ? "text-rose-600" : "text-emerald-700",
            )}
          >
            {loading ? "—" : formatTaka(analyticsOverview?.net_profit_bdt ?? 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {tx("Gross")} {formatTaka(analyticsOverview?.gross_profit_bdt ?? 0)} {tx("− Ads")}{" "}
            {formatTaka(analyticsOverview?.ad_spend_bdt ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">{tx("Pending Confirmation")}</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <MaterialIcon name="pending_actions" className="text-[18px]" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {loading ? "—" : String(analyticsOverview?.pending_partner_count ?? 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {tx("Storefront orders waiting for your 1-click dispatch")}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">{tx("Active Orders")}</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <MaterialIcon name="local_shipping" className="text-[18px]" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {loading ? "—" : String(wallet?.activeOrdersCount ?? 0)}
          </p>
          <p
            className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500"
            title={tx(
              "New Seller is a fulfillment trust tier (active Implesia-fulfilled orders), separate from your subscription plan. Complete delivered orders to unlock Trusted Partner.",
            )}
          >
            {wallet?.tier === "new" ? (
              <>
                <span>
                  {tx("Limit:")} {wallet.newSellerMaxActiveOrders} {tx("active (New Seller trust tier)")}
                </span>
                <MaterialIcon name="info" className="text-[13px] text-slate-400" />
              </>
            ) : (
              tx("Unlimited active orders")
            )}
          </p>
          {wallet?.tier === "new" ? (
            <p className="mt-0.5 text-[10px] text-slate-400">
              {tx("Separate from your plan ·")} {wallet.deliveredCount}/{wallet.trustedDeliveryThreshold}{" "}
              {tx("deliveries to Trusted Partner")}
            </p>
          ) : null}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">{tx("Delivered & RTO Rate")}</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-[#0b5e56]">
              <MaterialIcon name="verified" className="text-[18px]" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {loading ? "—" : `${wallet?.deliveredCount ?? 0}`}
            <span className="ml-1.5 text-sm font-semibold text-slate-500">
              · {(wallet?.rtoRate ?? 0).toFixed(1)}{tx("% RTO")}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {wallet?.returnedCount ?? 0} {tx("returned · Plan:")} {subscription?.plan.name ?? "Starter"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">{tx("Incomplete Checkouts")}</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <MaterialIcon name="shopping_cart_checkout" className="text-[18px]" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {loading ? "—" : String(analyticsOverview?.incomplete_open_count ?? 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {analyticsOverview?.incomplete_converted_count ?? 0} {tx("recovered ·")}{" "}
            <Link
              href="/dropshipper/orders/incomplete"
              className="font-semibold text-[#0b5e56] hover:underline"
            >
              {tx("Recover now →")}
            </Link>
          </p>
        </div>
      </div>

      {/* Implesia vs External Split Bar + New Seller Tier Progress */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-900">{tx("Fulfillment Split (Implesia vs Own)")}</span>
            <span className="font-semibold text-slate-500 tabular-nums">
              {implesiaOrders} {tx("Implesia ·")} {externalOrders} {tx("Self-Fulfilled")}
            </span>
          </div>
          <div className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="bg-[#0b5e56] transition-all"
              style={{ width: `${implesiaOrders + externalOrders === 0 ? 50 : implesiaPct}%` }}
            />
            <div
              className="bg-[#2bc0b5] transition-all"
              style={{ width: `${implesiaOrders + externalOrders === 0 ? 50 : externalPct}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#0b5e56]" />
              {tx("Implesia Warehouse (")}{implesiaPct}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#2bc0b5]" />
              {tx("External / Self-Fulfilled (")}{externalPct}%)
            </span>
          </div>
        </section>

        <section className="rounded-2xl border border-[#2bc0b5]/40 bg-gradient-to-r from-[#d6f7f5]/60 to-white p-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-[#0b5e56]">
              <MaterialIcon name="workspace_premium" className="text-[18px]" />
              {wallet?.tier === "new" ? tx("New Seller Tier Progress") : tx("Trusted Partner Status")}
            </div>
            <span className="font-bold text-[#0b5e56] tabular-nums">
              {wallet?.tier === "new"
                ? `${wallet.deliveredCount} / ${wallet.trustedDeliveryThreshold} ${tx("deliveries")}`
                : `${wallet?.deliveredCount ?? 0} ${tx("delivered")} · ${tx("Unlimited active orders")}`}
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/80 ring-1 ring-[#2bc0b5]/30">
            <div
              className="h-full rounded-full bg-[#0b5e56] transition-all"
              style={{ width: `${wallet?.tier === "new" ? progressPct : 100}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-600">
            {wallet?.tier === "new"
              ? tx("Complete deliveries to unlock unlimited simultaneous active Implesia orders.")
              : tx("You have unlocked unlimited active orders and priority white-label fulfillment.")}
          </p>
        </section>
      </div>

      {/* Recent Orders Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900">{tx("Recent Orders")}</h2>
          <Link
            href="/dropshipper/orders"
            className="text-xs font-bold text-[#0b5e56] hover:underline"
          >
            {tx("View All Orders →")}
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold text-slate-500">
                <th className="px-4 py-2.5">{tx("Order #")}</th>
                <th className="px-4 py-2.5">{tx("Customer")}</th>
                <th className="px-4 py-2.5">{tx("Fulfillment")}</th>
                <th className="px-4 py-2.5 text-right">{tx("COD Total")}</th>
                <th className="px-4 py-2.5 text-right">{tx("Profit")}</th>
                <th className="px-4 py-2.5">{tx("Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-400">
                    {tx("Loading recent orders...")}
                  </td>
                </tr>
              ) : recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                    {tx("No orders yet.")}{" "}
                    <Link
                      href="/dropshipper/catalog"
                      className="font-semibold text-[#0b5e56] underline"
                    >
                      {tx("Browse Implesia Catalog")}
                    </Link>{" "}
                    {tx("or")}{" "}
                    <Link
                      href="/dropshipper/orders/new"
                      className="font-semibold text-[#0b5e56] underline"
                    >
                      {tx("create an offline order")}
                    </Link>
                    .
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
                    <td className="px-4 py-2.5">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                          order.fulfillmentOwner === "partner"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-[#d6f7f5] text-[#0b5e56]",
                        )}
                      >
                        {order.fulfillmentOwner === "partner" ? tx("Self-Fulfilled") : tx("Implesia")}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs font-semibold tabular-nums text-slate-800">
                      {formatTaka(order.customerTotal)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs font-bold tabular-nums text-emerald-700">
                      +{formatTaka(order.profitAmount)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-700">
                        {order.partnerFulfillmentStatus === "pending_partner"
                          ? tx("Pending Confirmation")
                          : order.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Most Shared Products (Marketing Kit) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">{tx("Most Shared Products")}</h2>
            <p className="text-[11px] text-slate-500">
              {tx("Marketing Kit performance — shares, storefront visits, and attributed orders.")}
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
              {marketingStats?.total_shares ?? 0} {tx("shares")}
            </span>
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 font-semibold text-sky-700">
              {marketingStats?.total_visits ?? 0} {tx("visits")}
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
              {marketingStats?.total_attributed_orders ?? 0} {tx("orders")}
            </span>
          </div>
        </div>

        {!marketingStats || marketingStats.most_shared.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-xs text-slate-500">
            {tx("Share products from your")}{" "}
            <Link
              href="/dropshipper/catalog"
              className="font-semibold text-[#0b5e56] hover:underline"
            >
              {tx("Catalog Marketing Kit")}
            </Link>{" "}
            {tx("to track shares, visits, and attributed orders here.")}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {marketingStats.most_shared.map((item) => (
              <div
                key={item.product_id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {item.image_src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={mediaUrl(item.image_src)}
                      alt={item.product_title}
                      className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                      <MaterialIcon name="inventory_2" className="text-[18px]" />
                    </div>
                  )}
                  <p className="truncate text-xs font-semibold text-slate-800">
                    {item.product_title}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums">
                  <span className="text-slate-600">
                    <strong className="text-slate-900">{item.shares}</strong> {tx("shares")}
                  </span>
                  <span className="text-slate-600">
                    <strong className="text-sky-700">{item.visits}</strong> {tx("visits")}
                  </span>
                  <span className="text-slate-600">
                    <strong className="text-emerald-700">{item.attributed_orders}</strong>{" "}
                    {tx("orders")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
