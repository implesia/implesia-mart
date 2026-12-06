import assert from "node:assert/strict";
import test from "node:test";

import { resolveDropshipperBackendPath } from "../lib/dropshipper/bff-allowlist";
import {
  buildFacebookShareUrl,
  buildMessengerShareUrl,
  buildStoreBaseUrl,
  buildStoreProductUtmUrl,
  buildWhatsAppShareUrl,
} from "../lib/mart-api/dropshipper-marketing";

test("allows marketing-kit prefix through the dropshipper BFF allowlist", () => {
  assert.equal(
    resolveDropshipperBackendPath(["marketing-kit", "stats"]),
    "/api/v1/dropshipper/marketing-kit/stats",
  );
  assert.equal(
    resolveDropshipperBackendPath(["marketing-kit", "products", "abc-123", "download.zip"]),
    "/api/v1/dropshipper/marketing-kit/products/abc-123/download.zip",
  );
  assert.equal(
    resolveDropshipperBackendPath(["marketing-kit", "footer"]),
    "/api/v1/dropshipper/marketing-kit/footer",
  );
});

test("builds store base URLs for /s/{slug} and custom domains", () => {
  assert.equal(
    buildStoreBaseUrl("dhaka-tech", { origin: "https://implesiamart.com" }),
    "https://implesiamart.com/s/dhaka-tech",
  );
  assert.equal(
    buildStoreBaseUrl("dhaka-tech", { customDomain: "shop.dhakatech.bd/" }),
    "https://shop.dhakatech.bd",
  );
  assert.equal(
    buildStoreBaseUrl("dhaka-tech", { customDomain: "https://custom.example.com/" }),
    "https://custom.example.com",
  );
});

test("builds UTM-tagged storefront product URLs for share channels", () => {
  const url = buildStoreProductUtmUrl("dhaka-tech", "anc-earbuds", "whatsapp", {
    origin: "https://implesiamart.com",
  });
  assert.ok(url.includes("https://implesiamart.com/s/dhaka-tech/products/anc-earbuds?"));
  assert.ok(url.includes("utm_source=whatsapp"));
  assert.ok(url.includes("utm_medium=share"));
  assert.ok(url.includes("utm_campaign=kit"));
  assert.ok(url.includes("utm_content=whatsapp"));
});

test("builds valid Facebook, WhatsApp, and Messenger share links", () => {
  const target = "https://implesiamart.com/s/demo/products/item-1?utm_campaign=kit";
  assert.ok(
    buildFacebookShareUrl(target, "দারুণ অফার!").includes(
      "https://www.facebook.com/sharer/sharer.php?",
    ),
  );
  assert.ok(buildWhatsAppShareUrl("অর্ডার করুন: " + target).includes("https://wa.me/?text="));
  assert.ok(buildMessengerShareUrl(target).includes("https://www.facebook.com/dialog/send?"));
});
