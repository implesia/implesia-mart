import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { resolveDropshipperBackendPath } from "../lib/dropshipper/bff-allowlist";

test("Phase 9: BFF allowlist permits warranty-claims prefix", () => {
  assert.equal(
    resolveDropshipperBackendPath(["warranty-claims"]),
    "/api/v1/dropshipper/warranty-claims",
  );
  assert.equal(
    resolveDropshipperBackendPath(["warranty-claims", "abc", "forward"]),
    "/api/v1/dropshipper/warranty-claims/abc/forward",
  );
});

test("Phase 9: storefront warranty-claim page has noindex and zero Implesia branding", () => {
  const pageSrc = fs.readFileSync(
    path.join(process.cwd(), "app/s/[slug]/warranty-claim/page.tsx"),
    "utf8",
  );
  const viewSrc = fs.readFileSync(
    path.join(
      process.cwd(),
      "app/s/[slug]/warranty-claim/_components/store-warranty-claim-view.tsx",
    ),
    "utf8",
  );
  assert.match(pageSrc, /robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
  assert.equal(/implesia/i.test(viewSrc), false);
});
