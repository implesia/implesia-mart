/**
 * Monolith-friendly shared WebSocket client with Leader-Tab Election.
 *
 * Design guarantees:
 * - Isolated scopes ("admin" vs "customer") with separate localStorage leases,
 *   BroadcastChannels, and BFF ticket endpoints so sessions never mix.
 * - Leader-Tab Election ensures at most ONE live WebSocket connection per browser
 *   profile per scope even when 10+ tabs are open; the leader relays incoming
 *   events and connection state to sibling tabs over BroadcastChannel and forwards
 *   outbound commands from sibling tabs through its single socket.
 * - 25s heartbeat ping, exponential backoff reconnect with jitter (1s -> max 30s),
 *   automatic fresh single-use ticket fetch on every connect, and clean
 *   connectionState ("connected" | "reconnecting" | "fallback_polling").
 */

export type RealtimeScope = "admin" | "customer";

export type RealtimeConnectionState =
  | "connected"
  | "reconnecting"
  | "fallback_polling";

export type RealtimeEnvelope = {
  type: string;
  ts?: string;
  data?: Record<string, unknown>;
};

export type TicketResponse = {
  ticket: string;
  wsUrl: string;
  channels: string[];
  expiresIn?: number;
};

export type TicketFetchResult =
  | { ok: true; data: TicketResponse }
  | { ok: false; status: number; authFailed: boolean };

export type RealtimeStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type RealtimeBroadcastChannel = {
  onmessage: ((event: { data: unknown }) => void) | null;
  postMessage(message: unknown): void;
  close(): void;
};

export type RealtimeSocket = {
  readonly readyState: number;
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: { code?: number; reason?: string }) => void) | null;
  onerror: (() => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
};

export const WS_OPEN_STATE = 1;
export const HEARTBEAT_PING_MS = 25_000;
export const LEADER_LEASE_MS = 10_000;
export const LEADER_BEAT_MS = 3_000;
export const BASE_BACKOFF_MS = 1_000;
export const MAX_BACKOFF_MS = 30_000;
export const BACKOFF_JITTER_RATIO = 0.2;
export const WS_RECONCILE_POLL_MS = 5 * 60_000;

export function leaderStorageKey(scope: RealtimeScope): string {
  return `implesia.rt.leader.${scope}.v1`;
}

export function broadcastChannelName(scope: RealtimeScope): string {
  return `implesia-rt-${scope}-v1`;
}

export function ticketEndpointForScope(scope: RealtimeScope): string {
  return scope === "admin" ? "/api/auth/ws-ticket" : "/api/customer/ws-ticket";
}

/**
 * Exponential backoff with +/- 20% jitter, capped at 30 seconds.
 * attempt=0 -> ~1s, 1 -> ~2s, 2 -> ~4s, 3 -> ~8s, 4 -> ~16s, 5+ -> ~30s.
 */
export function computeBackoffMs(attempt: number, random: () => number = Math.random): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  const raw = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** safeAttempt);
  const spread = raw * BACKOFF_JITTER_RATIO;
  const offset = (random() * 2 - 1) * spread;
  return Math.max(250, Math.min(MAX_BACKOFF_MS, Math.round(raw + offset)));
}

type LeaderLease = {
  id: string;
  beat: number;
  hidden: boolean;
};

function readLease(storage: RealtimeStorage | null, key: string): LeaderLease | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const rec = parsed as Record<string, unknown>;
    if (typeof rec.id !== "string" || !rec.id) return null;
    if (typeof rec.beat !== "number" || !Number.isFinite(rec.beat)) return null;
    return { id: rec.id, beat: rec.beat, hidden: rec.hidden === true };
  } catch {
    return null;
  }
}

export function tryClaimLeaderLease(
  storage: RealtimeStorage | null,
  key: string,
  tabId: string,
  now: number,
  hidden: boolean,
): boolean {
  if (!storage) return true;
  const current = readLease(storage, key);
  const mine = current?.id === tabId;
  const stale = !current || now - current.beat > LEADER_LEASE_MS;
  const preemptHidden = Boolean(current && current.hidden && !hidden && !mine);
  if (!mine && !stale && !preemptHidden) {
    return false;
  }
  try {
    storage.setItem(key, JSON.stringify({ id: tabId, beat: now, hidden }));
    return readLease(storage, key)?.id === tabId;
  } catch {
    return true;
  }
}

