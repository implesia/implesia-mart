import type { RealtimeEnvelope } from "@/lib/realtime/ws-client";

export const CUSTOMER_ORDER_REALTIME_EVENTS = [
  "notification.created",
  "order.updated",
  "order.status_changed",
] as const;

export const ADMIN_ORDER_REALTIME_EVENTS = [
  "order.new",
  "order.updated",
  "order.status_changed",
] as const;

/**
 * True when a customer WebSocket envelope represents an order status update
 * (delivered via `notification.created` with `type === "order_status"` or
 * an order reference, or via direct `order.updated` / `order.status_changed`).
 */
export function isCustomerOrderNotificationEvent(
  envelope: Pick<RealtimeEnvelope, "type" | "data">,
): boolean {
  if (
    envelope.type === "order.updated" ||
    envelope.type === "order.status_changed"
  ) {
    return true;
  }
  if (envelope.type !== "notification.created") return false;
  const data = envelope.data;
  if (!data || typeof data !== "object") return false;
  if (data.type === "order_status") return true;
  if (typeof data.order_number === "string" && data.order_number.trim() !== "") {
    return true;
  }
  if (typeof data.order_id === "string" && data.order_id.trim() !== "") {
    return true;
  }
  return false;
}

/**
 * True when an admin WebSocket envelope represents a new order or status update
 * that should refresh the `/admin/orders` overview and list views.
 */
export function isAdminOrderSyncEvent(
  envelope: Pick<RealtimeEnvelope, "type" | "data">,
): boolean {
  return (
    envelope.type === "order.new" ||
    envelope.type === "order.updated" ||
    envelope.type === "order.status_changed"
  );
}

export type DebouncedRefreshController = {
  trigger: () => void;
  cancel: () => void;
};

/**
 * Trailing-edge coalescing debounce so rapid bursts of WebSocket events
 * trigger a single clean refetch instead of hammering the API.
 */
export function createDebouncedRefresh(
  fn: () => void,
  delayMs = 250,
): DebouncedRefreshController {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return {
    trigger() {
      if (timer !== null) {
        clearTimeout(timer);
      }
      timer = setTimeout(() => {
        timer = null;
        fn();
      }, delayMs);
    },
    cancel() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    },
  };
}

export type RealtimeSubscriptionClient = {
  on: (eventType: string, handler: (envelope: RealtimeEnvelope) => void) => () => void;
  acquire: () => () => void;
};

export type BindDebouncedRealtimeRefreshOptions = {
  enabled?: boolean;
  delayMs?: number;
  filter?: (envelope: RealtimeEnvelope) => boolean;
};

/**
 * Core subscription + debounce + cleanup binding used by `useDebouncedRealtimeRefresh`.
 * Returns a cleanup function that cancels pending timers, unsubscribes all listeners,
 * and releases the shared realtime connection.
 */
export function bindDebouncedRealtimeRefresh(
  client: RealtimeSubscriptionClient,
  eventTypes: readonly string[],
  onRefresh: () => void,
  options?: BindDebouncedRealtimeRefreshOptions,
): () => void {
  const enabled = options?.enabled ?? true;
  if (!enabled || eventTypes.length === 0) {
    return () => {};
  }
  const delayMs = options?.delayMs ?? 250;
  const debounced = createDebouncedRefresh(onRefresh, delayMs);
  const unsubs = eventTypes.map((eventType) =>
    client.on(eventType, (envelope) => {
      if (options?.filter && !options.filter(envelope)) return;
      debounced.trigger();
    }),
  );
  const release = client.acquire();
  return () => {
    debounced.cancel();
    for (const unsub of unsubs) unsub();
    release();
  };
}
