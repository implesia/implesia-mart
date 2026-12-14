import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  ADMIN_ORDER_REALTIME_EVENTS,
  CUSTOMER_ORDER_REALTIME_EVENTS,
  bindDebouncedRealtimeRefresh,
  createDebouncedRefresh,
  isAdminOrderSyncEvent,
  isCustomerOrderNotificationEvent,
  type RealtimeSubscriptionClient,
} from "@/lib/realtime/order-sync";
import type { RealtimeEnvelope } from "@/lib/realtime/ws-client";

const ROOT = process.cwd();

function createMockRealtimeClient() {
  const listeners = new Map<string, Set<(env: RealtimeEnvelope) => void>>();
  let acquireCount = 0;
  let releaseCount = 0;

  const client: RealtimeSubscriptionClient = {
    on(eventType, handler) {
      let bucket = listeners.get(eventType);
      if (!bucket) {
        bucket = new Set();
        listeners.set(eventType, bucket);
      }
      bucket.add(handler);
      return () => {
        bucket?.delete(handler);
      };
    },
    acquire() {
      acquireCount += 1;
      return () => {
        releaseCount += 1;
      };
    },
  };

  return {
    client,
    emit(envelope: RealtimeEnvelope) {
      for (const handler of listeners.get(envelope.type) ?? []) {
        handler(envelope);
      }
    },
    listenerCount(eventType: string) {
      return listeners.get(eventType)?.size ?? 0;
    },
    get acquireCount() {
      return acquireCount;
    },
    get releaseCount() {
      return releaseCount;
    },
  };
}

test("isCustomerOrderNotificationEvent matches order status notifications and order update events", () => {
  assert.equal(
    isCustomerOrderNotificationEvent({
      type: "notification.created",
      data: {
        id: "notif-1",
        type: "order_status",
        order_number: "IM-1234ABCD",
      },
    }),
    true,
  );
  assert.equal(
    isCustomerOrderNotificationEvent({
      type: "notification.created",
      data: {
        id: "notif-2",
        type: "custom",
        order_id: "00000000-0000-0000-0000-000000000001",
      },
    }),
    true,
  );
  assert.equal(
    isCustomerOrderNotificationEvent({
      type: "order.updated",
      data: { number: "IM-1234ABCD", status: "confirmed" },
    }),
    true,
  );
  assert.equal(
    isCustomerOrderNotificationEvent({
      type: "order.status_changed",
      data: { number: "IM-1234ABCD", status: "delivered" },
    }),
    true,
  );

  // Unrelated notifications / events should not trigger an orders refetch.
  assert.equal(
    isCustomerOrderNotificationEvent({
      type: "notification.created",
      data: { id: "notif-3", type: "promo", title: "Flash sale" },
    }),
    false,
  );
  assert.equal(
    isCustomerOrderNotificationEvent({
      type: "message.created",
      data: { conversation_id: "conv-1" },
    }),
    false,
  );
});

test("isAdminOrderSyncEvent matches order.new, order.updated, and order.status_changed only", () => {
  assert.equal(isAdminOrderSyncEvent({ type: "order.new", data: { id: "1" } }), true);
  assert.equal(isAdminOrderSyncEvent({ type: "order.updated", data: { id: "1" } }), true);
  assert.equal(isAdminOrderSyncEvent({ type: "order.status_changed", data: { id: "1" } }), true);
  assert.equal(isAdminOrderSyncEvent({ type: "message.created", data: {} }), false);
  assert.equal(isAdminOrderSyncEvent({ type: "notification.created", data: {} }), false);
  assert.deepEqual([...ADMIN_ORDER_REALTIME_EVENTS], [
    "order.new",
    "order.updated",
    "order.status_changed",
  ]);
  assert.deepEqual([...CUSTOMER_ORDER_REALTIME_EVENTS], [
    "notification.created",
    "order.updated",
    "order.status_changed",
  ]);
});

test("createDebouncedRefresh coalesces bursts into a single refresh and cancels cleanly", async () => {
  let count = 0;
  const controller = createDebouncedRefresh(() => {
    count += 1;
  }, 25);

  controller.trigger();
  controller.trigger();
  controller.trigger();
  assert.equal(count, 0);

  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(count, 1);

  controller.trigger();
  controller.cancel();
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(count, 1);
});

