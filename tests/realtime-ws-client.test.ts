import assert from "node:assert/strict";
import test from "node:test";

import {
  applyRealtimeOrder,
  emptyAlertSnapshot,
  parseRealtimeOrderPayload,
} from "@/lib/admin/order-alerts";
import {
  HEARTBEAT_PING_MS,
  MAX_BACKOFF_MS,
  RealtimeWSClient,
  WS_OPEN_STATE,
  broadcastChannelName,
  computeBackoffMs,
  leaderStorageKey,
  ticketEndpointForScope,
  type RealtimeBroadcastChannel,
  type RealtimeConnectionState,
  type RealtimeEnvelope,
  type RealtimeSocket,
  type RealtimeStorage,
  type TicketFetchResult,
} from "@/lib/realtime/ws-client";
import { buildPublicWsUrl } from "@/lib/realtime/ws-url";

function createMemoryStorage(): RealtimeStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => (map.has(key) ? map.get(key)! : null),
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

class FakeChannelHub {
  private readonly channels = new Map<string, Set<FakeChannel>>();

  open(name: string): RealtimeBroadcastChannel {
    const ch = new FakeChannel(name, this);
    let set = this.channels.get(name);
    if (!set) {
      set = new Set();
      this.channels.set(name, set);
    }
    set.add(ch);
    return ch;
  }

  broadcast(name: string, sender: FakeChannel, data: unknown): void {
    const peers = this.channels.get(name);
    if (!peers) return;
    for (const peer of peers) {
      if (peer !== sender && peer.onmessage) {
        peer.onmessage({ data });
      }
    }
  }

  remove(name: string, ch: FakeChannel): void {
    this.channels.get(name)?.delete(ch);
  }
}

class FakeChannel implements RealtimeBroadcastChannel {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  private closed = false;
  private readonly name: string;
  private readonly hub: FakeChannelHub;

  constructor(name: string, hub: FakeChannelHub) {
    this.name = name;
    this.hub = hub;
  }

  postMessage(message: unknown): void {
    if (this.closed) return;
    this.hub.broadcast(this.name, this, message);
  }

  close(): void {
    this.closed = true;
    this.hub.remove(this.name, this);
  }
}

