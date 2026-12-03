"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { adminButtonClass, adminFieldClass } from "@/app/admin/_components/admin-ui";
import { formatDhakaDateTime } from "@/lib/admin/order-timestamps";
import { useI18n } from "@/lib/i18n/provider";
import {
  getAdminStoreDiagnostic,
  type AdminStoreDiagnostic,
} from "@/lib/mart-api/admin-dropshipping";
import { cn } from "@/lib/utils";

const FAILURE_LABELS: Record<string, string> = {
  store_missing: "Storefront record not created yet",
  not_published: "Storefront is still in Draft (is_published = false)",
  partner_not_approved: "Partner profile is not approved",
  partner_suspended: "Partner account is suspended",
  slug_mismatch: "Queried slug matches profile.shop_slug, not store.slug",
  profile_missing: "No matching partner profile found",
};

export function StorefrontDiagnosticCard({ profileId }: { profileId?: string }) {
  const { tx } = useI18n();
  const [slugInput, setSlugInput] = useState("");
  const [loading, setLoading] = useState(Boolean(profileId));
  const [error, setError] = useState("");
  const [diag, setDiag] = useState<AdminStoreDiagnostic | null>(null);

  useEffect(() => {
    if (!profileId) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await getAdminStoreDiagnostic({ profileId });
        if (active) setDiag(res);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : tx("Failed to run storefront diagnostic."));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [profileId, tx]);

  async function handleSlugSearch(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = slugInput.trim().toLowerCase();
    if (!cleaned) return;
    setLoading(true);
    setError("");
    try {
      const res = await getAdminStoreDiagnostic({ slug: cleaned });
      setDiag(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx("Failed to run storefront diagnostic."));
      setDiag(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-xl border border-neutral-200/90 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-neutral-900">
            <MaterialIcon name="troubleshoot" className="text-[18px] text-indigo-600" />
            {tx("Storefront Visibility Diagnostic")}
          </h2>
          <p className="text-xs text-neutral-500">
            {profileId
              ? tx("Read-only check of public storefront visibility conditions.")
              : tx("Check why any public storefront slug (e.g. bangla-bazar) resolves or returns 404.")}
          </p>
        </div>

        {!profileId ? (
          <form onSubmit={(e) => void handleSlugSearch(e)} className="flex items-center gap-2">
            <input
              type="text"
              value={slugInput}
              onChange={(e) => setSlugInput(e.target.value)}
              placeholder={tx("Enter slug (e.g. bangla-bazar)")}
              className={cn(adminFieldClass, "w-56 py-1.5 font-mono text-xs")}
            />
            <button
              type="submit"
              disabled={loading || !slugInput.trim()}
              className={adminButtonClass.secondary}
            >
              {loading ? tx("Checking...") : tx("Diagnose")}
            </button>
          </form>
        ) : null}
      </div>

      {error ? (
        <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      {loading && profileId && !diag ? (
        <p className="mt-3 text-xs text-neutral-500">{tx("Loading storefront diagnostic...")}</p>
      ) : null}

      {diag ? (
        <div className="mt-3 space-y-3 border-t border-neutral-100 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                  diag.public_visible
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-rose-200 bg-rose-50 text-rose-700",
                )}
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    diag.public_visible ? "bg-emerald-500" : "bg-rose-500",
                  )}
                />
                {diag.public_visible ? tx("Publicly Visible (200)") : tx("Hidden / 404 to Public")}
              </span>
              {diag.redirect_from_slug ? (
                <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-[11px] text-indigo-700">
                  301: /{diag.redirect_from_slug} → /{diag.store_slug}
                </span>
              ) : null}
            </div>

            {diag.public_url ? (
              <Link
                href={diag.public_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
              >
                <span className="font-mono">{diag.public_url}</span>
                <MaterialIcon name="open_in_new" className="text-[14px]" />
              </Link>
            ) : null}
          </div>

          <dl className="grid gap-2 text-xs sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg bg-neutral-50 px-2.5 py-2">
              <dt className="text-[10px] font-semibold uppercase text-neutral-500">
                {tx("Store Exists")}
              </dt>
              <dd className="mt-0.5 font-bold text-neutral-900">
                {diag.store_exists ? tx("Yes") : tx("No")}
              </dd>
            </div>
            <div className="rounded-lg bg-neutral-50 px-2.5 py-2">
              <dt className="text-[10px] font-semibold uppercase text-neutral-500">
                {tx("Store Slug")}
              </dt>
              <dd className="mt-0.5 truncate font-mono font-bold text-neutral-900">
                {diag.store_slug ?? "—"}
              </dd>
            </div>
            <div className="rounded-lg bg-neutral-50 px-2.5 py-2">
              <dt className="text-[10px] font-semibold uppercase text-neutral-500">
                {tx("Publish State")}
              </dt>
              <dd className="mt-0.5 font-bold text-neutral-900">
                {diag.is_published ? tx("Live") : tx("Draft")}
              </dd>
            </div>
            <div className="rounded-lg bg-neutral-50 px-2.5 py-2">
              <dt className="text-[10px] font-semibold uppercase text-neutral-500">
                {tx("Published At")}
              </dt>
              <dd className="mt-0.5 font-medium text-neutral-800">
                {diag.published_at ? formatDhakaDateTime(diag.published_at) : "—"}
              </dd>
            </div>
            <div className="rounded-lg bg-neutral-50 px-2.5 py-2">
              <dt className="text-[10px] font-semibold uppercase text-neutral-500">
                {tx("Profile Status")}
              </dt>
              <dd className="mt-0.5 font-bold capitalize text-neutral-900">
                {diag.profile_status ?? "—"}
              </dd>
            </div>
            <div className="rounded-lg bg-neutral-50 px-2.5 py-2">
              <dt className="text-[10px] font-semibold uppercase text-neutral-500">
                {tx("Profile Shop Slug")}
              </dt>
              <dd className="mt-0.5 truncate font-mono font-medium text-neutral-800">
                {diag.profile_shop_slug ?? "—"}
              </dd>
            </div>
          </dl>

          {diag.failing_conditions.length > 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
              <p className="font-bold">{tx("Failing public-visibility conditions:")}</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {diag.failing_conditions.map((code) => (
                  <li key={code}>
                    <span className="font-mono text-[11px]">{code}</span> —{" "}
                    {tx(FAILURE_LABELS[code] ?? code)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
