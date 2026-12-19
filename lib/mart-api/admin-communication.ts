import {
  decodeConversation,
  decodeMessage,
  decodeMessageCursorPage,
  decodeOrderContext,
  decodeProductContext,
  notifyAdminCommunicationChanged,
  type AdminCommunicationSummary,
  type AdminConversationDetail,
  type ChannelGroup,
  type ChannelGroupSummary,
  type ConversationItem,
  type ConversationStatus,
  type ConversationType,
  type MessageCursorPage,
  type MessageItem,
  type RawConversation,
  type RawMessage,
  type RawMessageCursorPage,
  type RawOrderContext,
  type RawProductContext,
} from "@/lib/mart-api/communication";
import { mediaUrl } from "@/lib/mart-api/media-url";
import { MartApiError, authorizedFetch } from "@/lib/mart-api/products";

export type AdminConversationListPage = {
  items: ConversationItem[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const parsed = (await response.json()) as { error?: { message?: string } };
    if (parsed.error?.message) return parsed.error.message;
  } catch {
    /* ignore */
  }
  if (response.status === 401) return "Sign in again to open the communication center.";
  if (response.status === 403) return "Your role does not have permission for this action.";
  return fallback;
}

export async function getAdminCommunicationSummary(): Promise<AdminCommunicationSummary> {
  const response = await authorizedFetch("/api/v1/admin/communication/summary");
  if (!response.ok) {
    throw new MartApiError(await readError(response, "Could not load communication summary."), {
      code: response.status === 401 ? "unauthorized" : response.status === 403 ? "forbidden" : null,
    });
  }
  const raw = (await response.json()) as {
    open_count: number;
    pending_count: number;
    resolved_count: number;
    closed_count: number;
    unassigned_count: number;
    unread_conversations_count: number;
    total_unread_messages: number;
    by_type: Array<{
      type: ConversationType;
      open: number;
      pending: number;
      resolved: number;
      closed: number;
      unassigned: number;
      unread_conversations: number;
      total: number;
    }>;
    by_channel?: {
      customer?: { open_count: number; unread_conversations: number; total_unread_messages: number };
      seller?: { open_count: number; unread_conversations: number; total_unread_messages: number };
      dropshipper?: {
        open_count: number;
        unread_conversations: number;
        total_unread_messages: number;
      };
    };
  };
  const decodeChannel = (
    c?: { open_count: number; unread_conversations: number; total_unread_messages: number },
  ): ChannelGroupSummary => ({
    openCount: c?.open_count ?? 0,
    unreadConversations: c?.unread_conversations ?? 0,
    totalUnreadMessages: c?.total_unread_messages ?? 0,
  });
  return {
    openCount: raw.open_count,
    pendingCount: raw.pending_count,
    resolvedCount: raw.resolved_count,
    closedCount: raw.closed_count,
    unassignedCount: raw.unassigned_count,
    unreadConversationsCount: raw.unread_conversations_count,
    totalUnreadMessages: raw.total_unread_messages,
    byType: raw.by_type.map((b) => ({
      type: b.type,
      open: b.open,
      pending: b.pending,
      resolved: b.resolved,
      closed: b.closed,
      unassigned: b.unassigned,
      unreadConversations: b.unread_conversations,
      total: b.total,
    })),
    byChannel: {
      customer: decodeChannel(raw.by_channel?.customer),
      seller: decodeChannel(raw.by_channel?.seller),
      dropshipper: decodeChannel(raw.by_channel?.dropshipper),
    },
  };
}

