import assert from "node:assert/strict";
import { describe, it, beforeEach } from "node:test";

import {
  claimChatAlertMessage,
  extractConversationIdFromSearch,
  formatChatTabTitle,
  isChatSoundEnabled,
  resetChatAlertClaimsForTest,
  setChatSoundEnabled,
  shouldSuppressChatAlert,
} from "../lib/realtime/chat-sound.ts";

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

describe("Phase 22: chat-sound & alert helpers", () => {
  beforeEach(() => {
    resetChatAlertClaimsForTest();
  });

  it("deduplicates incoming message chimes across tabs via storage", () => {
    const store = new MemoryStorage();
    const now = 1_700_000_000_000;

    // First tab claims message m-1
    assert.equal(claimChatAlertMessage("admin", "m-1", store, now), true);
    // Second tab (or duplicate event) sees m-1 already claimed
    assert.equal(claimChatAlertMessage("admin", "m-1", store, now + 500), false);
    // Different message id is claimed cleanly
    assert.equal(claimChatAlertMessage("admin", "m-2", store, now + 1000), true);
    // Different scope is tracked independently
    assert.equal(claimChatAlertMessage("customer", "m-1", store, now + 1000), true);
  });

  it("suppresses alerts for own messages, internal notes on customer scope, and active visible thread", () => {
    // Own message suppressed
    assert.equal(
      shouldSuppressChatAlert({
        scope: "customer",
        conversationId: "conv-1",
        senderId: "user-1",
        currentUserId: "user-1",
        visibilityState: "hidden",
        activeConversationId: null,
      }),
      true,
    );

    // Internal note suppressed on customer scope
    assert.equal(
      shouldSuppressChatAlert({
        scope: "customer",
        conversationId: "conv-1",
        senderId: "staff-1",
        currentUserId: "user-1",
        isInternalNote: true,
        visibilityState: "hidden",
        activeConversationId: null,
      }),
      true,
    );

    // Active visible thread suppressed
    assert.equal(
      shouldSuppressChatAlert({
        scope: "admin",
        conversationId: "conv-42",
        senderId: "cust-9",
        currentUserId: "staff-1",
        visibilityState: "visible",
        activeConversationId: "conv-42",
      }),
      true,
    );

    // Active thread when tab is HIDDEN is NOT suppressed (so background alerts fire)
    assert.equal(
      shouldSuppressChatAlert({
        scope: "admin",
        conversationId: "conv-42",
        senderId: "cust-9",
        currentUserId: "staff-1",
        visibilityState: "hidden",
        activeConversationId: "conv-42",
      }),
      false,
    );

    // Different thread while visible is NOT suppressed
    assert.equal(
      shouldSuppressChatAlert({
        scope: "admin",
        conversationId: "conv-99",
        senderId: "cust-9",
        currentUserId: "staff-1",
        visibilityState: "visible",
        activeConversationId: "conv-42",
      }),
      false,
    );
  });

  it("persists per-scope mute settings independently with default enabled", () => {
    const store = new MemoryStorage();
    assert.equal(isChatSoundEnabled("admin", store), true);
    assert.equal(isChatSoundEnabled("customer", store), true);

    setChatSoundEnabled("admin", false, store);
    assert.equal(isChatSoundEnabled("admin", store), false);
    assert.equal(isChatSoundEnabled("customer", store), true);

    setChatSoundEnabled("admin", true, store);
    assert.equal(isChatSoundEnabled("admin", store), true);
  });

  it("extracts ?id=<conversationId> deep-link parameter cleanly", () => {
    assert.equal(
      extractConversationIdFromSearch("?id=conv-abc-123"),
      "conv-abc-123",
    );
    assert.equal(
      extractConversationIdFromSearch("?tab=open&id=conv-xyz&foo=bar"),
      "conv-xyz",
    );
    assert.equal(extractConversationIdFromSearch("?id=   "), null);
    assert.equal(extractConversationIdFromSearch(""), null);
  });

  it("formats browser tab title cleanly without clobbering order alerts", () => {
    assert.equal(
      formatChatTabTitle("Implesia Admin", 1),
      "(1) New Message • Implesia Admin",
    );
    assert.equal(
      formatChatTabTitle("(1) New Message • Implesia Admin", 3),
      "(3) New Messages • Implesia Admin",
    );
    assert.equal(
      formatChatTabTitle("(3) New Messages • Implesia Admin", 0),
      "Implesia Admin",
    );
    // Preserves existing order alert prefix
    assert.equal(
      formatChatTabTitle("(2) New orders — Implesia Admin", 1),
      "(2) New orders — Implesia Admin",
    );
  });
});
