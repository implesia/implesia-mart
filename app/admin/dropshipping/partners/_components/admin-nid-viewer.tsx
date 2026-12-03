"use client";

import { useEffect, useState } from "react";

import { useI18n } from "@/lib/i18n/provider";
import {
  getAdminPartnerNidUrls,
  type AdminNidSignedUrls,
} from "@/lib/mart-api/admin-dropshipping";

type AdminNidViewerProps = {
  profileId: string;
  nidNumber?: string;
  hasNidFront: boolean;
  hasNidBack: boolean;
  hasLegacyUnmigratedNid: boolean;
  showHeader?: boolean;
  compact?: boolean;
};

function formatDhakaTime(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Dhaka",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(date);
  } catch {
    return "";
  }
}

export function AdminNidViewer({
  profileId,
  nidNumber,
  hasNidFront,
  hasNidBack,
  hasLegacyUnmigratedNid,
  showHeader = true,
  compact = false,
}: AdminNidViewerProps) {
  const { tx } = useI18n();
  const hasAnyPrivate = hasNidFront || hasNidBack;

  const [reloadNonce, setReloadNonce] = useState(0);
  const [signedState, setSignedState] = useState<{
    profileId: string;
    nonce: number;
    data: AdminNidSignedUrls;
  } | null>(null);
  const [errorState, setErrorState] = useState<{
    profileId: string;
    nonce: number;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!hasAnyPrivate) return;
    let active = true;
    getAdminPartnerNidUrls(profileId)
      .then((res) => {
        if (!active) return;
        setSignedState({ profileId, nonce: reloadNonce, data: res });
        setErrorState(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorState({
          profileId,
          nonce: reloadNonce,
          message:
            err instanceof Error
              ? err.message
              : tx("Failed to load private KYC links."),
        });
      });
    return () => {
      active = false;
    };
  }, [hasAnyPrivate, profileId, reloadNonce, tx]);

  const signed =
    hasAnyPrivate && signedState && signedState.profileId === profileId
      ? signedState.data
      : null;
  const error =
    hasAnyPrivate &&
    errorState &&
    errorState.profileId === profileId &&
    errorState.nonce === reloadNonce
      ? errorState.message
      : "";
  const loading =
    hasAnyPrivate &&
    !(
      signedState &&
      signedState.profileId === profileId &&
      signedState.nonce === reloadNonce
    ) &&
    !(
      errorState &&
      errorState.profileId === profileId &&
      errorState.nonce === reloadNonce
    );

  const imgHeightClass = compact ? "h-28" : "h-32";
  const expiresLabel = signed?.expiresAt ? formatDhakaTime(signed.expiresAt) : "";

  return (
    <div
      className={
        showHeader
          ? "rounded-xl border border-neutral-200 p-4 space-y-3"
          : "space-y-3 pt-1"
      }
    >
      {showHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-neutral-900">
            {tx("KYC / NID Verification")}
          </span>
          <span className="font-mono text-neutral-600">
            {tx("NID:")} {nidNumber || tx("Not provided")}
          </span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500">
        <span>
          {hasAnyPrivate
            ? expiresLabel
              ? `${tx("Private temporary links expire at")} ${expiresLabel} (Asia/Dhaka)`
              : tx("Private temporary links (max 10 minutes)")
            : tx("Private KYC storage")}
        </span>
        {hasAnyPrivate ? (
          <button
            type="button"
            disabled={loading}
            onClick={() => setReloadNonce((n) => n + 1)}
            className="rounded-md border border-neutral-200 bg-white px-2 py-0.5 text-[11px] font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
          >
            {loading ? tx("Refreshing…") : tx("Refresh links")}
          </button>
        ) : null}
      </div>

      {hasLegacyUnmigratedNid ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {tx(
            "Legacy NID files are awaiting migration to private storage and are hidden from public URLs.",
          )}
        </div>
      ) : null}

      {error ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="shrink-0 font-semibold underline"
          >
            {tx("Retry")}
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="mb-1 text-[11px] text-neutral-500">{tx("NID Front")}</p>
          {loading && hasNidFront ? (
            <div
              className={`flex ${imgHeightClass} items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 text-xs text-neutral-400`}
            >
              {tx("Loading private KYC links…")}
            </div>
          ) : signed?.nidFrontUrl ? (
            <a
              href={signed.nidFrontUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="block"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={signed.nidFrontUrl}
                alt={tx("NID Front")}
                className={`${imgHeightClass} w-full rounded-lg border border-neutral-200 object-cover`}
              />
            </a>
          ) : (
            <div
              className={`flex ${imgHeightClass} items-center justify-center rounded-lg border border-dashed border-neutral-200 text-xs text-neutral-400`}
            >
              {tx("Not uploaded")}
            </div>
          )}
        </div>

        <div>
          <p className="mb-1 text-[11px] text-neutral-500">{tx("NID Back")}</p>
          {loading && hasNidBack ? (
            <div
              className={`flex ${imgHeightClass} items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 text-xs text-neutral-400`}
            >
              {tx("Loading private KYC links…")}
            </div>
          ) : signed?.nidBackUrl ? (
            <a
              href={signed.nidBackUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="block"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={signed.nidBackUrl}
                alt={tx("NID Back")}
                className={`${imgHeightClass} w-full rounded-lg border border-neutral-200 object-cover`}
              />
            </a>
          ) : (
            <div
              className={`flex ${imgHeightClass} items-center justify-center rounded-lg border border-dashed border-neutral-200 text-xs text-neutral-400`}
            >
              {tx("Not uploaded")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
