import type { Metadata } from "next";

import { orderStatusQuery } from "@/lib/order-lookup";

import { StoreOrderStatusView } from "./_components/store-order-status-view";

export const metadata: Metadata = {
  title: "Track Your Order",
  robots: { index: false, follow: false },
};

export default async function DropshipperStoreOrderStatusPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = (await searchParams) ?? {};
  const first = (v: string | string[] | undefined) =>
    Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
  const initialOrder = orderStatusQuery({
    number: first(params.number),
    order: first(params.order),
  });

  return <StoreOrderStatusView initialOrder={initialOrder} />;
}
