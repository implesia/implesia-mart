import { mediaUrl } from "@/lib/mart-api/media-url";

export type ConversationType =
  | "customer_support"
  | "seller_support"
  | "dropshipper_support"
  | "customer_seller"
  | "customer_dropshipper";

export type ChannelGroup = "all" | "customer" | "seller" | "dropshipper";

export type ConversationStatus = "open" | "pending" | "resolved" | "closed";

export type ParticipantBrief = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: string;
  avatarUrl: string | null;
};

export type OrderContextBrief = {
  id: string;
  number: string;
  status: string;
  total: number;
  paymentMethod: string;
  createdAt: string;
};

export type ProductContextBrief = {
  id: string;
  title: string;
  slug: string;
  price: number;
  imageSrc: string;
};

export type ConversationItem = {
  id: string;
  type: ConversationType;
  status: ConversationStatus;
  subject: string;
  customerId: string | null;
  sellerId: string | null;
  dropshipperId: string | null;
  orderId: string | null;
  productId: string | null;
  assignedStaffId: string | null;
  customer: ParticipantBrief | null;
  seller: ParticipantBrief | null;
  dropshipper: ParticipantBrief | null;
  assignedStaff: ParticipantBrief | null;
  isOnline: boolean;
  lastSeenAt: string | null;
  lastMessageAt: string | null;
  lastMessagePreview: string;
  unreadCount: number;
  createdAt: string;
  updatedAt: string;
};

export type AdminConversationDetail = ConversationItem & {
  order: OrderContextBrief | null;
  product: ProductContextBrief | null;
  recentOrders: OrderContextBrief[];
  customerIsOnline: boolean;
};

export type CustomerConversationList = {
  items: ConversationItem[];
  total: number;
  totalUnread: number;
  page: number;
  pageSize: number;
  pages: number;
};

export type MessageItem = {
  id: string;
  conversationId: string;
  senderId: string | null;
  senderRole: string;
  senderName: string | null;
  senderAvatarUrl: string | null;
  body: string;
  attachmentUrl: string | null;
  isInternalNote: boolean;
  createdAt: string;
};

export type MessageCursorPage = {
  items: MessageItem[];
  hasMore: boolean;
  nextBeforeCreatedAt: string | null;
  nextBeforeId: string | null;
};

export type ChannelSummaryCount = {
  type: ConversationType;
  open: number;
  pending: number;
  resolved: number;
  closed: number;
  unassigned: number;
  unreadConversations: number;
  total: number;
};

export type ChannelGroupSummary = {
  openCount: number;
  unreadConversations: number;
  totalUnreadMessages: number;
};

export type ByChannelSummary = {
  customer: ChannelGroupSummary;
  seller: ChannelGroupSummary;
  dropshipper: ChannelGroupSummary;
};

export type AdminCommunicationSummary = {
  openCount: number;
  pendingCount: number;
  resolvedCount: number;
  closedCount: number;
  unassignedCount: number;
  unreadConversationsCount: number;
  totalUnreadMessages: number;
  byType: ChannelSummaryCount[];
  byChannel: ByChannelSummary;
};

export const CUSTOMER_MESSAGES_CHANGED = "implesia:customer-messages-changed";
export const ADMIN_COMMUNICATION_CHANGED = "implesia:admin-communication-changed";

export function notifyCustomerMessagesChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CUSTOMER_MESSAGES_CHANGED));
  }
}

export function notifyAdminCommunicationChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(ADMIN_COMMUNICATION_CHANGED));
  }
}

/**
 * Pure route guard for the floating storefront support chat widget.
 * Hidden on /admin, /checkout, and /dashboard/messages (full chat page).
 */
export function shouldShowSupportWidget(pathname: string): boolean {
  const path = pathname.trim() || "/";
  if (path.startsWith("/admin")) return false;
  if (path === "/checkout" || path.startsWith("/checkout/")) return false;
  if (path === "/dashboard/messages" || path.startsWith("/dashboard/messages/")) {
    return false;
  }
  return true;
}

/**
 * Append/update one incoming message into a chronologically sorted (oldest -> newest) thread.
 */
