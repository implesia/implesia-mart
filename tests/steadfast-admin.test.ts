import assert from "node:assert/strict";
import test from "node:test";

import { ADMIN_NAV, currentAdminPage, isWideAdminPath } from "@/app/admin/_config/nav";
import { isSuperadmin, moduleForAdminPath } from "@/lib/admin/staff-role";
import {
  STEADFAST_PATHS,
  extractOverviewKpis,
  formatReturnStageMeta,
  formatSteadfastStatusMeta,
  mapPaymentItem,
  mapReturnRequestItem,
  mapShipment,
  mapTrackingEvents,
} from "@/lib/mart-api/steadfast";

test("STEADFAST_PATHS exposes all Phase 23-24 admin and superadmin routes", () => {
  assert.equal(STEADFAST_PATHS.ping, "/api/v1/admin/courier/steadfast/ping");
  assert.equal(
    STEADFAST_PATHS.bookOrder("ord-1"),
    "/api/v1/admin/courier/steadfast/orders/ord-1/book",
  );
  assert.equal(STEADFAST_PATHS.bulkBook, "/api/v1/admin/courier/steadfast/orders/bulk-book");
  assert.equal(
    STEADFAST_PATHS.refreshStatus("ord-1"),
    "/api/v1/admin/courier/steadfast/orders/ord-1/refresh-status",
  );
  assert.equal(
    STEADFAST_PATHS.tracking("ord-1"),
    "/api/v1/admin/courier/steadfast/orders/ord-1/tracking",
  );
  assert.equal(STEADFAST_PATHS.pickupRequest, "/api/v1/admin/courier/steadfast/pickup-request");
  assert.equal(STEADFAST_PATHS.returnRequests, "/api/v1/admin/courier/steadfast/return-requests");
  assert.equal(STEADFAST_PATHS.overview, "/api/v1/admin/courier/steadfast/overview");
  assert.equal(STEADFAST_PATHS.syncLocations, "/api/v1/admin/courier/steadfast/sync-locations");
  assert.equal(STEADFAST_PATHS.balance, "/api/v1/admin/courier/steadfast/balance");
  assert.equal(STEADFAST_PATHS.payments, "/api/v1/admin/courier/steadfast/payments");
  assert.equal(
    STEADFAST_PATHS.paymentDetail("PAY-42"),
    "/api/v1/admin/courier/steadfast/payments/PAY-42",
  );
  assert.equal(
    STEADFAST_PATHS.reconcilePayment("PAY-42"),
    "/api/v1/admin/courier/steadfast/payments/PAY-42/reconcile",
  );
});

test("formatSteadfastStatusMeta clearly distinguishes Pending Rider Approval vs Confirmed states", () => {
  const pendingDelivered = formatSteadfastStatusMeta("delivered_approval_pending");
  assert.equal(pendingDelivered.isPendingApproval, true);
  assert.equal(pendingDelivered.isConfirmed, false);
  assert.equal(pendingDelivered.tone, "amber");
  assert.match(pendingDelivered.label, /Pending Rider Approval/);

  const pendingCancelled = formatSteadfastStatusMeta("cancelled_approval_pending");
  assert.equal(pendingCancelled.isPendingApproval, true);
  assert.equal(pendingCancelled.isConfirmed, false);

  const delivered = formatSteadfastStatusMeta("delivered");
  assert.equal(delivered.isConfirmed, true);
  assert.equal(delivered.isPendingApproval, false);
  assert.equal(delivered.tone, "emerald");

  const partial = formatSteadfastStatusMeta("partial_delivered");
  assert.equal(partial.isConfirmed, true);
  assert.equal(partial.tone, "amber");

  const cancelled = formatSteadfastStatusMeta("cancelled");
  assert.equal(cancelled.isConfirmed, true);
  assert.equal(cancelled.tone, "rose");
});

test("formatReturnStageMeta differentiates Return Processing, Rider Assigned, and Return Received", () => {
  assert.equal(formatReturnStageMeta(null, false), null);

  const proc = formatReturnStageMeta("cancelled_return_proccessing", false);
  assert.ok(proc);
  assert.equal(proc.label, "Return Processing");
  assert.equal(proc.received, false);

  const rider = formatReturnStageMeta("cancelled_return_rider_assigned", false);
  assert.ok(rider);
  assert.equal(rider.label, "Return Rider Assigned");
  assert.equal(rider.received, false);

  const received = formatReturnStageMeta("cancelled_return_received", false);
  assert.ok(received);
  assert.equal(received.label, "Return Received");
  assert.equal(received.received, true);
  assert.equal(received.tone, "emerald");

  const flagOnly = formatReturnStageMeta(null, true);
  assert.ok(flagOnly);
  assert.equal(flagOnly.received, true);
});