export function releaseLeaderLease(
  storage: RealtimeStorage | null,
  key: string,
  tabId: string,
): void {
  if (!storage) return;
  const current = readLease(storage, key);
  if (current?.id === tabId) {
    try {
      storage.removeItem(key);
    } catch {
      /* ignore storage errors */
    }
  }
}

type ChannelPacket =
  | { kind: "event"; from: string; envelope: RealtimeEnvelope }
  | { kind: "state"; from: string; state: RealtimeConnectionState }
  | { kind: "cmd"; from: string; frame: Record<string, unknown> }
  | { kind: "resign"; from: string }
  | { kind: "hello"; from: string };

export type RealtimeClientDeps = {
  tabId?: string;
  storage?: RealtimeStorage | null;
  createChannel?: (name: string) => RealtimeBroadcastChannel | null;
  createWebSocket?: (url: string) => RealtimeSocket;
  fetchTicket?: (scope: RealtimeScope) => Promise<TicketFetchResult>;
  isDocumentHidden?: () => boolean;
  now?: () => number;
  random?: () => number;
  setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  clearTimer?: (id: ReturnType<typeof setTimeout>) => void;
  setPeriodic?: (fn: () => void, ms: number) => ReturnType<typeof setInterval>;
  clearPeriodic?: (id: ReturnType<typeof setInterval>) => void;
};

type EventListener = (envelope: RealtimeEnvelope) => void;
type StateListener = (state: RealtimeConnectionState) => void;

async function defaultFetchTicket(scope: RealtimeScope): Promise<TicketFetchResult> {
  try {
    const res = await fetch(ticketEndpointForScope(scope), {
      method: "POST",
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        authFailed: res.status === 401 || res.status === 403,
      };
    }
    const body = (await res.json()) as {
      ticket?: unknown;
      wsUrl?: unknown;
      channels?: unknown;
      expiresIn?: unknown;
    };
    if (typeof body.ticket !== "string" || !body.ticket || typeof body.wsUrl !== "string" || !body.wsUrl) {
      return { ok: false, status: 502, authFailed: false };
    }
    return {
      ok: true,
      data: {
        ticket: body.ticket,
        wsUrl: body.wsUrl,
        channels: Array.isArray(body.channels)
          ? body.channels.filter((c): c is string => typeof c === "string")
          : [],
        expiresIn: typeof body.expiresIn === "number" ? body.expiresIn : 30,
      },
    };
  } catch {
    return { ok: false, status: 0, authFailed: false };
  }
}