export function mergeIncomingMessage(
  existing: MessageItem[],
  incoming: MessageItem,
): MessageItem[] {
  const map = new Map<string, MessageItem>();
  for (const item of existing) {
    map.set(item.id, item);
  }
  map.set(incoming.id, incoming);
  return [...map.values()].sort((a, b) => {
    const diff = Date.parse(a.createdAt) - Date.parse(b.createdAt);
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Prepend an older cursor page (backend returns newest -> oldest) onto the displayed thread.
 */
export function prependOlderMessages(
  existing: MessageItem[],
  olderNewestFirst: MessageItem[],
): MessageItem[] {
  const map = new Map<string, MessageItem>();
  for (const item of olderNewestFirst) {
    map.set(item.id, item);
  }
  for (const item of existing) {
    map.set(item.id, item);
  }
  return [...map.values()].sort((a, b) => {
    const diff = Date.parse(a.createdAt) - Date.parse(b.createdAt);
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}

export function parseRealtimeMessagePayload(raw: unknown): MessageItem | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || typeof r.conversation_id !== "string") return null;
  const attachmentRaw = typeof r.attachment_url === "string" ? r.attachment_url : null;
  const avatarRaw = typeof r.sender_avatar_url === "string" ? r.sender_avatar_url : null;
  return {
    id: r.id,
    conversationId: r.conversation_id,
    senderId: typeof r.sender_id === "string" ? r.sender_id : null,
    senderRole: typeof r.sender_role === "string" ? r.sender_role : "customer",
    senderName: typeof r.sender_name === "string" ? r.sender_name : null,
    senderAvatarUrl: avatarRaw ? mediaUrl(avatarRaw) : null,
    body: typeof r.body === "string" ? r.body : "",
    attachmentUrl: attachmentRaw ? mediaUrl(attachmentRaw) : null,
    isInternalNote: r.is_internal_note === true,
    createdAt:
      typeof r.created_at === "string" ? r.created_at : new Date().toISOString(),
  };
}

export function parseRealtimePresencePayload(
  raw: unknown,
): { userId: string; isOnline: boolean; lastSeenAt: string | null } | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.user_id !== "string" || !r.user_id.trim()) return null;
  return {
    userId: r.user_id,
    isOnline: r.is_online === true,
    lastSeenAt: typeof r.last_seen_at === "string" ? r.last_seen_at : null,
  };
}

export function formatPresenceStatus(
  isOnline: boolean,
  lastSeenAt: string | null | undefined,
  now: Date = new Date(),
): string {
  if (isOnline) return "Active now";
  if (!lastSeenAt) return "Offline";
  const seen = new Date(lastSeenAt);
  if (Number.isNaN(seen.getTime())) return "Offline";

  const diffSec = Math.max(0, Math.floor((now.getTime() - seen.getTime()) / 1000));
  if (diffSec < 60) return "Active just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Active ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Active ${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return "Active yesterday";
  if (diffDays < 7) return `Active ${diffDays}d ago`;
  return `Last seen ${seen.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  })}`;
}

export function statusBadgeMeta(status: ConversationStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case "open":
      return {
        label: "Open",
        className:
          "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
      };
    case "pending":
      return {
        label: "Pending",
        className:
          "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20",
      };
    case "resolved":
      return {
        label: "Resolved",
        className:
          "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20",
      };
    case "closed":
      return {
        label: "Closed",
        className:
          "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-300/70",
      };
  }
}

export function channelTypeLabel(type: ConversationType): string {
  switch (type) {
    case "customer_support":
      return "Customer Support";
    case "seller_support":
      return "Seller Support";
    case "dropshipper_support":
      return "Dropshipper Support";
    case "customer_seller":
      return "Customer ↔ Seller";
    case "customer_dropshipper":
      return "Customer ↔ Dropshipper";
  }
}

export function channelGroupForType(
  type: ConversationType,
): Exclude<ChannelGroup, "all"> {
  if (type === "seller_support" || type === "customer_seller") return "seller";
  if (type === "dropshipper_support" || type === "customer_dropshipper") {
    return "dropshipper";
  }
  return "customer";
}

export type ChatRoleLabel = "Customer" | "Seller" | "Dropshipper" | "Staff";

