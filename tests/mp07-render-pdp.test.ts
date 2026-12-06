import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { buildStoreBaseUrl } from "../lib/dropshipper-storefront/base-url";
import { mediaUrl } from "../lib/mart-api/media-url";

test("mediaUrl normalizes relative media/ paths and safely rejects bad paths", () => {
  assert.ok(mediaUrl("media/products/watch.jpg").endsWith("/media/products/watch.jpg"));
  assert.ok(mediaUrl("/media/products/watch.jpg").endsWith("/media/products/watch.jpg"));
  assert.equal(mediaUrl(null), "");
  assert.equal(mediaUrl(undefined), "");
  assert.equal(mediaUrl("../secret.txt"), "");
  assert.equal(mediaUrl("javascript:alert(1)"), "");
});

test("buildStoreBaseUrl builds /s/{slug} and supports custom domain override", () => {
  assert.equal(
    buildStoreBaseUrl("gadget-bd", { origin: "https://implesiamart.com" }),
    "https://implesiamart.com/s/gadget-bd",
  );
  assert.equal(
    buildStoreBaseUrl("gadget-bd", { customDomain: "shop.gadgetbd.com/" }),
    "https://shop.gadgetbd.com",
  );
});

test("no hardcoded fake reviews (Tanvir/Nusrat/Rafiqul) remain in storefront templates", () => {
  const sharedPath = path.join(
    process.cwd(),
    "app/s/[slug]/_components/templates/shared.tsx",
  );
  const content = fs.readFileSync(sharedPath, "utf-8");
  assert.equal(content.includes("Tanvir Ahmed"), false);
  assert.equal(content.includes("Nusrat Jahan"), false);
  assert.equal(content.includes("Rafiqul Islam"), false);
  assert.equal(content.includes("STORE_REVIEWS"), false);
});
