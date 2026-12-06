import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

test("Phase 10: section-renderer supports slider, full_bleed, density, heading font, and verified/warranty slots", () => {
  const src = fs.readFileSync(
    path.join(process.cwd(), "app/s/[slug]/_components/section-renderer.tsx"),
    "utf8",
  );
  assert.match(src, /sec\.variant === "slider"/);
  assert.match(src, /sec\.variant === "full_bleed"/);
  assert.match(src, /tokens\?\.font_heading === "playfair"/);
  assert.match(src, /tokens\?\.density === "spacious"/);
  assert.match(src, /product\.is_verified/);
  assert.match(src, /product\.warranty_summary/);
});

test("Phase 10: builder-api exposes resetBuilderDefaults and getTemplateDemoPreview", () => {
  const apiSrc = fs.readFileSync(
    path.join(process.cwd(), "lib/storefront-engine/builder-api.ts"),
    "utf8",
  );
  assert.match(apiSrc, /export function resetBuilderDefaults/);
  assert.match(apiSrc, /export function getTemplateDemoPreview/);
  assert.match(apiSrc, /builder\/reset-defaults/);
});
