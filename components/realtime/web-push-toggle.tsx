"use client";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  getPushStatus,
  subscribeToWebPush,
  unsubscribeFromWebPush,
  type WebPushScope,
  type WebPushStatus,
} from "@/lib/realtime/web-push";
import { cn } from "@/lib/utils";

export function WebPushToggle({
  scope,
  variant = "compact",
  className,
}: {
  scope: WebPushScope;
  variant?: "compact" | "card";
  className?: string;
}) {
  const [status, setStatus] = useState<WebPushStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void getPushStatus().then((s) => {
      if (alive) setStatus(s);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function handleToggle() {
    if (!status || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (status.subscribed) {
        await unsubscribeFromWebPush(scope);
      } else {
        const res = await subscribeToWebPush(scope);
        if (!res.ok && res.error) {
          setError(res.error);
        }
      }
      setStatus(await getPushStatus());
    } finally {
      setBusy(false);
    }
  }

  if (!status) return null;

  if (variant === "card") {
    return (
      <div
        className={cn(
          "rounded-2xl border border-neutral-200/90 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-[#131c1b]",
          className,
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-xl",
                status.subscribed
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "bg-neutral-100 text-neutral-600 dark:bg-white/5 dark:text-neutral-300",
              )}
            >
              <MaterialIcon
                name={status.subscribed ? "notifications_active" : "notifications"}
                className="text-[20px]"
              />
            </span>
            <div>
              <h3 className="text-sm font-bold text-neutral-950 dark:text-white">
                Device Push Notifications
              </h3>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                Receive instant alerts for replies and order updates even when the browser is closed.
              </p>
            </div>
          </div>

          {status.supported && status.configured ? (
            <button
              type="button"
              disabled={busy || status.permission === "denied"}
              onClick={() => void handleToggle()}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition disabled:opacity-50",
                status.subscribed
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                  : "bg-emerald-700 text-white hover:bg-emerald-800",
              )}
            >
              <MaterialIcon
                name={status.subscribed ? "check_circle" : "notifications_active"}
                className="text-[16px]"
              />
              <span>
                {busy
                  ? "Updating..."
                  : status.subscribed
                    ? "Push Enabled"
                    : "Enable Push Notifications"}
              </span>
            </button>
          ) : (
            <span className="rounded-lg bg-neutral-100 px-2.5 py-1 text-[11px] font-semibold text-neutral-500 dark:bg-white/5 dark:text-neutral-400">
              {!status.supported
                ? "Unsupported browser"
                : "Not configured on server"}
            </span>
          )}
        </div>

        {status.iosNeedsHomeScreen ? (
          <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-2 text-[11px] font-medium text-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
            <MaterialIcon name="ios_share" className="text-[15px] shrink-0" />
            <span>
              On iPhone, tap <strong>Share → Add to Home Screen</strong> to receive push alerts.
            </span>
          </p>
        ) : null}

        {status.permission === "denied" ? (
          <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-300">
            Browser notifications are blocked for this site. Re-enable them in your browser site settings.
          </p>
        ) : null}

        {error ? (
          <p className="mt-2 text-[11px] font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  // Compact variant for headers & popovers
  if (!status.supported || !status.configured) {
    if (!status.iosNeedsHomeScreen) return null;
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1.5 text-[11px] font-medium text-sky-800",
          className,
        )}
      >
        <MaterialIcon name="ios_share" className="text-[14px]" />
        On iPhone, Share → Add to Home Screen for push
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={busy || status.permission === "denied"}
      onClick={() => void handleToggle()}
      title={
        status.permission === "denied"
          ? "Notifications blocked in browser settings"
          : status.subscribed
            ? "Click to disable device push notifications"
            : "Enable push notifications even when tab is closed"
      }
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50",
        status.subscribed
          ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
          : "border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100",
        className,
      )}
    >
      <MaterialIcon
        name={status.subscribed ? "notifications_active" : "notification_add"}
        className="text-[15px]"
      />
      <span>
        {busy
          ? "Updating..."
          : status.subscribed
            ? "Push Enabled"
            : "Enable Push Notifications"}
      </span>
    </button>
  );
}
