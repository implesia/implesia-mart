import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  buildStoreSeoUpdatePayload,
  validateStoreSeoTracking,
} from "../lib/dropshipper/seo-validation";

const ROOT = process.cwd();

function read(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test("Phase 5: validateStoreSeoTracking enforces backend ID regexes and length limits in EN & BN", () => {
  const valid = validateStoreSeoTracking(
    {
      seoTitle: "Implesia Partner Shop",
      seoDescription: "Fast COD delivery across Bangladesh.",
      googleSiteVerification: "abcDEF_12345678",
      bingSiteVerification: "BING1234567890",
      metaPixelId: "123456789012345",
      metaCapiToken: "EAA1234567890TOKEN",
      metaTestEventCode: "TEST12345",
      gtmId: "GTM-ABCD123",
      ga4MeasurementId: "G-1234567890",
      tiktokPixelId: "C1234567890ABC",
      allowCapiGtm: true,
    },
    "en",
  );
  assert.deepEqual(valid, {});

  const invalid = validateStoreSeoTracking(
    {
      seoTitle: "x".repeat(121),
      seoDescription: "y".repeat(321),
      googleSiteVerification: "bad",
      bingSiteVerification: "<script>",
      metaPixelId: "abc",
      metaCapiToken: "bad token with space",
      metaTestEventCode: "x",
      gtmId: "INVALID",
      ga4MeasurementId: "UA-12345",
      tiktokPixelId: "short",
      allowCapiGtm: true,
    },
    "bn",
  );
  assert.ok(invalid.seoTitle);
  assert.ok(invalid.seoDescription);
  assert.ok(invalid.googleSiteVerification);
  assert.ok(invalid.bingSiteVerification);
  assert.ok(invalid.metaPixelId);
  assert.ok(invalid.metaCapiToken);
  assert.ok(invalid.metaTestEventCode);
  assert.ok(invalid.gtmId);
  assert.ok(invalid.ga4MeasurementId);
  assert.ok(invalid.tiktokPixelId);
});

test("Phase 5: buildStoreSeoUpdatePayload supports clearing saved CAPI token and respects allowCapiGtm", () => {
  const cleared = buildStoreSeoUpdatePayload({
    seoTitle: "Shop",
    seoDescription: "Desc",
    googleSiteVerification: "",
    bingSiteVerification: "",
    metaPixelId: "123456789012345",
    metaCapiToken: "",
    metaTestEventCode: "",
    gtmId: "",
    ga4MeasurementId: "",
    tiktokPixelId: "",
    allowCapiGtm: false,
    clearMetaCapiToken: true,
  });
  assert.equal(cleared.metaCapiToken, "");
  assert.equal("gtmId" in cleared, false);
  assert.equal("metaTestEventCode" in cleared, false);

  const starterNoClear = buildStoreSeoUpdatePayload({
    seoTitle: "Shop",
    seoDescription: "Desc",
    googleSiteVerification: "",
    bingSiteVerification: "",
    metaPixelId: "123456789012345",
    metaCapiToken: "EAA_SHOULD_NOT_SEND",
    metaTestEventCode: "TEST12345",
    gtmId: "GTM-ABCD123",
    ga4MeasurementId: "G-1234567890",
    tiktokPixelId: "",
    allowCapiGtm: false,
    clearMetaCapiToken: false,
  });
  assert.equal("metaCapiToken" in starterNoClear, false);
  assert.equal("gtmId" in starterNoClear, false);
});

test("Phase 5: Storefront Suite pages mount StorefrontSuiteBar and billing keeps disallowed copy out", () => {
  const suitePages = [
    "app/dropshipper/storefront/page.tsx",
    "app/dropshipper/storefront/pages/page.tsx",
    "app/dropshipper/storefront/navigation/page.tsx",
    "app/dropshipper/storefront/domain/page.tsx",
    "app/dropshipper/storefront/seo/page.tsx",
  ];
  for (const rel of suitePages) {
    assert.ok(read(rel).includes("<StorefrontSuiteBar />"), `${rel} must mount StorefrontSuiteBar`);
  }

  const billing = read("app/dropshipper/billing/page.tsx");
  assert.equal(/own\s+courier\s+api/i.test(billing), false);
  assert.equal(/priority\s+support/i.test(billing), false);

  const settings = read("app/dropshipper/settings/page.tsx");
  assert.ok(settings.includes("lg:grid-cols-12"));

  const notifications = read("app/dropshipper/notifications/page.tsx");
  assert.ok(notifications.includes("xl:grid-cols-2"));
});
