import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

test("Phase 12: Navigation editor has zero legacy placeholder hash links and includes Track Order & Warranty Claim", () => {
  const navSrc = fs.readFileSync(
    path.join(process.cwd(), "app/dropshipper/storefront/navigation/page.tsx"),
    "utf8",
  );
  assert.equal(/#(about|returns|privacy|faq)\b/i.test(navSrc), false);
  assert.match(navSrc, /\/order-status/);
  assert.match(navSrc, /\/warranty-claim/);
  assert.match(navSrc, /listBuilderLinkTargets/);
});

test("Phase 12: Contact page and custom /p/[pageSlug] route exist with zero Implesia branding", () => {
  const contactSrc = fs.readFileSync(
    path.join(process.cwd(), "app/s/[slug]/contact/_components/store-contact-view.tsx"),
    "utf8",
  );
  const customPageSrc = fs.readFileSync(
    path.join(process.cwd(), "app/s/[slug]/p/[pageSlug]/page.tsx"),
    "utf8",
  );
  assert.equal(/implesia/i.test(contactSrc), false);
  assert.match(contactSrc, /\/contact/);
  assert.match(customPageSrc, /StorefrontSectionRenderer/);
});