function defaultTabId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export class RealtimeWSClient {
  readonly scope: RealtimeScope;
  readonly tabId: string;

  private readonly leaseKey: string;
  private readonly channelName: string;
  private readonly storage: RealtimeStorage | null;
  private readonly createChannel: (name: string) => RealtimeBroadcastChannel | null;
  private readonly createWebSocket: (url: string) => RealtimeSocket;
  private readonly fetchTicket: (scope: RealtimeScope) => Promise<TicketFetchResult>;
  private readonly isDocumentHidden: () => boolean;
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly setTimer: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  private readonly clearTimer: (id: ReturnType<typeof setTimeout>) => void;
  private readonly setPeriodic: (fn: () => void, ms: number) => ReturnType<typeof setInterval>;
  private readonly clearPeriodic: (id: ReturnType<typeof setInterval>) => void;

  private refCount = 0;
  private running = false;
  private isLeader = false;
  private authBlocked = false;
  private connecting = false;
  private reconnectAttempt = 0;
  private state: RealtimeConnectionState = "fallback_polling";

  private socket: RealtimeSocket | null = null;
  private channel: RealtimeBroadcastChannel | null = null;
  private leaderInterval: ReturnType<typeof setInterval> | null = null;
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly eventListeners = new Map<string, Set<EventListener>>();
  private readonly stateListeners = new Set<StateListener>();
  private readonly subscribedConversations = new Set<string>();
  private unloadHandler: (() => void) | null = null;
  private visibilityHandler: (() => void) | null = null;

  constructor(scope: RealtimeScope, deps: RealtimeClientDeps = {}) {
    this.scope = scope;
    this.tabId = deps.tabId ?? defaultTabId();
    this.leaseKey = leaderStorageKey(scope);
    this.channelName = broadcastChannelName(scope);

    this.storage =
      deps.storage !== undefined
        ? deps.storage
        : typeof window !== "undefined"
          ? window.localStorage
          : null;
    this.createChannel =
      deps.createChannel ??
      ((name) =>
        typeof BroadcastChannel !== "undefined"
          ? (new BroadcastChannel(name) as unknown as RealtimeBroadcastChannel)
          : null);
    this.createWebSocket =
      deps.createWebSocket ??
      ((url) => new WebSocket(url) as unknown as RealtimeSocket);
    this.fetchTicket = deps.fetchTicket ?? defaultFetchTicket;
    this.isDocumentHidden =
      deps.isDocumentHidden ??
      (() => typeof document !== "undefined" && document.visibilityState === "hidden");
    this.now = deps.now ?? (() => Date.now());
    this.random = deps.random ?? Math.random;
    this.setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = deps.clearTimer ?? ((id) => clearTimeout(id));
    this.setPeriodic = deps.setPeriodic ?? ((fn, ms) => setInterval(fn, ms));
    this.clearPeriodic = deps.clearPeriodic ?? ((id) => clearInterval(id));
  }

  get connectionState(): RealtimeConnectionState {
    return this.state;
  }

  get leader(): boolean {
    return this.isLeader;
  }

  /** Increment active consumer count and ensure client is running. */
  acquire(): () => void {
    this.refCount += 1;
    if (!this.running) {
      this.start();
    }
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.refCount = Math.max(0, this.refCount - 1);
      if (this.refCount === 0) {
        this.stop();
      }
    };
  }

  on(eventType: string, listener: EventListener): () => void {
    const key = eventType.trim();
    let bucket = this.eventListeners.get(key);
    if (!bucket) {
      bucket = new Set();
      this.eventListeners.set(key, bucket);
    }
    bucket.add(listener);
    return () => {
      bucket?.delete(listener);
      if (bucket && bucket.size === 0) {
        this.eventListeners.delete(key);
      }
    };
  }

  onStateChange(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  send(frame: Record<string, unknown>): void {
    if (this.isLeader && this.socket && this.socket.readyState === WS_OPEN_STATE) {
      try {
        this.socket.send(JSON.stringify(frame));
      } catch {
        /* ignore write failure on closing socket */
      }
      return;
    }
    if (!this.isLeader && this.channel) {
      this.postChannel({ kind: "cmd", from: this.tabId, frame });
    }
  }

  subscribeConversation(conversationId: string): void {
    const id = conversationId.trim();
    if (!id) return;
    this.subscribedConversations.add(id);
    this.send({ type: "subscribe_conversation", conversation_id: id });
  }

  unsubscribeConversation(conversationId: string): void {
    const id = conversationId.trim();
    if (!id) return;
    this.subscribedConversations.delete(id);
    this.send({ type: "unsubscribe_conversation", conversation_id: id });
  }

  reconnect(): void {
    this.authBlocked = false;
    this.reconnectAttempt = 0;
    this.clearReconnectTimer();
    if (!this.running) return;
    this.electAndSync(true);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.authBlocked = false;

    this.channel = this.createChannel(this.channelName);
    if (this.channel) {
      this.channel.onmessage = (event) => this.handleChannelMessage(event.data);
      this.postChannel({ kind: "hello", from: this.tabId });
    }

    if (typeof window !== "undefined") {
      this.unloadHandler = () => {
        if (this.isLeader) {
          releaseLeaderLease(this.storage, this.leaseKey, this.tabId);
          this.postChannel({ kind: "resign", from: this.tabId });
        }
      };
      window.addEventListener("beforeunload", this.unloadHandler);
    }

    if (typeof document !== "undefined") {
      this.visibilityHandler = () => {
        if (document.visibilityState === "visible") {
          this.electAndSync(false);
        }
      };
      document.addEventListener("visibilitychange", this.visibilityHandler);
    }

    this.electAndSync(true);
    this.leaderInterval = this.setPeriodic(() => {
      this.electAndSync(false);
    }, LEADER_BEAT_MS);
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    this.clearReconnectTimer();
    this.stopPing();

    if (this.leaderInterval !== null) {
      this.clearPeriodic(this.leaderInterval);
      this.leaderInterval = null;
    }

    if (typeof window !== "undefined" && this.unloadHandler) {
      window.removeEventListener("beforeunload", this.unloadHandler);
      this.unloadHandler = null;
    }
    if (typeof document !== "undefined" && this.visibilityHandler) {
      document.removeEventListener("visibilitychange", this.visibilityHandler);
      this.visibilityHandler = null;
    }

    this.closeSocket();

    if (this.isLeader) {
      this.isLeader = false;
      releaseLeaderLease(this.storage, this.leaseKey, this.tabId);
      this.postChannel({ kind: "resign", from: this.tabId });
    }

    if (this.channel) {
      this.channel.onmessage = null;
      this.channel.close();
      this.channel = null;
    }

    this.setState("fallback_polling", false);
  }

  private postChannel(packet: ChannelPacket): void {
    try {
      this.channel?.postMessage(packet);
    } catch {
      /* channel already closed */
    }
  }

  private setState(next: RealtimeConnectionState, broadcast: boolean): void {
    if (this.state !== next) {
      this.state = next;
      for (const listener of this.stateListeners) {
        listener(next);
      }
    }
    if (broadcast && this.isLeader) {
      this.postChannel({ kind: "state", from: this.tabId, state: next });
    }
  }

  private emitEvent(envelope: RealtimeEnvelope): void {
    const exact = this.eventListeners.get(envelope.type);
    if (exact) {
      for (const fn of exact) fn(envelope);
    }
    const wildcard = this.eventListeners.get("*");
    if (wildcard) {
      for (const fn of wildcard) fn(envelope);
    }
  }

  private handleChannelMessage(raw: unknown): void {
    if (!raw || typeof raw !== "object") return;
    const packet = raw as Partial<ChannelPacket>;
    if (packet.from === this.tabId) return;

    if (packet.kind === "event" && packet.envelope && typeof packet.envelope.type === "string") {
      this.emitEvent(packet.envelope);
      return;
    }
    if (packet.kind === "state" && packet.state && !this.isLeader) {
      this.setState(packet.state, false);
      return;
    }
    if (packet.kind === "cmd" && packet.frame && this.isLeader) {
      if (
        packet.frame.type === "subscribe_conversation" &&
        typeof packet.frame.conversation_id === "string"
      ) {
        this.subscribedConversations.add(packet.frame.conversation_id);
      }
      if (
        packet.frame.type === "unsubscribe_conversation" &&
        typeof packet.frame.conversation_id === "string"
      ) {
        this.subscribedConversations.delete(packet.frame.conversation_id);
      }
      this.send(packet.frame);
      return;
    }
    if (packet.kind === "hello" && this.isLeader) {
      this.postChannel({ kind: "state", from: this.tabId, state: this.state });
      return;
    }
    if (packet.kind === "resign" && !this.isLeader && this.running) {
      this.electAndSync(true);
    }
  }

  private electAndSync(immediate: boolean): void {
    if (!this.running) return;
    const hidden = this.isDocumentHidden();
    const won = tryClaimLeaderLease(
      this.storage,
      this.leaseKey,
      this.tabId,
      this.now(),
      hidden,
    );

    if (won && !this.isLeader) {
      this.isLeader = true;
      this.reconnectAttempt = 0;
      if (!this.authBlocked) {
        void this.connectAsLeader();
      }
      return;
    }

    if (!won && this.isLeader) {
      // Lost leadership (e.g., another visible tab preempted a hidden leader)
      this.isLeader = false;
      this.clearReconnectTimer();
      this.stopPing();
      this.closeSocket();
      return;
    }

    if (
      won &&
      this.isLeader &&
      immediate &&
      !this.socket &&
      !this.connecting &&
      !this.authBlocked &&
      this.reconnectTimer === null
    ) {
      void this.connectAsLeader();
    }
  }

  private async connectAsLeader(): Promise<void> {
    if (!this.running || !this.isLeader || this.connecting || this.authBlocked) return;
    this.connecting = true;
    this.clearReconnectTimer();
    this.setState(
      this.reconnectAttempt >= 2 ? "fallback_polling" : "reconnecting",
      true,
    );

    const ticketRes = await this.fetchTicket(this.scope);
    if (!this.running || !this.isLeader) {
      this.connecting = false;
      return;
    }

    if (!ticketRes.ok) {
      this.connecting = false;
      if (ticketRes.authFailed) {
        this.authBlocked = true;
        this.setState("fallback_polling", true);
        return;
      }
      this.scheduleReconnect();
      return;
    }

    const { ticket, wsUrl } = ticketRes.data;
    const sep = wsUrl.includes("?") ? "&" : "?";
    const fullUrl = `${wsUrl}${sep}ticket=${encodeURIComponent(ticket)}`;

    let ws: RealtimeSocket;
    try {
      ws = this.createWebSocket(fullUrl);
    } catch {
      this.connecting = false;
      this.scheduleReconnect();
      return;
    }

    this.socket = ws;

    ws.onopen = () => {
      if (this.socket !== ws || !this.running || !this.isLeader) {
        ws.close();
        return;
      }
      this.connecting = false;
      this.reconnectAttempt = 0;
      this.setState("connected", true);
      this.startPing();
      // Re-subscribe any active conversation rooms after reconnect or failover.
      for (const convId of this.subscribedConversations) {
        this.send({ type: "subscribe_conversation", conversation_id: convId });
      }
    };

    ws.onmessage = (event) => {
      if (this.socket !== ws || typeof event.data !== "string") return;
      try {
        const parsed = JSON.parse(event.data) as unknown;
        if (!parsed || typeof parsed !== "object") return;
        const envelope = parsed as RealtimeEnvelope;
        if (typeof envelope.type !== "string") return;
        this.emitEvent(envelope);
        this.postChannel({ kind: "event", from: this.tabId, envelope });
      } catch {
        /* ignore malformed server frames */
      }
    };

    ws.onerror = () => {
      /* onclose follows immediately and schedules backoff */
    };

    ws.onclose = (event) => {
      if (this.socket !== ws) return;
      this.socket = null;
      this.connecting = false;
      this.stopPing();
      if (!this.running || !this.isLeader) return;
      // 4001 = auth/ticket rejected, 4008 = connection cap
      if (event?.code === 4008) {
        this.setState("fallback_polling", true);
        this.scheduleReconnect();
        return;
      }
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    if (!this.running || !this.isLeader || this.authBlocked) return;
    this.clearReconnectTimer();
    const delay = computeBackoffMs(this.reconnectAttempt, this.random);
    this.reconnectAttempt += 1;
    this.setState(
      this.reconnectAttempt >= 2 ? "fallback_polling" : "reconnecting",
      true,
    );
    this.reconnectTimer = this.setTimer(() => {
      this.reconnectTimer = null;
      void this.connectAsLeader();
    }, delay);
  }

  private startPing(): void {
    this.stopPing();
    this.pingInterval = this.setPeriodic(() => {
      if (this.socket && this.socket.readyState === WS_OPEN_STATE) {
        try {
          this.socket.send(JSON.stringify({ type: "ping" }));
        } catch {
          /* ignore */
        }
      }
    }, HEARTBEAT_PING_MS);
  }

  private stopPing(): void {
    if (this.pingInterval !== null) {
      this.clearPeriodic(this.pingInterval);
      this.pingInterval = null;
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      this.clearTimer(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private closeSocket(): void {
    if (this.socket) {
      const s = this.socket;
      this.socket = null;
      s.onopen = null;
      s.onmessage = null;
      s.onerror = null;
      s.onclose = null;
      try {
        s.close(1000, "client_shutdown");
      } catch {
        /* ignore */
      }
    }
    this.connecting = false;
  }
}

const sharedClients = new Map<RealtimeScope, RealtimeWSClient>();

/** Return the isolated singleton RealtimeWSClient for the requested scope ("admin" or "customer"). */
export function getRealtimeClient(scope: RealtimeScope): RealtimeWSClient {
  let existing = sharedClients.get(scope);
  if (!existing) {
    existing = new RealtimeWSClient(scope);
    sharedClients.set(scope, existing);
  }
  return existing;
}

export function resetSharedRealtimeClients(): void {
  for (const client of sharedClients.values()) {
    client.stop();
  }
  sharedClients.clear();
}
