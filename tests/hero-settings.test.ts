import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_HERO_SETTINGS,
  HERO_BANNER_TEMPLATES,
  isSafeSlideHref,
  mapHeroSettings,
  parseHeroTemplate,
} from "../lib/mart-api/hero-settings.ts";

test("banner text from the CMS is used as plain trimmed text", () => {
  const settings = mapHeroSettings({
    template: "image_only",
    brand_name: "  <b>Shop</b> ",
    trust_line: "COD everywhere",
    previous_label: "Prev",
    next_label: "Next",
    cross_fade: false,
  });
  assert.equal(settings.template, "image_only");
  assert.equal(settings.brandName, "<b>Shop</b>");
  assert.equal(settings.trustLine, "COD everywhere");
  assert.equal(settings.previousLabel, "Prev");
  assert.equal(settings.nextLabel, "Next");
  assert.equal(settings.crossFade, false);
});

test("empty or missing banner text and template fall back to defaults", () => {
  const settings = mapHeroSettings({ brand_name: "   ", trust_line: "", template: "unknown" });
  assert.equal(settings.template, DEFAULT_HERO_SETTINGS.template);
  assert.equal(settings.template, "classic");
  assert.equal(settings.brandName, DEFAULT_HERO_SETTINGS.brandName);
  assert.equal(settings.trustLine, DEFAULT_HERO_SETTINGS.trustLine);
  assert.equal(settings.previousLabel, DEFAULT_HERO_SETTINGS.previousLabel);
  assert.equal(settings.crossFade, DEFAULT_HERO_SETTINGS.crossFade);
});

test("parseHeroTemplate recognizes supported templates and safely defaults unknown values", () => {
  assert.equal(parseHeroTemplate("classic"), "classic");
  assert.equal(parseHeroTemplate("image_only"), "image_only");
  assert.equal(parseHeroTemplate(""), "classic");
  assert.equal(parseHeroTemplate(null), "classic");
  assert.equal(parseHeroTemplate("split_v99"), "classic");
  assert.deepEqual(
    HERO_BANNER_TEMPLATES.map((t) => t.id),
    ["classic", "image_only"],
  );
});

test("isSafeSlideHref allows internal paths and http(s) URLs only", () => {
  assert.equal(isSafeSlideHref("/products/lamp"), true);
  assert.equal(isSafeSlideHref("https://mart.implesia.com/products"), true);
  assert.equal(isSafeSlideHref("http://localhost:3001/products"), true);
  assert.equal(isSafeSlideHref("javascript:alert(1)"), false);
  assert.equal(isSafeSlideHref("   "), false);
  assert.equal(isSafeSlideHref(undefined), false);
});
