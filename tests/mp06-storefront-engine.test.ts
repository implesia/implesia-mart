import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_STYLE_TOKENS,
  getSectionsForPageType,
  isSectionAllowedOnPage,
  SECTION_REGISTRY,
} from "../lib/storefront-engine/registry";

test("section registry covers all 23 v1 general and PDP section types", () => {
  const keys = Object.keys(SECTION_REGISTRY);
  assert.equal(keys.length, 23);
  assert.ok("hero" in SECTION_REGISTRY);
  assert.ok("real_reviews" in SECTION_REGISTRY);
  assert.ok("pdp_gallery" in SECTION_REGISTRY);
  assert.ok("pdp_sticky_bar" in SECTION_REGISTRY);
});

test("enforces page-type section eligibility", () => {
  assert.equal(isSectionAllowedOnPage("hero", "home"), true);
  assert.equal(isSectionAllowedOnPage("pdp_buy_box", "home"), false);
  assert.equal(isSectionAllowedOnPage("pdp_buy_box", "products"), true);

  const pdpSections = getSectionsForPageType("products").map((s) => s.type);
  assert.ok(pdpSections.includes("pdp_gallery"));
  assert.ok(pdpSections.includes("pdp_reviews"));
});

test("default style tokens extend legacy color variables", () => {
  assert.equal(DEFAULT_STYLE_TOKENS.primary_color, "#0b5e56");
  assert.equal(DEFAULT_STYLE_TOKENS.radius, "md");
  assert.equal(DEFAULT_STYLE_TOKENS.header_style, "classic");
});