export function primaryParticipant(conv: ConversationItem): {
  participant: ParticipantBrief | null;
  roleLabel: ChatRoleLabel;
} {
  if (
    conv.type === "dropshipper_support" ||
    conv.dropshipper !== null ||
    (conv.type === "customer_support" &&
      conv.customer?.role?.trim().toLowerCase() === "dropshipper")
  ) {
    return {
      participant: conv.dropshipper ?? conv.customer,
      roleLabel: "Dropshipper",
    };
  }
  if (conv.type === "seller_support") {
    return {
      participant: conv.seller ?? conv.customer,
      roleLabel: "Seller",
    };
  }
  if (conv.type === "customer_dropshipper") {
    return {
      participant: conv.customer ?? conv.dropshipper,
      roleLabel: conv.customer ? "Customer" : "Dropshipper",
    };
  }
  if (conv.type === "customer_seller") {
    return {
      participant: conv.customer ?? conv.seller,
      roleLabel: conv.customer ? "Customer" : "Seller",
    };
  }
  return {
    participant: conv.customer ?? conv.seller ?? conv.dropshipper,
    roleLabel: "Customer",
  };
}

const AVATAR_GRADIENTS = [
  "from-indigo-500 to-violet-600",
  "from-emerald-500 to-teal-600",
  "from-sky-500 to-blue-600",
  "from-amber-500 to-orange-600",
  "from-rose-500 to-pink-600",
  "from-cyan-500 to-teal-600",
] as const;

export function avatarInitials(name: string | null | undefined): string {
  const cleaned = (name ?? "").trim();
  if (!cleaned) return "?";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function avatarGradientClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
}

function calendarDayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function formatDateDivider(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const todayKey = calendarDayKey(now);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const msgKey = calendarDayKey(date);
  if (msgKey === todayKey) return "Today";
  if (msgKey === calendarDayKey(yesterday)) return "Yesterday";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export type GroupedThreadItem =
  | { kind: "date"; key: string; label: string }
  | {
      kind: "message";
      message: MessageItem;
      isFirstInGroup: boolean;
      isLastInGroup: boolean;
      showAvatar: boolean;
    };

export function groupThreadMessages(
  messages: MessageItem[],
  opts: { gapMs?: number; now?: Date } = {},
): GroupedThreadItem[] {
  const gapMs = opts.gapMs ?? 120_000;
  const now = opts.now ?? new Date();
  const out: GroupedThreadItem[] = [];
  let prevDayKey = "";

  for (let i = 0; i < messages.length; i += 1) {
    const msg = messages[i];
    const msgDate = new Date(msg.createdAt);
    const dayKey = Number.isNaN(msgDate.getTime()) ? "unknown" : calendarDayKey(msgDate);

    if (dayKey !== prevDayKey) {
      out.push({
        kind: "date",
        key: `date-${dayKey}-${i}`,
        label: formatDateDivider(msg.createdAt, now),
      });
      prevDayKey = dayKey;
    }

    const prev = i > 0 ? messages[i - 1] : null;
    const next = i < messages.length - 1 ? messages[i + 1] : null;

    const sameSenderAsPrev =
      prev !== null &&
      calendarDayKey(new Date(prev.createdAt)) === dayKey &&
      prev.senderId === msg.senderId &&
      prev.senderRole === msg.senderRole &&
      prev.isInternalNote === msg.isInternalNote &&
      Math.abs(Date.parse(msg.createdAt) - Date.parse(prev.createdAt)) <= gapMs;

    const sameSenderAsNext =
      next !== null &&
      calendarDayKey(new Date(next.createdAt)) === dayKey &&
      next.senderId === msg.senderId &&
      next.senderRole === msg.senderRole &&
      next.isInternalNote === msg.isInternalNote &&
      Math.abs(Date.parse(next.createdAt) - Date.parse(msg.createdAt)) <= gapMs;

    const isFirstInGroup = !sameSenderAsPrev;
    const isLastInGroup = !sameSenderAsNext;

    out.push({
      kind: "message",
      message: msg,
      isFirstInGroup,
      isLastInGroup,
      showAvatar: isLastInGroup,
    });
  }
  return out;
}

export function formatChatTime(iso: string | null): string {
  if (!iso) return "";
  try {
    const date = new Date(iso);
    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60_000);
    if (diffMin < 1) return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) {
      return date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      });
    }
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

// ---------------------------------------------------------------------------
// Raw API decoders shared by Customer & Admin clients
// ---------------------------------------------------------------------------

export type RawParticipant = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  role: string;
  avatar_url: string | null;
};

export type RawOrderContext = {
  id: string;
  number: string;
  status: string;
  total: number;
  payment_method: string;
  created_at: string;
};

export type RawProductContext = {
  id: string;
  title: string;
  slug: string;
  price: number;
  image_src: string;
};