class FakeSocket implements RealtimeSocket {
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event: { code?: number; reason?: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  readonly sent: string[] = [];
  readonly url: string;

  constructor(url: string) {
    this.url = url;
  }

  open(): void {
    this.readyState = WS_OPEN_STATE;
    this.onopen?.();
  }

  receive(envelope: RealtimeEnvelope): void {
    this.onmessage?.({ data: JSON.stringify(envelope) });
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(code = 1000, reason = ""): void {
    this.readyState = 3;
    this.onclose?.({ code, reason });
  }
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

test("buildPublicWsUrl converts HTTP/HTTPS API URLs cleanly and honors explicit override", () => {
  assert.equal(buildPublicWsUrl("http://127.0.0.1:8001"), "ws://127.0.0.1:8001/api/v1/ws");
  assert.equal(buildPublicWsUrl("https://api.implesiamart.com/"), "wss://api.implesiamart.com/api/v1/ws");
  assert.equal(
    buildPublicWsUrl("https://api.implesiamart.com", "wss://rt.implesiamart.com/api/v1/ws/"),
    "wss://rt.implesiamart.com/api/v1/ws",
  );
});

test("admin and customer scopes remain strictly isolated", () => {
  assert.notEqual(leaderStorageKey("admin"), leaderStorageKey("customer"));
  assert.notEqual(broadcastChannelName("admin"), broadcastChannelName("customer"));
  assert.equal(ticketEndpointForScope("admin"), "/api/auth/ws-ticket");
  assert.equal(ticketEndpointForScope("customer"), "/api/customer/ws-ticket");
});

test("computeBackoffMs grows exponentially with jitter and caps at 30s", () => {
  // random = 0.5 -> zero jitter offset
  assert.equal(computeBackoffMs(0, () => 0.5), 1000);
  assert.equal(computeBackoffMs(1, () => 0.5), 2000);
  assert.equal(computeBackoffMs(2, () => 0.5), 4000);
  assert.equal(computeBackoffMs(3, () => 0.5), 8000);
  assert.equal(computeBackoffMs(4, () => 0.5), 16000);
  assert.equal(computeBackoffMs(5, () => 0.5), MAX_BACKOFF_MS);
  assert.equal(computeBackoffMs(10, () => 0.5), MAX_BACKOFF_MS);

  // Jitter bounds (+/- 20%)
  assert.equal(computeBackoffMs(0, () => 0), 800);
  assert.equal(computeBackoffMs(0, () => 1), 1200);
  assert.ok(computeBackoffMs(8, () => 1) <= MAX_BACKOFF_MS);
});

test("leader-tab election opens ONLY 1 socket across multiple tabs and relays events & commands", async () => {
  const storage = createMemoryStorage();
  const hub = new FakeChannelHub();
  const sockets: FakeSocket[] = [];
  let ticketCalls = 0;
  const now = 100_000;

  const fetchTicket = async (): Promise<TicketFetchResult> => {
    ticketCalls += 1;
    return {
      ok: true,
      data: {
        ticket: `tkt-${ticketCalls}`,
        wsUrl: "ws://127.0.0.1:8001/api/v1/ws",
        channels: ["rt:staff:orders"],
      },
    };
  };

  const tab1 = new RealtimeWSClient("admin", {
    tabId: "tab-1",
    storage,
    createChannel: (name) => hub.open(name),
    createWebSocket: (url) => {
      const s = new FakeSocket(url);
      sockets.push(s);
      return s;
    },
    fetchTicket,
    isDocumentHidden: () => false,
    now: () => now,
    setPeriodic: () => 1 as unknown as ReturnType<typeof setInterval>,
    clearPeriodic: () => undefined,
  });

  const tab2 = new RealtimeWSClient("admin", {
    tabId: "tab-2",
    storage,
    createChannel: (name) => hub.open(name),
    createWebSocket: (url) => {
      const s = new FakeSocket(url);
      sockets.push(s);
      return s;
    },
    fetchTicket,
    isDocumentHidden: () => false,
    now: () => now,
    setPeriodic: () => 2 as unknown as ReturnType<typeof setInterval>,
    clearPeriodic: () => undefined,
  });

  const received1: RealtimeEnvelope[] = [];
  const received2: RealtimeEnvelope[] = [];
  const states2: RealtimeConnectionState[] = [];

  tab1.on("order.new", (env) => received1.push(env));
  tab2.on("order.new", (env) => received2.push(env));
  tab2.onStateChange((s) => states2.push(s));

  tab1.start();
  await flushMicrotasks();
  tab2.start();
  await flushMicrotasks();

  // Only ONE WebSocket opened and ONE ticket fetched across both tabs!
  assert.equal(tab1.leader, true);
  assert.equal(tab2.leader, false);
  assert.equal(ticketCalls, 1);
  assert.equal(sockets.length, 1);
  assert.equal(sockets[0].url, "ws://127.0.0.1:8001/api/v1/ws?ticket=tkt-1");

  sockets[0].open();
  assert.equal(tab1.connectionState, "connected");
  assert.equal(tab2.connectionState, "connected");
  assert.equal(states2[states2.length - 1], "connected");

  // Leader broadcasts incoming event to follower tab
  const orderEvent: RealtimeEnvelope = {
    type: "order.new",
    data: { id: "11111111-1111-4111-8111-111111111111", number: "IM-9001", total: 1850 },
  };
  sockets[0].receive(orderEvent);
  assert.equal(received1.length, 1);
  assert.equal(received2.length, 1);
  assert.equal(received2[0].data?.number, "IM-9001");

  // Follower tab command forwards through the single leader socket
  tab2.subscribeConversation("conv-abc");
  assert.equal(sockets[0].sent.length, 1);
  assert.deepEqual(JSON.parse(sockets[0].sent[0]), {
    type: "subscribe_conversation",
    conversation_id: "conv-abc",
  });

  // Leader resigns -> tab-2 seamlessly takes over with a fresh ticket and re-subscribes!
  tab1.stop();
  await flushMicrotasks();
  assert.equal(tab2.leader, true);
  assert.equal(ticketCalls, 2);
  assert.equal(sockets.length, 2);
  assert.equal(sockets[1].url, "ws://127.0.0.1:8001/api/v1/ws?ticket=tkt-2");

  sockets[1].open();
  assert.equal(tab2.connectionState, "connected");
  assert.deepEqual(JSON.parse(sockets[1].sent[0]), {
    type: "subscribe_conversation",
    conversation_id: "conv-abc",
  });

  tab2.stop();
});

test("heartbeat ping runs at 25s, reconnect fetches a fresh ticket with backoff, and 401 stops retries", async () => {
  const storage = createMemoryStorage();
  const sockets: FakeSocket[] = [];
  const intervals: Array<{ fn: () => void; ms: number }> = [];
  const timeouts: Array<{ fn: () => void; ms: number }> = [];
  let ticketCalls = 0;
  let nextAuthFail = false;

  const client = new RealtimeWSClient("customer", {
    tabId: "cust-tab",
    storage,
    createChannel: () => null,
    createWebSocket: (url) => {
      const s = new FakeSocket(url);
      sockets.push(s);
      return s;
    },
    fetchTicket: async () => {
      ticketCalls += 1;
      if (nextAuthFail) {
        return { ok: false, status: 401, authFailed: true };
      }
      return {
        ok: true,
        data: {
          ticket: `cust-tkt-${ticketCalls}`,
          wsUrl: "wss://api.implesiamart.com/api/v1/ws",
          channels: ["rt:user:123"],
        },
      };
    },
    isDocumentHidden: () => false,
    random: () => 0.5,
    setPeriodic: (fn, ms) => {
      intervals.push({ fn, ms });
      return intervals.length as unknown as ReturnType<typeof setInterval>;
    },
    clearPeriodic: () => undefined,
    setTimer: (fn, ms) => {
      timeouts.push({ fn, ms });
      return timeouts.length as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimer: () => undefined,
  });

  client.start();
  await flushMicrotasks();
  assert.equal(sockets.length, 1);
  sockets[0].open();
  assert.equal(client.connectionState, "connected");

  // Verify 25s heartbeat ping interval was registered and emits {"type":"ping"}
  const pingEntry = intervals.find((i) => i.ms === HEARTBEAT_PING_MS);
  assert.ok(pingEntry, "Expected 25s heartbeat ping interval");
  pingEntry.fn();
  assert.deepEqual(JSON.parse(sockets[0].sent[0]), { type: "ping" });

  // Unexpected close triggers backoff reconnect (1000ms) and fetches fresh ticket
  sockets[0].close(1006, "network_drop");
  assert.equal(client.connectionState, "reconnecting");
  assert.equal(timeouts.length, 1);
  assert.equal(timeouts[0].ms, 1000);

  timeouts[0].fn();
  await flushMicrotasks();
  assert.equal(ticketCalls, 2);
  assert.equal(sockets.length, 2);
  assert.equal(sockets[1].url, "wss://api.implesiamart.com/api/v1/ws?ticket=cust-tkt-2");

  // Second drop while disconnected -> transitions to fallback_polling and stops cleanly on 401
  nextAuthFail = true;
  sockets[1].close(1006, "offline");
  assert.equal(client.connectionState, "fallback_polling");
  assert.equal(timeouts.length, 2);
  assert.equal(timeouts[1].ms, 2000);

  timeouts[1].fn();
  await flushMicrotasks();
  assert.equal(ticketCalls, 3);
  assert.equal(client.connectionState, "fallback_polling");
  // No additional retry scheduled after 401 auth block
  assert.equal(timeouts.length, 2);

  client.stop();
});

test("parseRealtimeOrderPayload and applyRealtimeOrder fold and deduplicate order.new events", () => {
  const notice = parseRealtimeOrderPayload({
    id: "11111111-1111-4111-8111-111111111111",
    number: "IM-7777",
    customer_name: "Nabila Tasnim",
    total: 3450,
    payment_method: "bangla_qr",
    created_at: "2026-11-22T10:00:00.000Z",
  });
  assert.ok(notice);
  assert.equal(notice.number, "IM-7777");
  assert.equal(notice.customerName, "Nabila Tasnim");
  assert.equal(notice.paymentMethod, "bangla_qr");

  const snap0 = emptyAlertSnapshot();
  const first = applyRealtimeOrder(snap0, notice);
  assert.equal(first.fresh.length, 1);
  assert.equal(first.snapshot.unreadIds.length, 1);
  assert.equal(first.snapshot.cursor, "2026-11-22T10:00:00.000Z");

  // Duplicate event (e.g., from fallback reconciliation) is ignored cleanly
  const dup = applyRealtimeOrder(first.snapshot, notice);
  assert.equal(dup.fresh.length, 0);
  assert.equal(dup.snapshot.unreadIds.length, 1);
});
