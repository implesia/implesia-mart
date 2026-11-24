"use client";

export type WebPushScope = "admin" | "customer";

export type WebPushStatus = {
  supported: boolean;
  configured: boolean;
  permission: "granted" | "denied" | "default" | "unsupported";
  subscribed: boolean;
  iosNeedsHomeScreen: boolean;
};

const API = (process.env.NEXT_PUBLIC_MART_API_URL ?? "http://127.0.0.1:8001").replace(
  /\/+$/,
  "",
);

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

export function isIosSafariNotStandalone(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/.test(ua);
  if (!isIos) return false;
  const standalone =
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  return !standalone;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    return reg;
  } catch {
    return null;
  }
}

let cachedVapid: { enabled: boolean; publicKey: string } | null = null;

export async function fetchVapidConfig(): Promise<{
  enabled: boolean;
  publicKey: string;
}> {
  if (cachedVapid) return cachedVapid;
  try {
    const res = await fetch(`${API}/api/v1/push/vapid-public-key`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return { enabled: false, publicKey: "" };
    const body = (await res.json()) as { enabled?: boolean; public_key?: string };
    cachedVapid = {
      enabled: Boolean(body.enabled && body.public_key),
      publicKey: body.public_key ?? "",
    };
    return cachedVapid;
  } catch {
    return { enabled: false, publicKey: "" };
  }
}

export async function getPushStatus(): Promise<WebPushStatus> {
  const iosNeedsHomeScreen = isIosSafariNotStandalone();
  if (!isWebPushSupported()) {
    return {
      supported: false,
      configured: false,
      permission: "unsupported",
      subscribed: false,
      iosNeedsHomeScreen,
    };
  }
  const [vapid, reg] = await Promise.all([
    fetchVapidConfig(),
    navigator.serviceWorker.getRegistration("/"),
  ]);
  let subscribed = false;
  if (reg) {
    try {
      const sub = await reg.pushManager.getSubscription();
      subscribed = Boolean(sub);
    } catch {
      subscribed = false;
    }
  }
  const perm = Notification.permission;
  return {
    supported: true,
    configured: vapid.enabled,
    permission:
      perm === "granted" || perm === "denied" || perm === "default"
        ? perm
        : "unsupported",
    subscribed,
    iosNeedsHomeScreen,
  };
}

function bffSubscribeUrl(scope: WebPushScope): string {
  return scope === "admin"
    ? "/api/auth/push/subscribe"
    : "/api/customer/push/subscribe";
}

export async function subscribeToWebPush(
  scope: WebPushScope,
): Promise<{ ok: boolean; error?: string }> {
  if (!isWebPushSupported()) {
    return { ok: false, error: "Web Push is not supported in this browser." };
  }
  const vapid = await fetchVapidConfig();
  if (!vapid.enabled || !vapid.publicKey) {
    return {
      ok: false,
      error: "Web Push is not configured on the server yet (missing VAPID keys).",
    };
  }

  const perm = await Notification.requestPermission();
  if (perm !== "granted") {
    return { ok: false, error: "Notification permission was not granted." };
  }

  const reg = await registerServiceWorker();
  if (!reg) {
    return { ok: false, error: "Could not register service worker." };
  }

  try {
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapid.publicKey),
      });
    }

    const json = sub.toJSON();
    const p256dh = json.keys?.p256dh;
    const auth = json.keys?.auth;
    if (!sub.endpoint || !p256dh || !auth) {
      return { ok: false, error: "Browser returned an incomplete push subscription." };
    }

    const res = await fetch(bffSubscribeUrl(scope), {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        endpoint: sub.endpoint,
        keys: { p256dh, auth },
        user_agent: navigator.userAgent?.slice(0, 250) ?? null,
      }),
    });
    if (!res.ok) {
      return { ok: false, error: "Could not save push subscription on server." };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to enable push notifications.",
    };
  }
}

export async function unsubscribeFromWebPush(
  scope: WebPushScope,
): Promise<{ ok: boolean }> {
  if (!isWebPushSupported()) return { ok: true };
  try {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) {
      const endpoint = sub.endpoint;
      await sub.unsubscribe();
      await fetch(bffSubscribeUrl(scope), {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
    }
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