export type RawConversation = {
  id: string;
  type: ConversationType;
  status: ConversationStatus;
  subject: string;
  customer_id: string | null;
  seller_id: string | null;
  dropshipper_id?: string | null;
  order_id: string | null;
  product_id: string | null;
  assigned_staff_id: string | null;
  customer: RawParticipant | null;
  seller: RawParticipant | null;
  dropshipper?: RawParticipant | null;
  assigned_staff: RawParticipant | null;
  is_online?: boolean;
  last_seen_at?: string | null;
  last_message_at: string | null;
  last_message_preview: string;
  unread_count: number;
  created_at: string;
  updated_at: string;
};

export type RawMessage = {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  sender_role: string;
  sender_name: string | null;
  sender_avatar_url?: string | null;
  body: string;
  attachment_url: string | null;
  is_internal_note: boolean;
  created_at: string;
};

export type RawMessageCursorPage = {
  items: RawMessage[];
  has_more: boolean;
  next_before_created_at: string | null;
  next_before_id: string | null;
};

export function decodeParticipant(raw: RawParticipant | null): ParticipantBrief | null {
  if (!raw) return null;
  return {
    id: raw.id,
    fullName: raw.full_name,
    email: raw.email,
    phone: raw.phone,
    role: raw.role,
    avatarUrl: raw.avatar_url ? mediaUrl(raw.avatar_url) : null,
  };
}

export function decodeOrderContext(raw: RawOrderContext | null): OrderContextBrief | null {
  if (!raw) return null;
  return {
    id: raw.id,
    number: raw.number,
    status: raw.status,
    total: raw.total,
    paymentMethod: raw.payment_method,
    createdAt: raw.created_at,
  };
}

export function decodeProductContext(raw: RawProductContext | null): ProductContextBrief | null {
  if (!raw) return null;
  return {
    id: raw.id,
    title: raw.title,
    slug: raw.slug,
    price: raw.price,
    imageSrc: raw.image_src ? mediaUrl(raw.image_src) : "",
  };
}

export function decodeConversation(raw: RawConversation): ConversationItem {
  return {
    id: raw.id,
    type: raw.type,
    status: raw.status,
    subject: raw.subject,
    customerId: raw.customer_id,
    sellerId: raw.seller_id,
    dropshipperId: raw.dropshipper_id ?? null,
    orderId: raw.order_id,
    productId: raw.product_id,
    assignedStaffId: raw.assigned_staff_id,
    customer: decodeParticipant(raw.customer),
    seller: decodeParticipant(raw.seller),
    dropshipper: decodeParticipant(raw.dropshipper ?? null),
    assignedStaff: decodeParticipant(raw.assigned_staff),
    isOnline: Boolean(raw.is_online),
    lastSeenAt: raw.last_seen_at ?? null,
    lastMessageAt: raw.last_message_at,
    lastMessagePreview: raw.last_message_preview,
    unreadCount: raw.unread_count,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}

export function decodeMessage(raw: RawMessage): MessageItem {
  return {
    id: raw.id,
    conversationId: raw.conversation_id,
    senderId: raw.sender_id,
    senderRole: raw.sender_role,
    senderName: raw.sender_name,
    senderAvatarUrl: raw.sender_avatar_url ? mediaUrl(raw.sender_avatar_url) : null,
    body: raw.body,
    attachmentUrl: raw.attachment_url ? mediaUrl(raw.attachment_url) : null,
    isInternalNote: raw.is_internal_note,
    createdAt: raw.created_at,
  };
}

export function decodeMessageCursorPage(raw: RawMessageCursorPage): MessageCursorPage {
  return {
    items: raw.items.map(decodeMessage),
    hasMore: raw.has_more,
    nextBeforeCreatedAt: raw.next_before_created_at,
    nextBeforeId: raw.next_before_id,
  };
}

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    if (body.error?.message) return body.error.message;
  } catch {
    /* ignore */
  }
  return fallback;
}

const NON_STAFF_ASSIGNMENT_ROLES = new Set(["customer", "dropshipper"]);

/** Keep only active internal admin/staff accounts eligible for support chat assignment. */
export function filterAssignableStaffUsers<
  T extends { isActive: boolean; role: string },
>(users: readonly T[]): T[] {
  return users.filter(
    (u) => u.isActive && !NON_STAFF_ASSIGNMENT_ROLES.has(u.role.trim().toLowerCase()),
  );
}

/** True when a thread subject carries the legacy/partner suffix (e.g. "<Shop> — Partner Support"). */
export function isPartnerSupportSubject(subject: string | null | undefined): boolean {
  if (!subject) return false;
  return subject.trim().toLowerCase().endsWith("partner support");
}

