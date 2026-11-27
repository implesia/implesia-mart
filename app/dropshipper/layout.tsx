import type { ReactNode } from "react";

import { CustomerAuthProvider } from "@/app/(client)/_providers/customer-auth-provider";

import { DropshipperShell } from "./_components/dropshipper-shell";

export const metadata = {
  title: "Dropshipper Partner Portal — Implesia Mart",
  description: "Wholesale catalog, white-label orders, profit wallet, and live support.",
};

export default function DropshipperLayout({ children }: { children: ReactNode }) {
  return (
    <CustomerAuthProvider>
      <DropshipperShell>{children}</DropshipperShell>
    </CustomerAuthProvider>
  );
}