test("extractOverviewKpis parses both numeric and object Steadfast parcel_states buckets", () => {
  const kpis = extractOverviewKpis({
    data: {
      in_review: { count: 12, cod_amount: 18500 },
      delivery_processing: { count: 27, cod_amount: 42000 },
      cod_processing: { count: 9, cod_amount: 15200 },
      return_requests: 4,
    },
  });
  assert.deepEqual(kpis.inReview, { count: 12, codAmount: 18500 });
  assert.deepEqual(kpis.deliveryProcessing, { count: 27, codAmount: 42000 });
  assert.deepEqual(kpis.codProcessing, { count: 9, codAmount: 15200 });
  assert.deepEqual(kpis.returnRequests, { count: 4, codAmount: 0 });
});

test("mapShipment, mapTrackingEvents, mapReturnRequestItem, and mapPaymentItem decode backend payloads", () => {
  const shipment = mapShipment({
    id: "sh-1",
    order_id: "ord-1",
    provider: "steadfast",
    invoice: "IM-2026-0001",
    consignment_id: "987654",
    tracking_code: "SF-TRK-001",
    cod_amount: 1450,
    delivery_status: "delivered",
    return_status: null,
    is_final: true,
    is_return_received: false,
    tracking_events: [{ status: "delivered", tracking_message: "Delivered", created_at: "2026-11-25T10:00:00Z" }],
    settled_payment_id: "PAY-1",
    settled_amount: 1450,
    created_at: "2026-11-24T10:00:00Z",
    updated_at: "2026-11-25T10:00:00Z",
  });
  assert.equal(shipment.consignmentId, "987654");
  assert.equal(shipment.trackingCode, "SF-TRK-001");
  assert.equal(shipment.codAmount, 1450);
  assert.equal(shipment.isFinal, true);
  assert.equal(shipment.settledPaymentId, "PAY-1");
  assert.equal(shipment.trackingEvents.length, 1);

  const evs = mapTrackingEvents([{ event: "At hub", time: "2026-11-25T08:00:00Z" }]);
  assert.equal(evs[0]?.message, "At hub");

  const retDone = mapReturnRequestItem({
    id: 55,
    consignment_id: "987654",
    invoice: "IM-1",
    status: "cancelled_return_received",
    reason: "Unreachable",
  });
  assert.equal(retDone.isReturnReceived, true);

  const retTransit = mapReturnRequestItem({
    id: 56,
    consignment_id: "987655",
    status: "pending",
  });
  assert.equal(retTransit.isReturnReceived, false);

  const pay = mapPaymentItem({
    id: "PAY-7",
    amount: "24500",
    status: "paid",
    payment_method: "Bank Transfer",
  });
  assert.equal(pay.id, "PAY-7");
  assert.equal(pay.amount, 24500);
  assert.equal(pay.method, "Bank Transfer");
});

test("Courier Hub route is registered under Order Management with orders RBAC & superadmin finance gate", () => {
  const orderGroup = ADMIN_NAV.find((g) => g.title === "Order Management");
  assert.ok(orderGroup);
  const children = orderGroup.items[0]?.children ?? [];
  const courierNav = children.find((c) => c.href === "/admin/orders/courier");
  assert.ok(courierNav);
  assert.equal(courierNav.label, "Courier Hub");
  assert.equal(courierNav.module, "orders");

  assert.equal(moduleForAdminPath("/admin/orders/courier"), "orders");
  assert.equal(isWideAdminPath("/admin/orders/courier"), true);
  assert.deepEqual(currentAdminPage("/admin/orders/courier"), {
    group: "Order Management",
    label: "Courier Hub",
  });

  // Superadmin gate for Tab 2 Finance & COD Reconciliation
  assert.equal(isSuperadmin("superadmin"), true);
  assert.equal(isSuperadmin("editor"), false);
  assert.equal(isSuperadmin("viewer"), false);
});

test("extractOverviewKpis unwraps nested parcel_states.states from live Steadfast responses", () => {
  const kpis = extractOverviewKpis({
    status: 200,
    states: {
      in_review: { count: 0, cod_amount: 0 },
      delivery_processing: { count: 1, cod_amount: 1530 },
      cod_processing: { count: 2, cod_amount: 3200 },
      return_requests: { count: 1 },
    },
  });
  assert.deepEqual(kpis.inReview, { count: 0, codAmount: 0 });
  assert.deepEqual(kpis.deliveryProcessing, { count: 1, codAmount: 1530 });
  assert.deepEqual(kpis.codProcessing, { count: 2, codAmount: 3200 });
  assert.deepEqual(kpis.returnRequests, { count: 1, codAmount: 0 });
});

