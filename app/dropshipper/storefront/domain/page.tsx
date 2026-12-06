"use client";

import Link from "next/link";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { buildStoreBaseUrl } from "@/lib/dropshipper-storefront/base-url";
import { useI18n } from "@/lib/i18n/provider";

import { useDropshipperPortal } from "../../_components/dropshipper-shell";

export default function StorefrontDomainPage() {
  const { tx } = useI18n();
  const { storeSlug, subscription } = useDropshipperPortal();
  const isBusiness = subscription?.plan.slug === "business";
  const defaultUrl = storeSlug ? buildStoreBaseUrl(storeSlug) : "";

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          {tx("Store Domain")}
        </h1>
        <p className="text-xs text-slate-500">
          {tx("Manage your store address. Custom domains are available on the Business plan.")}
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            {tx("Default Store URL")}
          </p>
          <p className="mt-1 font-mono text-sm font-bold text-[#0b5e56]">
            {defaultUrl || "—"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MaterialIcon name="language" className="text-[20px] text-[#0b5e56]" />
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {tx("Custom Domain (e.g. shop.yourbrand.com)")}
                </p>
                <p className="text-xs text-slate-500">
                  {isBusiness
                    ? tx("Custom domain DNS setup will be enabled once Cloudflare for SaaS is activated.")
                    : tx("Upgrade to Business plan to connect your own custom domain.")}
                </p>
              </div>
            </div>
            {!isBusiness ? (
              <Link
                href="/dropshipper/billing"
                className="shrink-0 rounded-xl bg-[#0b5e56] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#094c45]"
              >
                {tx("Upgrade to Business")}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
