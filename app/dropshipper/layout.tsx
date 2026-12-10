import { cookies } from "next/headers";
import type { ReactNode } from "react";

import { CustomerAuthProvider } from "@/app/(client)/_providers/customer-auth-provider";
import { COOKIE, resolveLocale } from "@/lib/i18n/locale";
import { I18nProvider } from "@/lib/i18n/provider";

import { DropshipperShell } from "./_components/dropshipper-shell";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Dropshipper Partner Portal — Implesia Mart",
  description: "Wholesale catalog, white-label orders, profit wallet, and live support.",
};

export default async function DropshipperLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const locale = resolveLocale("portal", jar.get(COOKIE.portal)?.value);
  return (
    <CustomerAuthProvider>
      <I18nProvider initialLocale={locale} surface="portal">
        <DropshipperShell>{children}</DropshipperShell>
      </I18nProvider>
    </CustomerAuthProvider>
  );
}
