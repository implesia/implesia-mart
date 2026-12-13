import Link from "next/link";
import type { ReactNode } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { StoreCartProvider } from "@/app/s/[slug]/_components/store-cart-context";
import { StoreFooter, StoreHeader } from "@/app/s/[slug]/_components/store-chrome";
import { StorefrontPreviewProvider } from "@/lib/dropshipper-storefront/preview-context";
import { storeThemeStyle } from "@/lib/dropshipper-storefront/theme";
import type { PublicStorefront } from "@/lib/mart-api/public-stores";

export function PreviewStoreFrame({
  store,
  token,
  children,
}: {
  store: PublicStorefront;
  token?: string | null;
  children: ReactNode;
}) {
  const themeTokens = store.published_version?.style_tokens;
  const mergedTheme = {
    ...store.theme_config,
    ...(themeTokens?.primary_color ? { primary_color: themeTokens.primary_color } : {}),
    ...(themeTokens?.secondary_color ? { secondary_color: themeTokens.secondary_color } : {}),
    ...(themeTokens?.accent_color ? { accent_color: themeTokens.accent_color } : {}),
    ...(themeTokens?.button_color ? { button_color: themeTokens.button_color } : {}),
    ...(themeTokens?.button_text_color ? { button_text_color: themeTokens.button_text_color } : {}),
    ...(themeTokens?.header_bg ? { header_bg: themeTokens.header_bg } : {}),
    ...(themeTokens?.background_color ? { background_color: themeTokens.background_color } : {}),
  };

  return (
    <div
      style={{
        ...storeThemeStyle(mergedTheme),
        backgroundColor: "var(--ds-bg)",
      }}
      className="force-light flex min-h-screen flex-col text-slate-900"
    >
      <div className="sticky top-0 z-50 border-b border-amber-300 bg-amber-50 px-4 py-2 text-amber-950 shadow-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <MaterialIcon name="visibility" className="text-[16px] text-amber-700" />
            <span className="font-bold">ড্রাফট প্রিভিউ (Preview — Draft)</span>
            <span className="text-amber-800">
              এই প্রিভিউ লিংকটি সার্চ ইঞ্জিনে ইনডেক্স হয় না। পাবলিশ না করা পর্যন্ত লাইভ{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">/s/{store.slug}</code>{" "}
              পরিবর্তন হবে না।
            </span>
          </div>
          <Link
            href="/dropshipper/storefront"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1 text-[11px] font-bold text-white hover:bg-slate-800"
          >
            <MaterialIcon name="arrow_back" className="text-[14px]" />
            Studio-তে ফিরুন
          </Link>
        </div>
      </div>

      <StorefrontPreviewProvider slug={store.slug} token={token}>
        <StoreCartProvider store={store}>
          <StoreHeader />
          <main className="flex-1">{children}</main>
          <StoreFooter />
        </StoreCartProvider>
      </StorefrontPreviewProvider>
    </div>
  );
}
