"use client";

export type ChatAlertScope = "admin" | "customer";
export type BrowserNotificationPermission =
  | "granted"
  | "denied"
  | "default"
  | "unsupported";

export const CHAT_SOUND_STORAGE_KEYS: Record<ChatAlertScope, string> = {
  admin: "implesia.chat.sound.admin",
  customer: "implesia.chat.sound.customer",
};

const CHAT_ALERTED_STORAGE_PREFIX = "implesia.chat.alerted.";
const CHAT_ALERT_CHANNEL = "implesia.chat.alerts.v1";
const ALERTED_TTL_MS = 2 * 60 * 1000;
const MAX_ALERTED_IDS = 120;

export const CHAT_SOUND_CHANGED_EVENT = "implesia:chat-sound-changed";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage) return storage;
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isChatSoundEnabled(
  scope: ChatAlertScope,
  storage?: StorageLike | null,
): boolean {
  const store = resolveStorage(storage);
  if (!store) return true;
  try {
    const raw = store.getItem(CHAT_SOUND_STORAGE_KEYS[scope]);
    if (raw === null) return true;
    return raw !== "0" && raw !== "false";
  } catch {
    return true;
  }
}

export function setChatSoundEnabled(
  scope: ChatAlertScope,
  enabled: boolean,
  storage?: StorageLike | null,
): boolean {
  const store = resolveStorage(storage);
  if (store) {
    try {
      store.setItem(CHAT_SOUND_STORAGE_KEYS[scope], enabled ? "1" : "0");
    } catch {
      /* ignore storage quota errors */
    }
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(CHAT_SOUND_CHANGED_EVENT, { detail: { scope, enabled } }),
    );
  }
  return enabled;
}

export type ChatSuppressionInput = {
  scope: ChatAlertScope;
  conversationId: string;
  senderId: string | null | undefined;
  currentUserId: string | null | undefined;
  senderRole?: string | null;
  isInternalNote?: boolean;
  visibilityState: "visible" | "hidden" | string;
  activeConversationId: string | null | undefined;
};

/**
 * Smart suppression rules:
 * (a) Never alert for messages sent by the current user.
 * (b) Never alert when the user is actively viewing that exact open conversation
 *     while the tab is visible.
 * (c) Never alert for internal notes on the customer scope.
 */
export function shouldSuppressChatAlert(input: ChatSuppressionInput): boolean {
  if (input.scope === "customer" && input.isInternalNote) {
    return true;
  }
  if (
    input.senderId &&
    input.currentUserId &&
    input.senderId === input.currentUserId
  ) {
    return true;
  }
  if (
    input.visibilityState === "visible" &&
    Boolean(input.activeConversationId) &&
    input.activeConversationId === input.conversationId
  ) {
    return true;
  }
  return false;
}

/**
 * Roles that represent external support senders (triggering admin chat alerts,
 * chimes, and toasts when they send a non-internal message).
 */
export function isIncomingSupportSenderRole(role: string | null | undefined): boolean {
  const normalized = (role ?? "").trim().toLowerCase();
  return normalized === "customer" || normalized === "seller" || normalized === "dropshipper";
}

const memoryClaimed = new Map<string, number>();

/**
 * Cross-tab deduplication using localStorage + in-memory guard so opening
 * multiple tabs plays the chime / fires a browser notification at most ONCE
 * per incoming message ID.
 */
export function claimChatAlertMessage(
  scope: ChatAlertScope,
  messageId: string,
  storage?: StorageLike | null,
  now = Date.now(),
): boolean {
  const id = messageId.trim();
  if (!id) return false;

  const memKey = `${scope}:${id}`;
  const memSeenAt = memoryClaimed.get(memKey);
  if (memSeenAt !== undefined && now - memSeenAt < ALERTED_TTL_MS) {
    return false;
  }

  const store = resolveStorage(storage);
  const storageKey = `${CHAT_ALERTED_STORAGE_PREFIX}${scope}`;
  if (store) {
    try {
      const raw = store.getItem(storageKey);
      const parsed: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
      const pruned: Record<string, number> = {};
      const entries = Object.entries(parsed)
        .filter(([, ts]) => typeof ts === "number" && now - ts < ALERTED_TTL_MS)
        .sort((a, b) => b[1] - a[1])
        .slice(0, MAX_ALERTED_IDS - 1);

      for (const [k, ts] of entries) {
        pruned[k] = ts;
      }

      if (pruned[id] !== undefined) {
        memoryClaimed.set(memKey, pruned[id]);
        return false;
      }

      pruned[id] = now;
      store.setItem(storageKey, JSON.stringify(pruned));
    } catch {
      /* Fall back to in-memory dedupe if storage is blocked */
    }
  }

  memoryClaimed.set(memKey, now);
  if (memoryClaimed.size > MAX_ALERTED_IDS * 2) {
    for (const [k, ts] of memoryClaimed) {
      if (now - ts >= ALERTED_TTL_MS) memoryClaimed.delete(k);
    }
  }

  if (typeof BroadcastChannel !== "undefined") {
    try {
      const ch = new BroadcastChannel(CHAT_ALERT_CHANNEL);
      ch.postMessage({ type: "claimed", scope, messageId: id, ts: now });
      ch.close();
    } catch {
      /* BroadcastChannel unavailable */
    }
  }

  return true;
}

