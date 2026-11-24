/**
 * Converts an HTTP(S) backend API base URL into the public WebSocket endpoint URL.
 * Pure helper so BFF route handlers and unit tests share one canonical derivation.
 */
export function buildPublicWsUrl(apiBaseUrl: string, explicitWsUrl?: string): string {
  const override = explicitWsUrl?.trim();
  if (override) {
    return override.replace(/\/+$/, "");
  }
  const cleaned = apiBaseUrl.trim().replace(/\/+$/, "");
  if (cleaned.startsWith("https://")) {
    return `wss://${cleaned.slice("https://".length)}/api/v1/ws`;
  }
  if (cleaned.startsWith("http://")) {
    return `ws://${cleaned.slice("http://".length)}/api/v1/ws`;
  }
  if (cleaned.startsWith("wss://") || cleaned.startsWith("ws://")) {
    return cleaned.endsWith("/api/v1/ws") ? cleaned : `${cleaned}/api/v1/ws`;
  }
  return `ws://${cleaned}/api/v1/ws`;
}
