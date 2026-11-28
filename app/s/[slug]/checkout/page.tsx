import type { Metadata } from "next";

import { StoreCheckoutView } from "./_components/store-checkout-view";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default function DropshipperStoreCheckoutPage() {
  return <StoreCheckoutView />;
}
