import type { FooterLink, FooterSection } from "@/lib/footer-view";
import type { HeaderItem } from "@/lib/header-view";

export const BUILTIN_DROPSHIPPING_HEADER_ITEM: HeaderItem = {
  label: "ড্রপশিপিং",
  href: "/dropshipping",
  enabled: true,
};

export const BUILTIN_DROPSHIPPING_FOOTER_SECTION: FooterSection = {
  title: "আমাদের সাথে ব্যবসা করুন",
  enabled: true,
  links: [
    {
      label: "ড্রপশিপিং",
      href: "/dropshipping",
      enabled: true,
    },
  ],
};

/** Returns true when an href points to the public dropshipping landing page. */
export function isDropshippingHref(href: string): boolean {
  const cleaned = href.trim().toLowerCase();
  if (!cleaned) return false;
  if (cleaned === "/dropshipping" || cleaned === "/dropshipping/") return true;
  if (cleaned.startsWith("/dropshipping?") || cleaned.startsWith("/dropshipping#")) return true;
  try {
    const parsed = new URL(cleaned);
    const pathname = parsed.pathname.replace(/\/+$/, "");
    return pathname === "/dropshipping";
  } catch {
    return false;
  }
}

export function hasDropshippingLink(items: readonly FooterLink[]): boolean {
  return items.some((item) => item.enabled && isDropshippingHref(item.href));
}

/**
 * Ensures the public storefront header (desktop + mobile) includes a Dropshipping link
 * unless the CMS already defines one. Never mutates the input array or saved CMS data.
 */
export function withDropshippingHeaderItem(items: readonly HeaderItem[]): HeaderItem[] {
  if (hasDropshippingLink(items)) {
    return [...items];
  }
  return [...items, { ...BUILTIN_DROPSHIPPING_HEADER_ITEM }];
}

/**
 * Ensures the public storefront footer includes a "আমাদের সাথে ব্যবসা করুন" → "ড্রপশিপিং"
 * entry unless any enabled CMS footer section already links to /dropshipping.
 * Never mutates the input array or saved CMS data.
 */
export function withDropshippingFooterSection(
  sections: readonly FooterSection[],
): FooterSection[] {
  const alreadyPresent = sections.some(
    (section) => section.enabled && hasDropshippingLink(section.links),
  );
  if (alreadyPresent) {
    return [...sections];
  }
  return [
    ...sections,
    {
      ...BUILTIN_DROPSHIPPING_FOOTER_SECTION,
      links: BUILTIN_DROPSHIPPING_FOOTER_SECTION.links.map((l) => ({ ...l })),
    },
  ];
}

export type SignupIntent = "buyer" | "dropshipper";

/** Resolves post-registration destination based on chosen signup path and optional next URL. */
export function resolveSignupDestination(intent: SignupIntent, nextParam?: string | null): string {
  const safeNext = (nextParam ?? "").trim();
  if (intent === "dropshipper") {
    if (isDropshipperApplyNext(safeNext) && !safeNext.startsWith("//")) {
      return safeNext;
    }
    return "/dropshipper/apply";
  }
  if (safeNext.startsWith("/") && !safeNext.startsWith("//")) {
    return safeNext;
  }
  return "/dashboard";
}

/** True when login was reached from the dropshipper apply flow (e.g. ?next=/dropshipper/apply). */
export function isDropshipperApplyNext(nextParam?: string | null): boolean {
  const cleaned = (nextParam ?? "").trim().toLowerCase();
  return cleaned === "/dropshipper/apply" || cleaned.startsWith("/dropshipper/apply?");
}
