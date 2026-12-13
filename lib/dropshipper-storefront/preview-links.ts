/**
 * Rewrite public storefront hrefs so a draft preview stays inside
 * `/preview/store/{slug}` and keeps the signed preview token.
 * Pure helpers only. They do not read the request, so the cacheable
 * `/s/[slug]` tree can import them without opting out of ISR.
 */

export type PreviewLinkState = {
  active: boolean;
  slug: string;
  token?: string | null;
};

function splitHash(href: string): { path: string; hash: string } {
  const hashAt = href.indexOf("#");
  if (hashAt < 0) return { path: href, hash: "" };
  return { path: href.slice(0, hashAt), hash: href.slice(hashAt) };
}

function splitQuery(path: string): { pathname: string; search: string } {
  const queryAt = path.indexOf("?");
  if (queryAt < 0) return { pathname: path, search: "" };
  return { pathname: path.slice(0, queryAt), search: path.slice(queryAt + 1) };
}

function withPreviewToken(pathname: string, search: string, hash: string, token?: string | null): string {
  const params = new URLSearchParams(search);
  if (token) params.set("token", token);
  const qs = params.toString();
  return `${pathname}${qs ? `?${qs}` : ""}${hash}`;
}

function matchesPrefix(path: string, prefix: string): boolean {
  const lower = path.toLowerCase();
  const needle = prefix.toLowerCase();
  return lower === needle || lower.startsWith(`${needle}/`) || lower.startsWith(`${needle}?`);
}

/** True when the shopper is on a single-product landing funnel, live or draft preview. */
export function isStoreLandingFunnelPath(pathname: string | null | undefined, slug: string): boolean {
  if (!pathname || !slug.trim()) return false;
  const live = `/s/${slug}/lp/`;
  const preview = `/preview/store/${slug}/lp/`;
  const lower = pathname.toLowerCase();
  return lower.includes(live.toLowerCase()) || lower.includes(preview.toLowerCase());
}

/**
 * Map `/s/{slug}/...` to `/preview/store/{slug}/...` while preview mode is on.
 * External, hash-only, and other-store links are left unchanged.
 */
export function rewriteStorePreviewHref(href: string, state: PreviewLinkState): string {
  if (!state.active) return href;
  const slug = state.slug.trim();
  if (!slug || !href) return href;
  if (
    href.startsWith("#") ||
    href.startsWith("mailto:") ||
    href.startsWith("tel:") ||
    href.startsWith("javascript:") ||
    /^https?:\/\//i.test(href)
  ) {
    return href;
  }

  const { path, hash } = splitHash(href);
  const livePrefix = `/s/${slug}`;
  const previewPrefix = `/preview/store/${slug}`;

  if (matchesPrefix(path, previewPrefix)) {
    const { pathname, search } = splitQuery(path);
    return withPreviewToken(pathname, search, hash, state.token);
  }

  if (!matchesPrefix(path, livePrefix)) return href;

  const rest = path.slice(livePrefix.length);
  let pathname = previewPrefix;
  let search = "";
  if (rest.startsWith("?")) {
    search = rest.slice(1);
  } else if (rest.startsWith("/")) {
    const { pathname: tail, search: tailSearch } = splitQuery(rest);
    pathname += tail;
    search = tailSearch;
  }
  return withPreviewToken(pathname, search, hash, state.token);
}
