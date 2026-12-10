import type { Metadata } from "next";
import { connection } from "next/server";

import { readTurnstileSiteKey } from "@/lib/turnstile";

import { StoreCheckoutView } from "./_components/store-checkout-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default async function DropshipperStoreCheckoutPage() {
  await connection();
  const turnstileSiteKey = readTurnstileSiteKey();
  return <StoreCheckoutView turnstileSiteKey={turnstileSiteKey} />;
}
