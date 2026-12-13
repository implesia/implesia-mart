import { cookies } from "next/headers";
import type { ReactNode } from "react";

import { COOKIE, resolveLocale } from "@/lib/i18n/locale";
import { I18nProvider } from "@/lib/i18n/provider";

import { DashboardShell } from "./_components/dashboard-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const locale = resolveLocale("portal", jar.get(COOKIE.portal)?.value);
  return (
    <I18nProvider initialLocale={locale} surface="portal">
      <DashboardShell>{children}</DashboardShell>
    </I18nProvider>
  );
}
