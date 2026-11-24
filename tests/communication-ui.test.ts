import assert from "node:assert/strict";
import test from "node:test";

import { DASHBOARD_NAV_GROUPS } from "@/app/(client)/dashboard/_components/dashboard-nav";
import { ADMIN_NAV, isWideAdminPath } from "@/app/admin/_config/nav";
import {
  canReadModule,
  canWriteModule,
  moduleForAdminPath,
} from "@/lib/admin/staff-role";
import {
  channelTypeLabel,
  mergeIncomingMessage,
  parseRealtimeMessagePayload,
  prependOlderMessages,
  shouldShowSupportWidget,
  statusBadgeMeta,
  type MessageItem,
} from "@/lib/mart-api/communication";

function makeMsg(overrides: Partial<MessageItem> = {}): MessageItem {
  return {
    id: "m-1",
    conversationId: "conv-1",
    senderId: "u-1",
    senderRole: "customer",
    senderName: "Nadia",
    body: "Hello",
    attachmentUrl: null,
    isInternalNote: false,
    createdAt: "2026-11-22T10:00:00.000Z",
    ...overrides,
  };
}

test("shouldShowSupportWidget hides widget on /admin, /checkout, and /dashboard/messages", () => {
  assert.equal(shouldShowSupportWidget("/"), true);
  assert.equal(shouldShowSupportWidget("/products/jamdani-saree"), true);
  assert.equal(shouldShowSupportWidget("/dashboard"), true);
  assert.equal(shouldShowSupportWidget("/dashboard/orders"), true);

  assert.equal(shouldShowSupportWidget("/admin"), false);
  assert.equal(shouldShowSupportWidget("/admin/communication"), false);
  assert.equal(shouldShowSupportWidget("/checkout"), false);
  assert.equal(shouldShowSupportWidget("/checkout/confirm"), false);
  assert.equal(shouldShowSupportWidget("/dashboard/messages"), false);
});

test("mergeIncomingMessage deduplicates by id and keeps chronological ascending order", () => {
  const m1 = makeMsg({ id: "m-1", createdAt: "2026-11-22T10:00:00.000Z", body: "First" });
  const m2 = makeMsg({ id: "m-2", createdAt: "2026-11-22T10:01:00.000Z", body: "Second" });
  const m3 = makeMsg({ id: "m-3", createdAt: "2026-11-22T10:02:00.000Z", body: "Third" });

  let list = mergeIncomingMessage([m1], m3);
  list = mergeIncomingMessage(list, m2);
  list = mergeIncomingMessage(list, m2); // duplicate ignored

  assert.deepEqual(
    list.map((m) => m.id),
    ["m-1", "m-2", "m-3"],
  );
});

test("prependOlderMessages merges cursor pages without overlap and preserves chronological order", () => {
  const newer = [
    makeMsg({ id: "m-3", createdAt: "2026-11-22T10:03:00.000Z" }),
    makeMsg({ id: "m-4", createdAt: "2026-11-22T10:04:00.000Z" }),
  ];
  const olderFromApi = [
    makeMsg({ id: "m-3", createdAt: "2026-11-22T10:03:00.000Z" }), // overlap
    makeMsg({ id: "m-2", createdAt: "2026-11-22T10:02:00.000Z" }),
    makeMsg({ id: "m-1", createdAt: "2026-11-22T10:01:00.000Z" }),
  ];

  const merged = prependOlderMessages(newer, olderFromApi);
  assert.deepEqual(
    merged.map((m) => m.id),
    ["m-1", "m-2", "m-3", "m-4"],
  );
});

test("parseRealtimeMessagePayload decodes WS message.created frames including internal notes", () => {
  const parsed = parseRealtimeMessagePayload({
    id: "msg-99",
    conversation_id: "conv-77",
    sender_id: "staff-1",
    sender_role: "superadmin",
    sender_name: "Admin Lead",
    body: "Check courier SLA",
    attachment_url: "/media/chat/sample.png",
    is_internal_note: true,
    created_at: "2026-11-22T11:00:00.000Z",
  });
  assert.ok(parsed);
  assert.equal(parsed.id, "msg-99");
  assert.equal(parsed.conversationId, "conv-77");
  assert.equal(parsed.isInternalNote, true);
  assert.ok(parsed.attachmentUrl?.includes("/media/chat/sample.png"));
  assert.equal(parseRealtimeMessagePayload({ bad: true }), null);
});

test("statusBadgeMeta and channelTypeLabel cover all statuses and seller-ready channels", () => {
  assert.equal(statusBadgeMeta("open").label, "Open");
  assert.equal(statusBadgeMeta("pending").label, "Pending");
  assert.equal(statusBadgeMeta("resolved").label, "Resolved");
  assert.equal(statusBadgeMeta("closed").label, "Closed");

  assert.equal(channelTypeLabel("customer_support"), "Customer Support");
  assert.equal(channelTypeLabel("seller_support"), "Seller Support");
  assert.equal(channelTypeLabel("customer_seller"), "Customer ↔ Seller");
});

test("communication module is wired into dynamic RBAC, admin nav, and customer dashboard nav", () => {
  assert.equal(moduleForAdminPath("/admin/communication"), "communication");
  assert.equal(canWriteModule("superadmin", {}, "communication"), true);
  assert.equal(canWriteModule("editor", {}, "communication"), true);
  assert.equal(canReadModule("viewer", {}, "communication"), true);
  assert.equal(canWriteModule("viewer", {}, "communication"), false);
  assert.equal(
    canWriteModule("support_agent", { communication: "read_write" }, "communication"),
    true,
  );
  assert.equal(canReadModule("support_agent", {}, "communication"), false);

  const adminItems = ADMIN_NAV.flatMap((g) => g.items);
  const commNav = adminItems.find((item) => item.href === "/admin/communication");
  assert.ok(commNav);
  assert.equal(commNav.module, "communication");
  assert.equal(commNav.badge, "communication");
  assert.equal(isWideAdminPath("/admin/communication"), true);

  const dashItems = DASHBOARD_NAV_GROUPS.flatMap((g) => g.items);
  const msgNav = dashItems.find((item) => item.href === "/dashboard/messages");
  assert.ok(msgNav);
  assert.equal(msgNav.badge, "messages");
});
