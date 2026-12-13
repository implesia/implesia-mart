import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import test from "node:test";

import {
  isAdProfitAnalyticsLocked,
  isLegacyProLabel,
  planHighlightBadge,
  BUSINESS_HIGHLIGHT_BADGE,
  BUSINESS_WHITE_LABEL_COPY,
} from "@/lib/dropshipper/plan-labels";
import { parseApiErrorBody } from "@/lib/mart-api/parse-api-error";
import {
  isStoreLandingFunnelPath,
  rewriteStorePreviewHref,
} from "@/lib/dropshipper-storefront/preview-links";

const root = process.cwd();

function read(rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function walk(dir: string, out: string[] = []): string[] {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === "node_modules" || ent.name === ".git" || ent.name === "dist" || ent.name === ".next") {
      continue;
    }
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, out);
    else if (/\.(tsx|ts|jsx|js)$/.test(ent.name)) out.push(full);
  }
  return out;
}

test("UI-01: Material Symbols woff2 is valid, guarded, and covers used ligatures", () => {
  const fontPath = path.join(root, "app/fonts/material-symbols-outlined.woff2");
  const buf = fs.readFileSync(fontPath);
  assert.equal(buf.subarray(0, 4).toString("ascii"), "wOF2");
  assert.equal(buf.readUInt32BE(8), buf.length);
  const compressed = buf.readUInt32BE(20);
  const raw = zlib.brotliDecompressSync(buf.subarray(buf.length - compressed));
  assert.ok(raw.length > 10_000);

  const layout = read("app/layout.tsx");
  assert.match(layout, /display:\s*"block"/);
  assert.match(layout, /weight:\s*"100 700"/);
  assert.match(layout, /adjustFontFallback:\s*false/);
  assert.match(layout, /fallback:\s*\["Material Symbols Guard"\]/);
  assert.match(layout, /preload:\s*true/);

  const css = read("app/globals.css");
  assert.match(css, /font-family:\s*"Material Symbols Guard"/);
  assert.match(css, /size-adjust:\s*0%/);
  const family = css.match(/\.material-symbols-outlined\s*\{[^}]*font-family:[^;]+;/);
  assert.ok(family, "material symbols font-family rule");
  assert.doesNotMatch(family[0], /sans-serif/);
  assert.match(family[0], /Material Symbols Guard/);

  const names = new Set<string>();
  for (const file of walk(root)) {
    const src = file.endsWith(".ts") || file.endsWith(".tsx") ? fs.readFileSync(file, "utf8") : "";
    if (file.includes(`${path.sep}tests${path.sep}`)) continue;
    if (!src.includes("MaterialIcon") && !src.includes("icon:")) continue;
    let cursor = 0;
    while (cursor < src.length) {
      const start = src.indexOf("<MaterialIcon", cursor);
      if (start < 0) break;
      const tag = readJsxTag(src, start);
      cursor = start + tag.length;
      const nameAttr = tag.match(/\bname\s*=\s*(\{[\s\S]*?\}|["'][a-z0-9_]+["'])/);
      if (!nameAttr) continue;
      const expr = nameAttr[1].replace(/===?\s*["'][^"']*["']/g, "").replace(/!==?\s*["'][^"']*["']/g, "");
      for (const hit of expr.matchAll(/["']([a-z][a-z0-9_]*)["']/g)) names.add(hit[1]);
    }
    for (const hit of src.matchAll(/\bicon:\s*["']([a-z][a-z0-9_]*)["']/g)) names.add(hit[1]);
  }
  assert.ok(names.size > 20);
  const missing: string[] = [];
  for (const name of names) {
    const needle = Buffer.concat([Buffer.from([name.length]), Buffer.from(name)]);
    if (raw.indexOf(needle) < 0) missing.push(name);
  }
  assert.deepEqual(missing, []);
});

function readJsxTag(src: string, start: number): string {
  let i = start;
  let depth = 0;
  let quote: string | null = null;
  while (i < src.length) {
    const ch = src[i];
    if (quote) {
      if (ch === "\\") {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i += 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      i += 1;
      continue;
    }
    if (ch === "{") depth += 1;
    else if (ch === "}") depth = Math.max(0, depth - 1);
    else if (ch === ">" && depth === 0) return src.slice(start, i + 1);
    i += 1;
  }
  return src.slice(start);
}

test("UI-02: literal &amp; stays only in XML/HTML builders", () => {
  const offenders: string[] = [];
  for (const file of walk(root)) {
    const rel = path.relative(root, file);
    if (rel.startsWith("tests/")) continue;
    const lines = fs.readFileSync(file, "utf8").split("\n");
    lines.forEach((line, index) => {
      if (!line.includes("&amp;")) return;
      if (rel === "lib/admin/xlsx-lite.ts") return;
      if (
        rel === "app/(client)/dashboard/orders/_components/customer-invoice.tsx" &&
        (line.includes("replaceAll") || line.includes(".replace(") || line.includes('class="'))
      ) {
        return;
      }
      offenders.push(`${rel}:${index + 1}`);
    });
  }
  assert.deepEqual(offenders, []);
});

test("UI-03: dropshipper BFF exports every HTTP method its clients send", () => {
  const clients = [
    "lib/mart-api/dropshipper.ts",
    "lib/mart-api/dropshipper-hybrid.ts",
    "lib/mart-api/dropshipper-portal-ux.ts",
    "lib/mart-api/dropshipper-store.ts",
    "lib/mart-api/dropshipper-marketing.ts",
    "lib/storefront-engine/builder-api.ts",
    "lib/storefront-engine/domain-api.ts",
  ];
  const methods = new Set<string>();
  for (const rel of clients) {
    for (const hit of read(rel).matchAll(/method:\s*["'](GET|POST|PUT|PATCH|DELETE|HEAD)["']/g)) {
      methods.add(hit[1]);
    }
  }
  assert.ok(methods.has("PUT"));
  const route = read("app/api/dropshipper/[...path]/route.ts");
  for (const method of methods) {
    assert.match(route, new RegExp(`export async function ${method}\\b`));
  }
});

test("UI-04: preview links keep the token and subroutes stay noindex", () => {
  const state = { active: true, slug: "demo-shop", token: "signed-token" };
  assert.equal(
    rewriteStorePreviewHref("/s/demo-shop/products/earbuds", state),
    "/preview/store/demo-shop/products/earbuds?token=signed-token",
  );
  assert.equal(
    rewriteStorePreviewHref("/s/demo-shop#all-products", state),
    "/preview/store/demo-shop?token=signed-token#all-products",
  );
  assert.equal(
    rewriteStorePreviewHref("/s/demo-shop/order-status?number=IM-1", state),
    "/preview/store/demo-shop/order-status?number=IM-1&token=signed-token",
  );
  assert.equal(rewriteStorePreviewHref("https://wa.me/8801", state), "https://wa.me/8801");
  assert.equal(rewriteStorePreviewHref("#store-footer", state), "#store-footer");
  assert.equal(rewriteStorePreviewHref("/s/other-shop/about", state), "/s/other-shop/about");
  assert.equal(
    rewriteStorePreviewHref("/s/demo-shop/about", { active: false, slug: "demo-shop", token: "x" }),
    "/s/demo-shop/about",
  );
  assert.equal(isStoreLandingFunnelPath("/preview/store/demo-shop/lp/earbuds", "demo-shop"), true);
  assert.equal(isStoreLandingFunnelPath("/s/demo-shop/products", "demo-shop"), false);

  const sub = read("app/preview/store/[slug]/[...subpath]/page.tsx");
  assert.match(sub, /export const dynamic = "force-dynamic"/);
  assert.match(sub, /index:\s*false/);
  assert.match(sub, /follow:\s*false/);

  const home = read("app/s/[slug]/page.tsx");
  const layout = read("app/s/[slug]/layout.tsx");
  assert.match(home, /export const revalidate = 300/);
  for (const src of [home, layout, read("lib/dropshipper-storefront/preview-links.ts")]) {
    assert.doesNotMatch(src, /\bheaders\s*\(/);
    assert.doesNotMatch(src, /\bcookies\s*\(/);
    assert.doesNotMatch(src, /\bconnection\s*\(/);
  }
  const storeTree = walk(path.join(root, "app/s"));
  for (const file of storeTree) {
    const src = fs.readFileSync(file, "utf8");
    assert.equal(src.includes("load-preview-store"), false, path.relative(root, file));
  }

  const pages = read("app/dropshipper/storefront/pages/page.tsx");
  assert.match(pages, /Publish Theme/);
  assert.match(pages, /publishBuilderDraft/);
  assert.match(pages, /Pages are not published one by one/);
  assert.doesNotMatch(pages, /Publish this page/);
});

test("UI-05: parseApiErrorBody reads every backend error shape", () => {
  const validation = parseApiErrorBody({
    detail: [{ loc: ["body", "price"], msg: "ensure this value is greater than 0", type: "value_error" }],
  });
  assert.match(validation.message, /price: ensure this value is greater than 0/);

  const appError = parseApiErrorBody({
    error: {
      message: "Slug is already taken",
      message_bn: "এই স্লাগ আগে থেকেই আছে",
      code: "conflict",
      details: { field: "slug" },
    },
  });
  assert.equal(appError.message, "Slug is already taken");
  assert.equal(appError.messageBn, "এই স্লাগ আগে থেকেই আছে");
  assert.equal(appError.code, "conflict");
  assert.deepEqual(appError.details, { field: "slug" });

  const planLimit = parseApiErrorBody({
    error: {
      code: "plan_limit",
      message: "Your Starter plan allows up to 5 external products.",
      message_bn: "আপনার Starter প্ল্যানে সর্বোচ্চ 5টি নিজস্ব প্রোডাক্ট।",
      required_plan: "growth",
    },
  });
  assert.equal(planLimit.code, "plan_limit");
  assert.match(planLimit.message, /Starter plan/);
  assert.match(planLimit.messageBn ?? "", /5টি/);

  const detail = parseApiErrorBody({ detail: "Not found" });
  assert.equal(detail.message, "Not found");

  const detailsOnly = parseApiErrorBody({
    error: { details: [{ message: "Price must be positive" }] },
  });
  assert.equal(detailsOnly.message, "Price must be positive");
});

test("UI-06: plan badges, analytics lock, and Business card copy", () => {
  assert.equal(planHighlightBadge({ slug: "business", highlight_badge: "Pro" }), BUSINESS_HIGHLIGHT_BADGE);
  assert.equal(planHighlightBadge({ slug: "business", highlight_badge: "Best value" }), "Best value");
  assert.equal(planHighlightBadge({ slug: "growth", highlight_badge: "Pro Plan" }), "Most Popular");
  assert.equal(planHighlightBadge({ slug: "growth", highlight_badge: "Staff pick" }), "Staff pick");
  assert.equal(isLegacyProLabel("All Pro Features"), true);
  assert.equal(isLegacyProLabel("Best value"), false);

  assert.equal(isAdProfitAnalyticsLocked({ allow_ad_profit_analytics: true }), false);
  assert.equal(isAdProfitAnalyticsLocked({ slug: "growth", allow_ad_profit_analytics: true } as { allow_ad_profit_analytics?: boolean }), false);
  assert.equal(isAdProfitAnalyticsLocked({ allow_ad_profit_analytics: false }), true);
  assert.equal(isAdProfitAnalyticsLocked(null), true);

  const billing = read("app/dropshipper/billing/page.tsx");
  const pricing = read("app/(client)/dropshipping/_components/pricing-section.tsx");
  const analytics = read("app/dropshipper/analytics/page.tsx");
  const templates = read("app/dropshipper/storefront/_components/templates-theme-tabs.tsx");
  for (const src of [billing, pricing, analytics, templates]) {
    assert.doesNotMatch(src, /Pro Plan|Pro Feature|All Pro Features/);
  }
  assert.match(analytics, /isAdProfitAnalyticsLocked/);
  assert.match(read("lib/dropshipper/plan-labels.ts"), /allow_ad_profit_analytics/);
  assert.doesNotMatch(billing, /Priority Support/);
  assert.doesNotMatch(pricing, /Own Courier API/);
  assert.doesNotMatch(pricing, /Priority Support/);
  assert.match(billing, /BUSINESS_WHITE_LABEL_COPY/);
  assert.match(pricing, /BUSINESS_WHITE_LABEL_COPY/);
  assert.match(BUSINESS_WHITE_LABEL_COPY, /Shop name & logo on invoice and parcel/);
  assert.doesNotMatch(BUSINESS_WHITE_LABEL_COPY, /courier api|priority support/i);
});
