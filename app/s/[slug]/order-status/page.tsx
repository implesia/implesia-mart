import type { Metadata } from "next";

import { orderStatusQuery } from "@/lib/order-lookup";

import { StoreOrderStatusView } from "./_components/store-order-status-view";

export const dynamic = "force-dynamic";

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
  const initialToken = first(params.token).trim();

  return (
    <StoreOrderStatusView
      initialOrder={initialOrder}
      initialToken={initialToken}
    />
  );
}
