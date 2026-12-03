import assert from "node:assert/strict";
import test from "node:test";

import { resolveDropshipperBackendPath } from "../lib/dropshipper/bff-allowlist.ts";

test("partner notification preferences and onboarding are forwarded to the Mart API", () => {
  assert.equal(
    resolveDropshipperBackendPath(["notification-preferences"]),
    "/api/v1/dropshipper/notification-preferences",
  );
  assert.equal(
    resolveDropshipperBackendPath(["onboarding"]),
    "/api/v1/dropshipper/onboarding",
  );
  assert.equal(
    resolveDropshipperBackendPath(["onboarding", "dismiss"]),
    "/api/v1/dropshipper/onboarding/dismiss",
  );
  assert.equal(
    resolveDropshipperBackendPath(["onboarding", "mark-shared"]),
    "/api/v1/dropshipper/onboarding/mark-shared",
  );
});

test("existing dropshipper prefixes still resolve and unknown prefixes stay blocked", () => {
  assert.equal(
    resolveDropshipperBackendPath(["catalog", "bulk-add"]),
    "/api/v1/dropshipper/catalog/bulk-add",
  );
  assert.equal(
    resolveDropshipperBackendPath(["billing", "history"]),
    "/api/v1/dropshipper/billing/history",
  );
  assert.equal(
    resolveDropshipperBackendPath(["wallet", "payout-account-change"]),
    "/api/v1/dropshipper/wallet/payout-account-change",
  );
  assert.equal(resolveDropshipperBackendPath(["admin"]), null);
  assert.equal(resolveDropshipperBackendPath(undefined), null);
  assert.equal(resolveDropshipperBackendPath([]), null);
  assert.equal(resolveDropshipperBackendPath(["onboarding", "..", "me"]), null);
  assert.equal(resolveDropshipperBackendPath(["."]), null);
});
