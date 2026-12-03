"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  getAdminDropshippingBadges,
  type AdminDropshippingBadges,
} from "@/lib/mart-api/admin-dropshipping";
import { getRealtimeClient } from "@/lib/realtime/ws-client";

const EMPTY_BADGES: AdminDropshippingBadges = {
  pendingApplications: 0,
  pendingPayouts: 0,
  pendingTopups: 0,
  pendingPlanPayments: 0,
  pendingAccountChanges: 0,
  awaitingPartnerOrders: 0,
  total: 0,
};

type DropshippingBadgesContextValue = {
  badges: AdminDropshippingBadges;
  refresh: () => void;
};

const DropshippingBadgesContext = createContext<DropshippingBadgesContextValue>({
  badges: EMPTY_BADGES,
  refresh: () => {},
});

export function DropshippingBadgesProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  const [badges, setBadges] = useState<AdminDropshippingBadges>(EMPTY_BADGES);

  const load = useCallback(async () => {
    if (!enabled) return;
    try {
      const next = await getAdminDropshippingBadges();
      setBadges(next);
    } catch {
      /* Keep last known counts on transient error */
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const initTimer = window.setTimeout(() => {
      void load();
    }, 0);
    const interval = window.setInterval(() => {
      void load();
    }, 60_000);
    const unsub = getRealtimeClient("admin").on("dropshipping.alert", () => {
      void load();
    });
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
      unsub();
    };
  }, [enabled, load]);

  return (
    <DropshippingBadgesContext.Provider value={{ badges, refresh: () => void load() }}>
      {children}
    </DropshippingBadgesContext.Provider>
  );
}

export function useDropshippingBadges() {
  return useContext(DropshippingBadgesContext);
}

export type DropshippingBadgeKind =
  | "dropshipping_total"
  | "dropshipping_partners"
  | "dropshipping_plans"
  | "dropshipping_payouts"
  | "dropshipping_topups";

export function countForDropshippingBadge(
  badges: AdminDropshippingBadges,
  kind: DropshippingBadgeKind,
): number {
  switch (kind) {
    case "dropshipping_total":
      return badges.total;
    case "dropshipping_partners":
      return badges.pendingApplications + badges.pendingAccountChanges;
    case "dropshipping_plans":
      return badges.pendingPlanPayments;
    case "dropshipping_payouts":
      return badges.pendingPayouts;
    case "dropshipping_topups":
      return badges.pendingTopups;
  }
}

export function DropshippingBadge({
  kind,
  collapsed,
}: {
  kind: DropshippingBadgeKind;
  collapsed: boolean;
}) {
  const { badges } = useDropshippingBadges();
  const count = countForDropshippingBadge(badges, kind);
  if (count <= 0) return null;
  const label = count > 99 ? "99+" : String(count);

  if (collapsed) {
    return (
      <span
        aria-label={`${count} pending`}
        className="absolute top-1 right-1 size-2 rounded-full bg-amber-500 ring-2 ring-white"
      />
    );
  }
  return (
    <span
      aria-label={`${count} pending`}
      className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-amber-800"
    >
      {label}
    </span>
  );
}
