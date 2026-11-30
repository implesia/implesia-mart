"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { resolveLocale } from "@/lib/i18n/locale";
import { I18nProvider } from "@/lib/i18n/provider";

export function AdminI18n({
  authCookie,
  adminCookie,
  children,
}: {
  authCookie: string | null;
  adminCookie: string | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const auth = pathname === "/admin/login";
  const locale = auth ? resolveLocale("auth", authCookie) : resolveLocale("admin", adminCookie);
  return (
    <I18nProvider initialLocale={locale} surface={auth ? "auth" : "admin"}>
      {children}
    </I18nProvider>
  );
}
