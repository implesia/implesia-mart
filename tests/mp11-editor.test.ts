import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

test("Phase 11: Material Symbols preload + display block + fixed 1em box eliminates FOUT", () => {
  const layoutSrc = fs.readFileSync(path.join(process.cwd(), "app/layout.tsx"), "utf8");
  const cssSrc = fs.readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
  assert.match(layoutSrc, /display:\s*"block"/);
  assert.match(layoutSrc, /preload:\s*true/);
  assert.match(cssSrc, /width:\s*1em;/);
  assert.match(cssSrc, /overflow:\s*hidden;/);
});

test("Phase 11: DropshipperShell does not re-fetch on every pathname navigation", () => {
  const shellSrc = fs.readFileSync(
    path.join(process.cwd(), "app/dropshipper/_components/dropshipper-shell.tsx"),
    "utf8",
  );
  assert.doesNotMatch(shellSrc, /\[authLoading, isApplyRoute, isAuthenticated, pathname/);
});

test("Phase 11: Customize editor pushes live postMessage updates and sends expected_updated_at", () => {
  const edSrc = fs.readFileSync(
    path.join(process.cwd(), "app/dropshipper/storefront/customize/page.tsx"),
    "utf8",
  );
  const frameSrc = fs.readFileSync(
    path.join(process.cwd(), "app/preview/store/[slug]/_components/live-preview-frame.tsx"),
    "utf8",
  );
  assert.match(edSrc, /IMPLESIA_DRAFT_PREVIEW_UPDATE/);
  assert.match(edSrc, /expected_updated_at/);
  assert.match(frameSrc, /IMPLESIA_DRAFT_PREVIEW_UPDATE/);
});
