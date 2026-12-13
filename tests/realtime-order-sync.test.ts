import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  ADMIN_ORDER_REALTIME_EVENTS,
  CUSTOMER_ORDER_REALTIME_EVENTS,
  createDebouncedRefresh,
  isAdminOrderSyncEvent,
  isCustomerOrderNotificationEvent,
} from "@/lib/realtime/order-sync";

const ROOT = process.cwd();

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
