"use client";

import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ComponentProps,
  type ReactNode,
} from "react";

import {
  rewriteStorePreviewHref,
  type PreviewLinkState,
} from "@/lib/dropshipper-storefront/preview-links";

const INACTIVE: PreviewLinkState = { active: false, slug: "", token: null };

const PreviewLinkContext = createContext<PreviewLinkState>(INACTIVE);

export function StorefrontPreviewProvider({
  slug,
  token,
  children,
}: {
  slug: string;
  token?: string | null;
  children: ReactNode;
}) {
  const value = useMemo<PreviewLinkState>(
    () => ({ active: true, slug, token: token || null }),
    [slug, token],
  );
  return <PreviewLinkContext.Provider value={value}>{children}</PreviewLinkContext.Provider>;
}

export function useStoreHref(): (href: string) => string {
  const state = useContext(PreviewLinkContext);
  return useCallback((href: string) => rewriteStorePreviewHref(href, state), [state]);
}

/** Next.js link that stays on the draft preview host while a provider is mounted. */
export function StoreLink({ href, ...props }: ComponentProps<typeof Link>) {
  const storeHref = useStoreHref();
  const nextHref = typeof href === "string" ? storeHref(href) : href;
  return <Link href={nextHref} {...props} />;
}
