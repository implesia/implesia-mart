import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { buildStoreBaseUrl } from "../lib/dropshipper-storefront/base-url";

test("Phase 8: order-status page forwards signed token and sets noindex", () => {
  const pageSrc = fs.readFileSync(
    path.join(process.cwd(), "app/s/[slug]/order-status/page.tsx"),
    "utf8",
  );
  assert.match(pageSrc, /robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
  assert.match(pageSrc, /initialToken/);
});

test("Phase 8: StoreOrderStatusView uses store-scoped privacy-safe endpoint with zero Implesia branding", () => {
  const viewSrc = fs.readFileSync(
    path.join(
      process.cwd(),
      "app/s/[slug]/order-status/_components/store-order-status-view.tsx",
    ),
    "utf8",
  );
  assert.match(viewSrc, /lookupPublicStoreOrderTracking/);
  assert.match(viewSrc, /show_powered_by/);
  assert.equal(/implesia/i.test(viewSrc), false);
});

test("Phase 8: partner orders page exposes Send Tracking Link action", () => {
  const ordersSrc = fs.readFileSync(
    path.join(process.cwd(), "app/dropshipper/orders/page.tsx"),
    "utf8",
  );
  assert.match(ordersSrc, /getDropshipOrderTrackingLink/);
  assert.match(ordersSrc, /Send Tracking Link/);
});

test("Phase 8: buildStoreBaseUrl builds tracking path cleanly", () => {
  assert.equal(
    `${buildStoreBaseUrl("my-shop", { origin: "https://implesiamart.com" })}/order-status?token=abc`,
    "https://implesiamart.com/s/my-shop/order-status?token=abc",
  );
});
