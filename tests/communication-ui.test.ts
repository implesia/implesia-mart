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
  avatarGradientClass,
  avatarInitials,
  channelGroupForType,
  channelTypeLabel,
  decodeConversation,
  decodeMessage,
  formatDateDivider,
  formatPresenceStatus,
  groupThreadMessages,
  mergeIncomingMessage,
  parseRealtimeMessagePayload,
  parseRealtimePresencePayload,
  prependOlderMessages,
  primaryParticipant,
  shouldShowSupportWidget,
  statusBadgeMeta,
  type ConversationItem,
  type MessageItem,
} from "@/lib/mart-api/communication";

function makeMsg(overrides: Partial<MessageItem> = {}): MessageItem {
  return {
    id: "m-1",
    conversationId: "conv-1",
    senderId: "u-1",
    senderRole: "customer",
    senderName: "Nadia",
    senderAvatarUrl: null,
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

test("parseRealtimeMessagePayload decodes WS message.created frames including internal notes and avatars", () => {
  const parsed = parseRealtimeMessagePayload({
    id: "msg-99",
    conversation_id: "conv-77",
    sender_id: "staff-1",
    sender_role: "superadmin",
    sender_name: "Admin Lead",
    sender_avatar_url: "/media/avatars/admin.png",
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
  assert.ok(parsed.senderAvatarUrl?.includes("/media/avatars/admin.png"));
  assert.equal(parseRealtimeMessagePayload({ bad: true }), null);
});

test("statusBadgeMeta, channelTypeLabel, and channelGroupForType cover all 5 marketplace channels", () => {
  assert.equal(statusBadgeMeta("open").label, "Open");
  assert.equal(statusBadgeMeta("pending").label, "Pending");
  assert.equal(statusBadgeMeta("resolved").label, "Resolved");
  assert.equal(statusBadgeMeta("closed").label, "Closed");

  assert.equal(channelTypeLabel("customer_support"), "Customer Support");
  assert.equal(channelTypeLabel("seller_support"), "Seller Support");
  assert.equal(channelTypeLabel("customer_seller"), "Customer ↔ Seller");
  assert.equal(channelTypeLabel("dropshipper_support"), "Dropshipper Support");
  assert.equal(channelTypeLabel("customer_dropshipper"), "Customer ↔ Dropshipper");

  assert.equal(channelGroupForType("customer_support"), "customer");
  assert.equal(channelGroupForType("seller_support"), "seller");
  assert.equal(channelGroupForType("customer_seller"), "seller");
  assert.equal(channelGroupForType("dropshipper_support"), "dropshipper");
  assert.equal(channelGroupForType("customer_dropshipper"), "dropshipper");
});

test("communication module is wired into dynamic RBAC, collapsible admin nav, and customer dashboard nav", () => {
  assert.equal(moduleForAdminPath("/admin/communication"), "communication");
  assert.equal(moduleForAdminPath("/admin/communication/customers"), "communication");
  assert.equal(moduleForAdminPath("/admin/communication/sellers"), "communication");
  assert.equal(moduleForAdminPath("/admin/communication/dropshippers"), "communication");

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
  assert.equal(commNav.label, "Communication Management");
  assert.equal(commNav.module, "communication");
  assert.equal(commNav.badge, "communication");
  assert.deepEqual(
    commNav.children?.map((c) => c.href),
    [
      "/admin/communication",
      "/admin/communication/customers",
      "/admin/communication/sellers",
      "/admin/communication/dropshippers",
    ],
  );
  assert.deepEqual(
    commNav.children?.map((c) => c.badge),
    [
      undefined,
      "communication_customer",
      "communication_seller",
      "communication_dropshipper",
    ],
  );

  assert.equal(isWideAdminPath("/admin/communication"), true);
  assert.equal(isWideAdminPath("/admin/communication/customers"), true);
  assert.equal(isWideAdminPath("/admin/communication/sellers"), true);
  assert.equal(isWideAdminPath("/admin/communication/dropshippers"), true);

  const dashItems = DASHBOARD_NAV_GROUPS.flatMap((g) => g.items);
  const msgNav = dashItems.find((item) => item.href === "/dashboard/messages");
  assert.ok(msgNav);
  assert.equal(msgNav.badge, "messages");
});

test("avatarInitials and avatarGradientClass provide deterministic clean fallbacks", () => {
  assert.equal(avatarInitials("Tariq Hasan"), "TH");
  assert.equal(avatarInitials("Rina"), "RI");
  assert.equal(avatarInitials("  Md  Ashraful  Islam  "), "MI");
  assert.equal(avatarInitials(""), "?");
  assert.equal(avatarInitials(null), "?");

  const g1 = avatarGradientClass("Tariq Hasan");
  const g2 = avatarGradientClass("Tariq Hasan");
  assert.equal(g1, g2);
  assert.match(g1, /^from-\w+-500 to-\w+-600$/);
});

test("formatDateDivider formats Today, Yesterday, and calendar dates", () => {
  const now = new Date("2026-11-27T12:00:00Z");
  assert.equal(formatDateDivider("2026-11-27T08:30:00Z", now), "Today");
  assert.equal(formatDateDivider("2026-11-26T18:00:00Z", now), "Yesterday");
  assert.match(formatDateDivider("2026-11-20T10:00:00Z", now), /20 Nov 2026/);
});

test("groupThreadMessages inserts date dividers and anchors avatars to bottom bubble within 2 minutes", () => {
  const now = new Date("2026-11-27T12:00:00Z");
  const messages: MessageItem[] = [
    makeMsg({ id: "m1", senderId: "c1", senderRole: "customer", createdAt: "2026-11-26T10:00:00Z" }),
    makeMsg({ id: "m2", senderId: "c1", senderRole: "customer", createdAt: "2026-11-27T10:00:00Z" }),
    makeMsg({ id: "m3", senderId: "c1", senderRole: "customer", createdAt: "2026-11-27T10:01:00Z" }),
    // Same sender but > 2 min later -> new group
    makeMsg({ id: "m4", senderId: "c1", senderRole: "customer", createdAt: "2026-11-27T10:05:00Z" }),
    // Staff internal note separated from staff public reply
    makeMsg({ id: "m5", senderId: "s1", senderRole: "editor", isInternalNote: true, createdAt: "2026-11-27T10:05:30Z" }),
    makeMsg({ id: "m6", senderId: "s1", senderRole: "editor", isInternalNote: false, createdAt: "2026-11-27T10:05:45Z" }),
  ];

  const grouped = groupThreadMessages(messages, { now });
  const dates = grouped.filter((g) => g.kind === "date");
  assert.deepEqual(
    dates.map((d) => d.label),
    ["Yesterday", "Today"],
  );

  const msgEntries = grouped.filter((g) => g.kind === "message");
  assert.equal(msgEntries.length, 6);

  // m2 + m3 grouped together -> m2 has showAvatar=false, m3 has showAvatar=true
  assert.equal(msgEntries[1].message.id, "m2");
  assert.equal(msgEntries[1].isFirstInGroup, true);
  assert.equal(msgEntries[1].isLastInGroup, false);
  assert.equal(msgEntries[1].showAvatar, false);

  assert.equal(msgEntries[2].message.id, "m3");
  assert.equal(msgEntries[2].isFirstInGroup, false);
  assert.equal(msgEntries[2].isLastInGroup, true);
  assert.equal(msgEntries[2].showAvatar, true);

  // m4 starts a fresh group (> 2 min gap)
  assert.equal(msgEntries[3].message.id, "m4");
  assert.equal(msgEntries[3].isFirstInGroup, true);
  assert.equal(msgEntries[3].showAvatar, true);

  // m5 (internal note) and m6 (public reply) are NOT merged into one group
  assert.equal(msgEntries[4].isLastInGroup, true);
  assert.equal(msgEntries[5].isFirstInGroup, true);
});

test("decoders and primaryParticipant hydrate dropshipper, isOnline, and senderAvatarUrl", () => {
  const conv: ConversationItem = decodeConversation({
    id: "c-drop",
    type: "dropshipper_support",
    status: "open",
    subject: "Bulk order",
    customer_id: null,
    seller_id: null,
    dropshipper_id: "d-1",
    order_id: null,
    product_id: null,
    assigned_staff_id: null,
    customer: null,
    seller: null,
    dropshipper: {
      id: "d-1",
      full_name: "Dhaka Dropship",
      email: "drop@example.com",
      phone: "01711000000",
      role: "dropshipper",
      avatar_url: "/media/avatars/d1.webp",
    },
    assigned_staff: null,
    is_online: true,
    last_message_at: "2026-11-27T10:00:00Z",
    last_message_preview: "Need quote",
    unread_count: 2,
    created_at: "2026-11-27T09:00:00Z",
    updated_at: "2026-11-27T10:00:00Z",
  });

  assert.equal(conv.isOnline, true);
  assert.equal(conv.dropshipperId, "d-1");
  const primary = primaryParticipant(conv);
  assert.equal(primary.roleLabel, "Dropshipper");
  assert.equal(primary.participant?.fullName, "Dhaka Dropship");
  assert.ok(primary.participant?.avatarUrl?.endsWith("/media/avatars/d1.webp"));

  const msg = decodeMessage({
    id: "msg-1",
    conversation_id: "c-drop",
    sender_id: "d-1",
    sender_role: "dropshipper",
    sender_name: "Dhaka Dropship",
    sender_avatar_url: "/media/avatars/d1.webp",
    body: "Need quote",
    attachment_url: null,
    is_internal_note: false,
    created_at: "2026-11-27T10:00:00Z",
  });
  assert.ok(msg.senderAvatarUrl?.endsWith("/media/avatars/d1.webp"));
});

test("formatPresenceStatus and parseRealtimePresencePayload handle online and relative last-seen states", () => {
  const now = new Date("2026-11-27T12:00:00Z");

  assert.equal(formatPresenceStatus(true, null, now), "Active now");
  assert.equal(formatPresenceStatus(true, "2026-11-27T10:00:00Z", now), "Active now");
  assert.equal(formatPresenceStatus(false, null, now), "Offline");
  assert.equal(formatPresenceStatus(false, "2026-11-27T11:59:30Z", now), "Active just now");
  assert.equal(formatPresenceStatus(false, "2026-11-27T11:55:00Z", now), "Active 5m ago");
  assert.equal(formatPresenceStatus(false, "2026-11-27T09:00:00Z", now), "Active 3h ago");
  assert.equal(formatPresenceStatus(false, "2026-11-26T10:00:00Z", now), "Active yesterday");
  assert.equal(formatPresenceStatus(false, "2026-11-23T10:00:00Z", now), "Active 4d ago");
  assert.match(formatPresenceStatus(false, "2026-11-18T10:00:00Z", now), /Last seen 18 Nov/);

  const parsed = parseRealtimePresencePayload({
    user_id: "u-99",
    is_online: false,
    last_seen_at: "2026-11-27T11:55:00Z",
  });
  assert.deepEqual(parsed, {
    userId: "u-99",
    isOnline: false,
    lastSeenAt: "2026-11-27T11:55:00Z",
  });
  assert.equal(parseRealtimePresencePayload({ bad: true }), null);
});