/**
 * Resolve a thread's display title scoped strictly to its conversation channel.
 * Prevents customer_support threads from ever showing a stale "<Shop> — Partner Support" label.
 */
export function resolveConversationSubject(
  conv: Pick<ConversationItem, "type" | "subject">,
): string {
  const cleaned = (conv.subject ?? "").trim();
  if (conv.type === "customer_support") {
    if (!cleaned || isPartnerSupportSubject(cleaned)) {
      return "Support Conversation";
    }
    return cleaned;
  }
  return cleaned || channelTypeLabel(conv.type);
}

// ---------------------------------------------------------------------------
// Customer API client (via /api/customer/conversations BFF)
// ---------------------------------------------------------------------------

export async function listCustomerConversations(
  page = 1,
  pageSize = 20,
  type?: ConversationType,
): Promise<CustomerConversationList> {
  const qs = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  if (type) qs.set("type", type);
  const res = await fetch(
    `/api/customer/conversations?${qs.toString()}`,
    { credentials: "same-origin", cache: "no-store" },
  );
  if (!res.ok) {
    throw new Error(await parseError(res, "Could not load support conversations."));
  }
  const raw = (await res.json()) as {
    items: RawConversation[];
    total: number;
    total_unread: number;
    page: number;
    page_size: number;
    pages: number;
  };
  return {
    items: raw.items.map(decodeConversation),
    total: raw.total,
    totalUnread: raw.total_unread,
    page: raw.page,
    pageSize: raw.page_size,
    pages: raw.pages,
  };
}

export async function createOrReuseCustomerConversation(payload: {
  type?: ConversationType;
  orderId?: string | null;
  productId?: string | null;
  subject?: string;
  initialMessage?: string;
}): Promise<ConversationItem> {
  const res = await fetch("/api/customer/conversations", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...(payload.type ? { type: payload.type } : {}),
      order_id: payload.orderId || null,
      product_id: payload.productId || null,
      subject: payload.subject?.trim() ?? "",
      initial_message: payload.initialMessage?.trim() || null,
    }),
  });
  if (!res.ok) {
    throw new Error(await parseError(res, "Could not start support conversation."));
  }
  return decodeConversation((await res.json()) as RawConversation);
}

export async function listCustomerMessages(
  conversationId: string,
  params: {
    beforeCreatedAt?: string | null;
    beforeId?: string | null;
    limit?: number;
  } = {},
): Promise<MessageCursorPage> {
  const qs = new URLSearchParams();
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.beforeCreatedAt) qs.set("before_created_at", params.beforeCreatedAt);
  if (params.beforeId) qs.set("before_id", params.beforeId);
  const query = qs.toString();
  const res = await fetch(
    `/api/customer/conversations/${encodeURIComponent(conversationId)}/messages${query ? `?${query}` : ""}`,
    { credentials: "same-origin", cache: "no-store" },
  );
  if (!res.ok) {
    throw new Error(await parseError(res, "Could not load messages."));
  }
  return decodeMessageCursorPage((await res.json()) as RawMessageCursorPage);
}

export async function sendCustomerMessage(
  conversationId: string,
  payload: { body: string; attachmentUrl?: string | null },
): Promise<MessageItem> {
  const res = await fetch(
    `/api/customer/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        body: payload.body,
        attachment_url: payload.attachmentUrl ?? null,
      }),
    },
  );
  if (!res.ok) {
    throw new Error(await parseError(res, "Could not send message."));
  }
  return decodeMessage((await res.json()) as RawMessage);
}

export async function uploadCustomerChatAttachment(
  conversationId: string,
  file: File,
): Promise<{ url: string; previewUrl: string }> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(
    `/api/customer/conversations/${encodeURIComponent(conversationId)}/attachment`,
    {
      method: "POST",
      credentials: "same-origin",
      body: form,
    },
  );
  if (!res.ok) {
    throw new Error(await parseError(res, "Could not upload image."));
  }
  const data = (await res.json()) as { url: string };
  return { url: data.url, previewUrl: mediaUrl(data.url) };
}

export async function markCustomerConversationRead(conversationId: string): Promise<void> {
  const res = await fetch(
    `/api/customer/conversations/${encodeURIComponent(conversationId)}/read`,
    {
      method: "POST",
      credentials: "same-origin",
    },
  );
  if (res.ok) {
    notifyCustomerMessagesChanged();
  }
}