test("bindDebouncedRealtimeRefresh: enabled=false does not subscribe, acquire, or fire", async () => {
  const mock = createMockRealtimeClient();
  let refreshes = 0;
  const cleanup = bindDebouncedRealtimeRefresh(
    mock.client,
    ADMIN_ORDER_REALTIME_EVENTS,
    () => {
      refreshes += 1;
    },
    { enabled: false, delayMs: 20 },
  );

  assert.equal(mock.acquireCount, 0);
  assert.equal(mock.listenerCount("order.status_changed"), 0);
  mock.emit({ type: "order.status_changed", data: { order_id: "1" } });
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(refreshes, 0);

  cleanup();
  assert.equal(mock.releaseCount, 0);
});

test("bindDebouncedRealtimeRefresh: filter rejects unrelated envelopes and coalesces matching bursts", async () => {
  const mock = createMockRealtimeClient();
  let refreshes = 0;
  const cleanup = bindDebouncedRealtimeRefresh(
    mock.client,
    CUSTOMER_ORDER_REALTIME_EVENTS,
    () => {
      refreshes += 1;
    },
    {
      enabled: true,
      delayMs: 25,
      filter: isCustomerOrderNotificationEvent,
    },
  );

  assert.equal(mock.acquireCount, 1);
  // Promo notification must be rejected by filter.
  mock.emit({
    type: "notification.created",
    data: { id: "promo-1", type: "promo", title: "Sale" },
  });
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(refreshes, 0);

  // Burst of matching events must coalesce into 1 refresh.
  mock.emit({
    type: "notification.created",
    data: { id: "ord-1", type: "order_status", order_number: "IM-100" },
  });
  mock.emit({
    type: "order.status_changed",
    data: { order_number: "IM-100", status: "confirmed" },
  });
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(refreshes, 1);

  cleanup();
  assert.equal(mock.releaseCount, 1);
});

test("bindDebouncedRealtimeRefresh: cleanup on unmount cancels pending timer, unsubscribes, and releases", async () => {
  const mock = createMockRealtimeClient();
  let refreshes = 0;
  const cleanup = bindDebouncedRealtimeRefresh(
    mock.client,
    ADMIN_ORDER_REALTIME_EVENTS,
    () => {
      refreshes += 1;
    },
    {
      enabled: true,
      delayMs: 30,
      filter: isAdminOrderSyncEvent,
    },
  );

  assert.equal(mock.listenerCount("order.status_changed"), 1);
  assert.equal(mock.acquireCount, 1);

  // Trigger an event, then immediately unmount before the debounce window elapses.
  mock.emit({ type: "order.status_changed", data: { order_id: "1" } });
  cleanup();

  assert.equal(mock.releaseCount, 1);
  assert.equal(mock.listenerCount("order.status_changed"), 0);
  assert.equal(mock.listenerCount("order.new"), 0);
  assert.equal(mock.listenerCount("order.updated"), 0);

  // Wait past debounce delay — pending timer must have been cancelled.
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(refreshes, 0);

  // Post-cleanup events must also be ignored.
  mock.emit({ type: "order.new", data: { order_id: "2" } });
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(refreshes, 0);
});

test("Customer dashboard & My Orders and Admin orders overview & list wire useDebouncedRealtimeRefresh", () => {
  const customerOrdersSrc = fs.readFileSync(
    path.join(ROOT, "app/(client)/dashboard/orders/page.tsx"),
    "utf8",
  );
  assert.match(customerOrdersSrc, /useDebouncedRealtimeRefresh\(\s*"customer",\s*CUSTOMER_ORDER_REALTIME_EVENTS/);
  assert.match(customerOrdersSrc, /filter:\s*isCustomerOrderNotificationEvent/);

  const customerDashSrc = fs.readFileSync(
    path.join(ROOT, "app/(client)/dashboard/page.tsx"),
    "utf8",
  );
  assert.match(customerDashSrc, /useDebouncedRealtimeRefresh\(\s*"customer",\s*CUSTOMER_ORDER_REALTIME_EVENTS/);

  const adminOverviewSrc = fs.readFileSync(
    path.join(ROOT, "app/admin/orders/_components/orders-overview.tsx"),
    "utf8",
  );
  assert.match(adminOverviewSrc, /useDebouncedRealtimeRefresh\(\s*"admin",\s*ADMIN_ORDER_REALTIME_EVENTS/);
  assert.match(adminOverviewSrc, /filter:\s*isAdminOrderSyncEvent/);

  const adminListSrc = fs.readFileSync(
    path.join(ROOT, "app/admin/orders/_components/orders-list.tsx"),
    "utf8",
  );
  assert.match(adminListSrc, /useDebouncedRealtimeRefresh\(\s*"admin",\s*ADMIN_ORDER_REALTIME_EVENTS/);
  assert.match(adminListSrc, /filter:\s*isAdminOrderSyncEvent/);
});
