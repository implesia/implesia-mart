import { cookies } from "next/headers";
import type { Metadata } from "next";

import { AdminI18n } from "./_components/admin-i18n";
import { AdminShell } from "./_components/admin-shell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  return (
    <AdminI18n
      authCookie={jar.get("im_lang")?.value ?? null}
      adminCookie={jar.get("im_lang_admin")?.value ?? null}
    >
      <AdminShell>{children}</AdminShell>
    </AdminI18n>
  );
}