export async function listAdminConversations(
  params: {
    type?: ConversationType | "";
    channelGroup?: ChannelGroup;
    status?: ConversationStatus | "";
    assigned?: string;
    assignedStaffId?: string;
    q?: string;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<AdminConversationListPage> {
  const qs = new URLSearchParams();
  if (params.type) qs.set("type", params.type);
  if (params.channelGroup && params.channelGroup !== "all") {
    qs.set("channel_group", params.channelGroup);
  }
  if (params.status) qs.set("status", params.status);
  if (params.assigned) qs.set("assigned", params.assigned);
  if (params.assignedStaffId) qs.set("assigned_staff_id", params.assignedStaffId);
  if (params.q?.trim()) qs.set("q", params.q.trim());
  qs.set("page", String(params.page ?? 1));
  qs.set("page_size", String(params.pageSize ?? 30));

  const response = await authorizedFetch(`/api/v1/admin/communication/conversations?${qs}`);
  if (!response.ok) {
    throw new MartApiError(await readError(response, "Could not load conversations."));
  }
  const raw = (await response.json()) as {
    items: RawConversation[];
    total: number;
    page: number;
    page_size: number;
    pages: number;
  };
  return {
    items: raw.items.map(decodeConversation),
    total: raw.total,
    page: raw.page,
    pageSize: raw.page_size,
    pages: raw.pages,
  };
}

export async function getAdminConversationDetail(
  conversationId: string,
): Promise<AdminConversationDetail> {
  const response = await authorizedFetch(
    `/api/v1/admin/communication/conversations/${encodeURIComponent(conversationId)}`,
  );
  if (!response.ok) {
    throw new MartApiError(await readError(response, "Could not load conversation details."));
  }
  const raw = (await response.json()) as RawConversation & {
    order: RawOrderContext | null;
    product: RawProductContext | null;
    recent_orders: RawOrderContext[];
    customer_is_online: boolean;
  };
  return {
    ...decodeConversation(raw),
    order: decodeOrderContext(raw.order),
    product: decodeProductContext(raw.product),
    recentOrders: (raw.recent_orders ?? [])
      .map(decodeOrderContext)
      .filter((x): x is NonNullable<typeof x> => x !== null),
    customerIsOnline: Boolean(raw.customer_is_online),
  };
}

export async function listAdminMessages(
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

  const response = await authorizedFetch(
    `/api/v1/admin/communication/conversations/${encodeURIComponent(conversationId)}/messages${query ? `?${query}` : ""}`,
  );
  if (!response.ok) {
    throw new MartApiError(await readError(response, "Could not load messages."));
  }
  return decodeMessageCursorPage((await response.json()) as RawMessageCursorPage);
}

export async function sendAdminMessage(
  conversationId: string,
  payload: {
    body: string;
    attachmentUrl?: string | null;
    isInternalNote?: boolean;
  },
): Promise<MessageItem> {
  const response = await authorizedFetch(
    `/api/v1/admin/communication/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        body: payload.body,
        attachment_url: payload.attachmentUrl ?? null,
        is_internal_note: Boolean(payload.isInternalNote),
      }),
    },
  );
  if (!response.ok) {
    throw new MartApiError(await readError(response, "Could not send message."));
  }
  const msg = decodeMessage((await response.json()) as RawMessage);
  notifyAdminCommunicationChanged();
  return msg;
}

export async function uploadAdminChatAttachment(
  conversationId: string,
  file: File,
): Promise<{ url: string; previewUrl: string }> {
  const form = new FormData();
  form.append("file", file);
  const response = await authorizedFetch(
    `/api/v1/admin/communication/conversations/${encodeURIComponent(conversationId)}/attachment`,
    {
      method: "POST",
      body: form,
    },
  );
  if (!response.ok) {
    throw new MartApiError(await readError(response, "Could not upload image."));
  }
  const data = (await response.json()) as { url: string };
  return { url: data.url, previewUrl: mediaUrl(data.url) };
}

export async function updateAdminConversation(
  conversationId: string,
  payload: {
    status?: ConversationStatus;
    assignedStaffId?: string | null;
  },
): Promise<ConversationItem> {
  const body: Record<string, unknown> = {};
  if (payload.status !== undefined) body.status = payload.status;
  if ("assignedStaffId" in payload) body.assigned_staff_id = payload.assignedStaffId;

  const response = await authorizedFetch(
    `/api/v1/admin/communication/conversations/${encodeURIComponent(conversationId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  if (!response.ok) {
    throw new MartApiError(await readError(response, "Could not update conversation."));
  }
  const updated = decodeConversation((await response.json()) as RawConversation);
  notifyAdminCommunicationChanged();
  return updated;
}

export async function markAdminConversationRead(conversationId: string): Promise<void> {
  const response = await authorizedFetch(
    `/api/v1/admin/communication/conversations/${encodeURIComponent(conversationId)}/read`,
    { method: "POST" },
  );
  if (response.ok) {
    notifyAdminCommunicationChanged();
  }
}
