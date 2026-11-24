/* Implesia Mart Service Worker — W3C Web Push (VAPID) + Android Inline Quick-Reply */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "Implesia Mart", body: event.data.text() };
  }

  const title = payload.title || "Implesia Mart";
  const body = payload.body || "You have a new update.";
  const url = payload.url || "/";
  const tag = payload.tag || "implesia-push";
  const scope = payload.scope || "customer";
  const conversationId = payload.conversationId || null;
  const canQuickReply = Boolean(payload.canQuickReply && conversationId);
  const icon = payload.icon || "/images/common/logo.png";
  const badge = payload.badge || "/favicon.ico";

  const actions = canQuickReply
    ? [
        {
          action: "reply",
          type: "text",
          title: "Reply",
          placeholder: "Type your reply...",
        },
        {
          action: "open",
          title: "Open Chat",
        },
      ]
    : [];

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon,
      badge,
      tag,
      renotify: true,
      data: { url, conversationId, scope },
      actions,
    }),
  );
});

async function focusOrOpenUrl(targetUrl) {
  const fullUrl = new URL(targetUrl || "/", self.location.origin).href;
  const allClients = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });

  for (const client of allClients) {
    if (client.url === fullUrl && "focus" in client) {
      return client.focus();
    }
  }
  for (const client of allClients) {
    if (client.url.startsWith(self.location.origin) && "focus" in client) {
      await client.focus();
      if ("navigate" in client) {
        return client.navigate(fullUrl);
      }
      return client;
    }
  }
  if (self.clients.openWindow) {
    return self.clients.openWindow(fullUrl);
  }
  return undefined;
}

self.addEventListener("notificationclick", (event) => {
  const data = event.notification.data || {};
  const targetUrl = data.url || "/";
  const conversationId = data.conversationId || null;
  const scope = data.scope || "customer";

  event.notification.close();

  // Android / Chrome progressive inline Quick-Reply directly from notification shade
  if (event.action === "reply" && typeof event.reply === "string" && event.reply.trim() && conversationId) {
    const replyBody = event.reply.trim();
    const endpoint =
      scope === "admin"
        ? `/api/proxy/api/v1/admin/communication/conversations/${encodeURIComponent(conversationId)}/messages`
        : `/api/customer/conversations/${encodeURIComponent(conversationId)}/messages`;
    const bodyPayload =
      scope === "admin"
        ? { body: replyBody, is_internal_note: false }
        : { body: replyBody };

    event.waitUntil(
      (async () => {
        try {
          const res = await fetch(endpoint, {
            method: "POST",
            credentials: "include",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify(bodyPayload),
          });
          if (res.ok) {
            await self.registration.showNotification("Reply sent", {
              body: replyBody.slice(0, 120),
              icon: "/images/common/logo.png",
              badge: "/favicon.ico",
              tag: `implesia-reply-ok-${conversationId}`,
              silent: true,
            });
            setTimeout(async () => {
              const list = await self.registration.getNotifications({
                tag: `implesia-reply-ok-${conversationId}`,
              });
              for (const n of list) n.close();
            }, 2500);
            return;
          }
        } catch {
          /* Fall through to opening the chat window so user never loses awareness */
        }
        await focusOrOpenUrl(targetUrl);
      })(),
    );
    return;
  }

  event.waitUntil(focusOrOpenUrl(targetUrl));
});
