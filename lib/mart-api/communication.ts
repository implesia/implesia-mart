import { mediaUrl } from "@/lib/mart-api/media-url";

export type ConversationType =
  | "customer_support"
  | "seller_support"
  | "customer_seller";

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
  orderId: string | null;
  productId: string | null;
  assignedStaffId: string | null;
  customer: ParticipantBrief | null;
  seller: ParticipantBrief | null;
  assignedStaff: ParticipantBrief | null;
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

export type AdminCommunicationSummary = {
  openCount: number;
  pendingCount: number;
  resolvedCount: number;
  closedCount: number;
  unassignedCount: number;
  unreadConversationsCount: number;
  totalUnreadMessages: number;
  byType: ChannelSummaryCount[];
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
  return {
    id: r.id,
    conversationId: r.conversation_id,
    senderId: typeof r.sender_id === "string" ? r.sender_id : null,
    senderRole: typeof r.sender_role === "string" ? r.sender_role : "customer",
    senderName: typeof r.sender_name === "string" ? r.sender_name : null,
    body: typeof r.body === "string" ? r.body : "",
    attachmentUrl: attachmentRaw ? mediaUrl(attachmentRaw) : null,
    isInternalNote: r.is_internal_note === true,
    createdAt:
      typeof r.created_at === "string" ? r.created_at : new Date().toISOString(),
  };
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
    case "customer_seller":
      return "Customer ↔ Seller";
  }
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
  order_id: string | null;
  product_id: string | null;
  assigned_staff_id: string | null;
  customer: RawParticipant | null;
  seller: RawParticipant | null;
  assigned_staff: RawParticipant | null;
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
    orderId: raw.order_id,
    productId: raw.product_id,
    assignedStaffId: raw.assigned_staff_id,
    customer: decodeParticipant(raw.customer),
    seller: decodeParticipant(raw.seller),
    assignedStaff: decodeParticipant(raw.assigned_staff),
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

// ---------------------------------------------------------------------------
// Customer API client (via /api/customer/conversations BFF)
// ---------------------------------------------------------------------------

export async function listCustomerConversations(
  page = 1,
  pageSize = 20,
): Promise<CustomerConversationList> {
  const res = await fetch(
    `/api/customer/conversations?page=${page}&page_size=${pageSize}`,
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
