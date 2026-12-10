import type { Metadata } from "next";

import { StoreWarrantyClaimView } from "./_components/store-warranty-claim-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Warranty Claim",
  robots: { index: false, follow: false },
};

export default async function StoreWarrantyClaimPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = (await searchParams) ?? {};
  const first = (v: string | string[] | undefined) =>
    Array.isArray(v) ? (v[0] ?? "") : (v ?? "");

  return (
    <StoreWarrantyClaimView
      initialOrder={first(params.order).trim()}
      initialToken={first(params.token).trim()}
    />
  );
}
