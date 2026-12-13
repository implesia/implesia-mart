"use client";

import { StoreLink as Link } from "@/lib/dropshipper-storefront/preview-context";
import { usePathname } from "next/navigation";
import {
  Mail,
  MapPin,
  MessageCircle,
  PackageSearch,
  Phone,
  ShoppingBag,
} from "lucide-react";

import {
  isStoreFeatureAllowed,
  resolveStoreNavHref,
  safeExternalSocialUrl,
} from "@/lib/dropshipper-storefront/funnel";
import { copyrightLine as formatCopyrightLine } from "@/lib/footer-view";
import { isStoreLandingFunnelPath } from "@/lib/dropshipper-storefront/preview-links";
import { LanguageSwitch } from "@/lib/i18n/language-switch";
import { useI18n } from "@/lib/i18n/provider";
import { mediaUrl } from "@/lib/mart-api/media-url";

import { useStoreCart } from "./store-cart-context";

export function buildWhatsAppHref(rawPhone: string, message?: string): string | null {
  const digits = rawPhone.replace(/\D/g, "");
  if (!digits) return null;
  const intl = digits.startsWith("0") && digits.length === 11 ? `88${digits}` : digits;
  const base = `https://wa.me/${intl}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

function safeExternalUrl(raw: string | undefined): string | null {
  return safeExternalSocialUrl(raw);
}

export function StoreHeader() {
  const pathname = usePathname();
  const { tx } = useI18n();
  const { store, itemCount, openDrawer } = useStoreCart();

  // Single-Product Landing Funnel renders its own distraction-free branded header
  if (isStoreLandingFunnelPath(pathname, store.slug)) {
    return null;
  }

  const brand = store.brand_config;
  const navCfg = store.navbar_config;
  const shopName = brand.shop_name || store.slug;
  const logo = brand.logo_url ? mediaUrl(brand.logo_url) : "";
  const isDarkTech = store.template_id === "modern_tech";
  const isFlash = store.template_id === "flash_deal";
  const isSticky = navCfg?.sticky !== false;
  const showCart = navCfg?.show_cart !== false;

  const customLinks =
    Array.isArray(navCfg?.links) && navCfg.links.length > 0
      ? navCfg.links
          .filter((l) => l.label?.trim())
          .map((l) => ({
            label: l.label.trim(),
            href: resolveStoreNavHref(store.slug, l.href || ""),
          }))
      : [
          { label: tx("Home"), href: `/s/${store.slug}` },
          { label: tx("Products"), href: `/s/${store.slug}#all-products` },
          ...(store.pages_config?.about ? [{ label: tx("About"), href: `/s/${store.slug}/about` }] : []),
          ...(store.pages_config?.faq ? [{ label: tx("FAQ"), href: `/s/${store.slug}/faqs` }] : []),
        ];

  return (
    <header
      className={`${isSticky ? "sticky top-0" : "relative"} z-40 border-b border-slate-200/80 shadow-xs`}
      style={{ backgroundColor: "var(--ds-header-bg)" }}
    >
      {brand.announcement_enabled && brand.announcement_text && (
        <div
          className="px-4 py-2 text-center text-xs font-semibold tracking-wide"
          style={{
            backgroundColor: isFlash ? "var(--ds-accent)" : "var(--ds-primary)",
            color: "#FFFFFF",
          }}
        >
          {brand.announcement_text}
        </div>
      )}

      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <Link href={`/s/${store.slug}`} className="flex min-w-0 items-center gap-2.5">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logo}
              alt={shopName}
              className="h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-black/10"
            />
          ) : (
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-black uppercase"
              style={{
                backgroundColor: "var(--ds-primary)",
                color: "var(--ds-btn-text)",
              }}
            >
              {shopName.slice(0, 2)}
            </span>
          )}
          <div className="min-w-0">
            <span
              className="block truncate text-base font-extrabold tracking-tight"
              style={{ color: isDarkTech ? "var(--ds-secondary)" : "#0F172A" }}
            >
              {shopName}
            </span>
            {brand.tagline && (
              <span className="hidden truncate text-[11px] text-slate-500 sm:block">
                {brand.tagline}
              </span>
            )}
          </div>
        </Link>

        <nav className="hidden items-center gap-5 text-sm font-semibold text-slate-700 md:flex">
          {customLinks.map((item, idx) => (
            <Link
              key={`${item.label}-${idx}`}
              href={item.href}
              className="transition hover:opacity-75"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href={`/s/${store.slug}/order-status`}
            className="inline-flex items-center gap-1.5 transition hover:opacity-75"
          >
            <PackageSearch className="h-4 w-4" />
            {tx("Track Order")}
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <LanguageSwitch />
          {brand.phone && (
            <a
              href={`tel:${brand.phone.replace(/\s+/g, "")}`}
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-white/80 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 lg:inline-flex"
            >
              <Phone className="h-3.5 w-3.5" style={{ color: "var(--ds-primary)" }} />
              {brand.phone}
            </a>
          )}
          <Link
            href={`/s/${store.slug}/order-status`}
            aria-label={tx("Track Order")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/80 text-slate-700 transition hover:bg-slate-50 md:hidden"
          >
            <PackageSearch className="h-4 w-4" />
          </Link>
          {showCart && (
            <button
              type="button"
              onClick={openDrawer}
              aria-label={tx("Open cart")}
              className="relative inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-bold shadow-xs transition hover:opacity-95 sm:h-10 sm:px-3.5"
              style={{
                backgroundColor: "var(--ds-btn)",
                color: "var(--ds-btn-text)",
              }}
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">{tx("Cart")}</span>
              {itemCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white/25 px-1.5 text-[11px] font-extrabold">
                  {itemCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export function StoreFooter() {
  const pathname = usePathname();
  const { tx } = useI18n();
  const { store } = useStoreCart();
  const brand = store.brand_config;
  const footerCfg = store.footer_config;
  const shopName = brand.shop_name || store.slug;
  const whatsappHref = buildWhatsAppHref(brand.whatsapp || brand.phone);
  const fbHref = safeExternalUrl(brand.facebook_url);
  const igHref = safeExternalUrl(brand.instagram_url);
  const ytHref = safeExternalUrl(brand.youtube_url);
  const showSocial = footerCfg?.show_social !== false;
  const hidePoweredBy = isStoreFeatureAllowed(store, "hide_powered_by");
  const isFunnel = isStoreLandingFunnelPath(pathname, store.slug);

  const year = new Date().getFullYear();
  const copyrightText = footerCfg?.copyright_text?.trim()
    ? formatCopyrightLine(footerCfg.copyright_text, year)
    : `© ${year} ${shopName}. ${tx("All rights reserved. Cash on Delivery available nationwide.")}`;

  if (isFunnel) {
    return (
      <footer
        id="store-footer"
        className="border-t border-slate-200/80 py-6 text-center text-xs text-slate-400"
        style={{ backgroundColor: "var(--ds-secondary)" }}
      >
        <p>{copyrightText}</p>
        {!hidePoweredBy ? (
          <p className="mt-1 text-[11px] text-slate-500">{tx("Powered by Implesia")}</p>
        ) : null}
      </footer>
    );
  }

  const quickLinks =
    Array.isArray(footerCfg?.quick_links) && footerCfg.quick_links.length > 0
      ? footerCfg.quick_links
          .filter((l) => l.label?.trim())
          .map((l) => ({
            label: l.label.trim(),
            href: resolveStoreNavHref(store.slug, l.href || ""),
          }))
      : [
          { label: tx("Home"), href: `/s/${store.slug}` },
          { label: tx("All Products"), href: `/s/${store.slug}#all-products` },
          { label: tx("About Us"), href: `/s/${store.slug}/about` },
          { label: tx("FAQs"), href: `/s/${store.slug}/faqs` },
          { label: tx("Return & Privacy Policy"), href: `/s/${store.slug}/policies` },
          { label: tx("Track Your Order"), href: `/s/${store.slug}/order-status` },
        ];

  return (
    <footer
      id="store-footer"
      className="mt-14 border-t border-slate-200/80 text-slate-200"
      style={{ backgroundColor: "var(--ds-secondary)" }}
    >
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
        <div>
          <h3 className="text-lg font-extrabold text-white">{shopName}</h3>
          {(footerCfg?.about_text || brand.tagline) && (
            <p className="mt-2 text-sm text-slate-300">
              {footerCfg?.about_text || brand.tagline}
            </p>
          )}
          {showSocial && (
            <div className="mt-4 flex items-center gap-2.5">
              {fbHref && (
                <a
                  href={fbHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-xs font-extrabold text-white transition hover:bg-white/20"
                >
                  FB
                </a>
              )}
              {igHref && (
                <a
                  href={igHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-xs font-extrabold text-white transition hover:bg-white/20"
                >
                  IG
                </a>
              )}
              {ytHref && (
                <a
                  href={ytHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="YouTube"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-xs font-extrabold text-white transition hover:bg-white/20"
                >
                  YT
                </a>
              )}
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300 transition hover:bg-emerald-500/30"
                >
                  <MessageCircle className="h-4 w-4" />
                </a>
              )}
            </div>
          )}
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {tx("Quick Links")}
          </h4>
          <ul className="mt-3 space-y-2 text-sm text-slate-300">
            {quickLinks.map((link, idx) => (
              <li key={`${link.label}-${idx}`}>
                <Link href={link.href} className="transition hover:text-white">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {tx("Contact Us")}
          </h4>
          <ul className="mt-3 space-y-2.5 text-sm text-slate-300">
            {brand.phone && (
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-slate-400" />
                <a
                  href={`tel:${brand.phone.replace(/\s+/g, "")}`}
                  className="hover:text-white"
                >
                  {brand.phone}
                </a>
              </li>
            )}
            {brand.email && (
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                <a href={`mailto:${brand.email}`} className="hover:text-white">
                  {brand.email}
                </a>
              </li>
            )}
            {brand.address && (
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span>{brand.address}</span>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 py-4 text-center text-xs text-slate-400">
        <p>{copyrightText}</p>
        {!hidePoweredBy ? (
          <p className="mt-1 text-[11px] text-slate-500">{tx("Powered by Implesia")}</p>
        ) : null}
      </div>
    </footer>
  );
}

export function FloatingWhatsAppButton() {
  const { tx } = useI18n();
  const { store } = useStoreCart();
  const brand = store.brand_config;
  if (store.footer_config?.show_whatsapp === false) return null;
  const href = buildWhatsAppHref(
    brand.whatsapp,
    `Hi ${brand.shop_name || store.slug}, I have a question about a product.`,
  );
  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={tx("Chat on WhatsApp")}
      className="fixed right-4 bottom-5 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-3 text-xs font-bold text-white shadow-lg transition hover:scale-105 hover:bg-emerald-600"
    >
      <MessageCircle className="h-4 w-4" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}
