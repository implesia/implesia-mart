/** Same value as `MART_API_URL`, kept here so light modules do not import the whole API client. */
export const API_BASE_URL = process.env.NEXT_PUBLIC_MART_API_URL ?? "http://127.0.0.1:8001";
const API = API_BASE_URL;

/** A catalog or blog image path the storefront may render; "" when it is not safe. */
export function mediaUrl(src: string | null | undefined): string {
  if (!src) return "";
  let value = src.trim();
  if (!value || value.includes("..") || value.startsWith("//")) return "";
  // Normalize relative media paths missing a leading slash (e.g. "media/products/a.jpg")
  if (value.startsWith("media/")) {
    value = `/${value}`;
  }
  if (value.startsWith("/")) {
    return value.startsWith("/media/") ? `${API}${value}` : value;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.href;
  } catch {
    return "";
  }
}