/** Reset in-memory claim cache (used in unit tests). */
export function resetChatAlertClaimsForTest(): void {
  memoryClaimed.clear();
}

/** Parse `?id=<conversationId>` deep-link parameter safely. */
export function extractConversationIdFromSearch(
  search: string | URLSearchParams | null | undefined,
): string | null {
  if (!search) return null;
  const params =
    typeof search === "string" ? new URLSearchParams(search) : search;
  const raw = params.get("id")?.trim();
  return raw ? raw : null;
}

const CHAT_TITLE_PREFIX_RE = /^\(\d+\)\s+New Messages?\s+•\s+/;

/**
 * Updates browser tab title for unread chat messages while preserving any
 * existing Order Alert prefix (e.g. `(2) New orders — ...`).
 */
export function formatChatTabTitle(
  currentTitle: string,
  unreadMessages: number,
): string {
  const cleaned = currentTitle.replace(CHAT_TITLE_PREFIX_RE, "");
  if (unreadMessages <= 0) return cleaned;
  // Don't clobber an active order alert prefix like "(1) ..."
  if (/^\(\d+\)\s+/.test(cleaned)) return cleaned;
  const label = unreadMessages === 1 ? "New Message" : "New Messages";
  return `(${unreadMessages}) ${label} • ${cleaned}`;
}

// ---------------------------------------------------------------------------
// Distinct Web Audio API Chat Chime (softer double-tone pop, distinct from
// the Admin new-order alert chime)
// ---------------------------------------------------------------------------

type AudioContextCtor = typeof AudioContext;

let sharedAudioCtx: AudioContext | null = null;
let unlockInstalled = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext
  ) as AudioContextCtor | undefined;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

export function installChatAudioUnlock(): void {
  if (typeof window === "undefined" || unlockInstalled) return;
  unlockInstalled = true;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }
    if (ctx && ctx.state === "running") {
      window.removeEventListener("click", unlock);
      window.removeEventListener("keydown", unlock);
    }
  };

  window.addEventListener("click", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });

  if (typeof BroadcastChannel !== "undefined") {
    try {
      const ch = new BroadcastChannel(CHAT_ALERT_CHANNEL);
      ch.onmessage = (event: MessageEvent) => {
        const msg = event.data as {
          type?: string;
          scope?: ChatAlertScope;
          messageId?: string;
          ts?: number;
        };
        if (msg?.type === "claimed" && msg.scope && msg.messageId) {
          memoryClaimed.set(`${msg.scope}:${msg.messageId}`, msg.ts ?? Date.now());
        }
      };
    } catch {
      /* ignore */
    }
  }
}

export async function playChatChime(scope: ChatAlertScope): Promise<boolean> {
  if (!isChatSoundEnabled(scope)) return false;
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    const now = ctx.currentTime;
    // Soft pleasant double-tone pop: D5 (587.33 Hz) -> A5 (880 Hz) for admin,
    // E5 (659.25 Hz) -> B5 (987.77 Hz) for customer.
    const tones =
      scope === "admin"
        ? [
            { freq: 587.33, start: 0, duration: 0.11, peak: 0.11 },
            { freq: 880.0, start: 0.1, duration: 0.16, peak: 0.13 },
          ]
        : [
            { freq: 659.25, start: 0, duration: 0.1, peak: 0.1 },
            { freq: 987.77, start: 0.095, duration: 0.15, peak: 0.12 },
          ];

    for (const tone of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(tone.freq, now + tone.start);

      gain.gain.setValueAtTime(0.0001, now + tone.start);
      gain.gain.exponentialRampToValueAtTime(tone.peak, now + tone.start + 0.018);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + tone.start + tone.duration,
      );

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + tone.start);
      osc.stop(now + tone.start + tone.duration + 0.02);
    }
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Native Browser Notifications (when tab is hidden)
// ---------------------------------------------------------------------------

export function getBrowserNotificationPermission(): BrowserNotificationPermission {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return "unsupported";
  }
  const value = Notification.permission;
  if (value === "granted" || value === "denied" || value === "default") {
    return value;
  }
  return "unsupported";
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return "unsupported";
  }
  try {
    const result = await Notification.requestPermission();
    if (result === "granted" || result === "denied" || result === "default") {
      return result;
    }
    return "unsupported";
  } catch {
    return getBrowserNotificationPermission();
  }
}

export function showChatBrowserNotification(params: {
  title: string;
  body: string;
  conversationId: string;
  href: string;
}): void {
  if (typeof window === "undefined" || typeof Notification === "undefined") return;
  if (Notification.permission !== "granted") return;
  try {
    const notification = new Notification(params.title, {
      body: params.body,
      tag: `implesia-chat-${params.conversationId}`,
      icon: "/favicon.ico",
    });
    notification.onclick = () => {
      window.focus();
      window.location.assign(params.href);
      notification.close();
    };
  } catch {
    /* Browser blocked notification */
  }
}
