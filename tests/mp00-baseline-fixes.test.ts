import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { HEADER_LIMITS, isDropshippingHref } from "@/lib/header-view";

describe("Phase 0 (MP00): Dropshipping CMS menu helpers", () => {
  it("recognizes /dropshipping regardless of label, trailing slash, query, or host", () => {
    assert.equal(isDropshippingHref("/dropshipping"), true);
    assert.equal(isDropshippingHref("/dropshipping/"), true);
    assert.equal(isDropshippingHref("/Dropshipping?ref=nav"), true);
    assert.equal(isDropshippingHref("https://mart.implesia.com/dropshipping"), true);
    assert.equal(isDropshippingHref("/dropshipper"), false);
    assert.equal(isDropshippingHref("/products"), false);
    assert.equal(isDropshippingHref(""), false);
    assert.equal(isDropshippingHref(null), false);
    assert.equal(isDropshippingHref(undefined), false);
  });

  it("allows up to 10 header items so saved 8-item menus can safely append Dropshipping", () => {
    assert.ok(HEADER_LIMITS.items >= 10);
  });
});
