import assert from "node:assert/strict";
import test from "node:test";

import { deriveStorefrontStatus } from "../lib/dropshipper-storefront/studio-state.ts";
import { validateStoreSlug } from "../lib/mart-api/dropshipper-store.ts";
import {
  extractRedirectSlug,
  fetchPublicStorefrontResult,
} from "../lib/mart-api/public-stores.ts";

test("fetchPublicStorefrontResult returns ok on 200", async () => {
  const fakeFetch: typeof fetch = async () =>
    new Response(JSON.stringify({ slug: "bangla-bazar", template_id: "modern_tech" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });

  const res = await fetchPublicStorefrontResult("bangla-bazar", fakeFetch);
  assert.equal(res.status, "ok");
  if (res.status === "ok") {
    assert.equal(res.store.slug, "bangla-bazar");
  }
});

test("fetchPublicStorefrontResult returns not_found ONLY on 404", async () => {
  const fakeFetch: typeof fetch = async () =>
    new Response(JSON.stringify({ error: { code: "not_found", message: "Store not found" } }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });

  const res = await fetchPublicStorefrontResult("missing-shop", fakeFetch);
  assert.equal(res.status, "not_found");
});

test("fetchPublicStorefrontResult returns redirect on 301 old slug", async () => {
  const fakeFetch: typeof fetch = async () =>
    new Response(JSON.stringify({ redirect_slug: "bangla-bazar-bd" }), {
      status: 301,
      headers: {
        Location: "/api/v1/public/stores/bangla-bazar-bd",
        "X-Store-Redirect-Slug": "bangla-bazar-bd",
      },
    });

  const res = await fetchPublicStorefrontResult("bangla-bazar", fakeFetch);
  assert.deepEqual(res, { status: "redirect", targetSlug: "bangla-bazar-bd" });
});

test("fetchPublicStorefrontResult returns error (never not_found) on 500 or timeout", async () => {
  const origError = console.error;
  const logged: unknown[][] = [];
  console.error = (...args: unknown[]) => logged.push(args);
  try {
    const fake500: typeof fetch = async () =>
      new Response("Internal Server Error", { status: 502 });
    const res500 = await fetchPublicStorefrontResult("bangla-bazar", fake500);
    assert.equal(res500.status, "error");
    if (res500.status === "error") {
      assert.equal(res500.httpStatus, 502);
    }

    const fakeTimeout: typeof fetch = async () => {
      const err = new Error("The operation timed out");
      err.name = "TimeoutError";
      throw err;
    };
    const resTimeout = await fetchPublicStorefrontResult("bangla-bazar", fakeTimeout);
    assert.equal(resTimeout.status, "error");
    if (resTimeout.status === "error") {
      assert.equal(resTimeout.reason, "timeout");
    }
    assert.equal(logged.length, 2);
  } finally {
    console.error = origError;
  }
});

test("extractRedirectSlug reads header, body, or Location fallback", () => {
  assert.equal(
    extractRedirectSlug(new Headers({ "x-store-redirect-slug": "new-shop" })),
    "new-shop",
  );
  assert.equal(
    extractRedirectSlug(new Headers(), { redirect_slug: "body-shop" }),
    "body-shop",
  );
  assert.equal(
    extractRedirectSlug(new Headers({ location: "/api/v1/public/stores/loc-shop" })),
    "loc-shop",
  );
});

test("Studio status badge and link always match saved server state", () => {
  // Draft on server -> draft badge + owner-only preview URL (never /s/{slug})
  const draft = deriveStorefrontStatus({ slug: "bangla-bazar", isPublished: false });
  assert.deepEqual(draft, {
    badge: "draft",
    storeHref: "/preview/store/bangla-bazar",
    isPreview: true,
  });

  // Live on server -> live badge + public /s/{slug} URL
  const live = deriveStorefrontStatus({ slug: "bangla-bazar", isPublished: true });
  assert.deepEqual(live, {
    badge: "live",
    storeHref: "/s/bangla-bazar",
    isPreview: false,
  });

  // No store slug -> no fallback to profile.shop_slug
  const missing = deriveStorefrontStatus({ slug: null, isPublished: false });
  assert.deepEqual(missing, {
    badge: "draft",
    storeHref: null,
    isPreview: true,
  });
});

test("validateStoreSlug enforces ASCII format and reserved words", () => {
  assert.equal(validateStoreSlug("bangla-bazar"), "ok");
  assert.equal(validateStoreSlug("shop-123"), "ok");
  assert.equal(validateStoreSlug("admin"), "reserved");
  assert.equal(validateStoreSlug("preview"), "reserved");
  assert.equal(validateStoreSlug("api"), "reserved");
  assert.equal(validateStoreSlug("ab"), "invalid");
  assert.equal(validateStoreSlug("-bad-"), "invalid");
  assert.equal(validateStoreSlug("বাংলা"), "invalid");
});
