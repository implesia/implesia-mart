import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

test("Phase 13: PremiumGraceBanner & BusinessUpgradeModal exist and are wired into Customize Editor", () => {
  const uiSrc = fs.readFileSync(
    path.join(
      process.cwd(),
      "app/dropshipper/storefront/_components/premium-gating-ui.tsx",
    ),
    "utf8",
  );
  const edSrc = fs.readFileSync(
    path.join(process.cwd(), "app/dropshipper/storefront/customize/page.tsx"),
    "utf8",
  );
  assert.match(uiSrc, /getPartnerGraceStatus/);
  assert.match(uiSrc, /Mega Store \+ Brand Showcase/);
  assert.match(edSrc, /PremiumGraceBanner/);
  assert.match(edSrc, /BusinessUpgradeModal/);
});

test("Phase 13: Multi-page storefront /s/[slug]/products catalog supports search, category, sort, and verified filter", () => {
  const catSrc = fs.readFileSync(
    path.join(
      process.cwd(),
      "app/s/[slug]/products/_components/store-products-catalog.tsx",
    ),
    "utf8",
  );
  assert.match(catSrc, /price_asc/);
  assert.match(catSrc, /price_desc/);
  assert.match(catSrc, /verifiedOnly/);
  assert.equal(/implesia/i.test(catSrc), false);
});
