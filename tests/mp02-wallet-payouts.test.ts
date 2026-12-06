import assert from "node:assert/strict";
import test from "node:test";

import { resolveDropshipperBackendPath } from "@/lib/dropshipper/bff-allowlist";
import { getDropshipperWalletStatementXlsxUrl } from "@/lib/mart-api/dropshipper";

test("dropshipper BFF allowlist permits Phase 2 wallet breakdown, statement XLSX, and payout cancel", () => {
  assert.equal(
    resolveDropshipperBackendPath(["wallet", "statement.xlsx"]),
    "/api/v1/dropshipper/wallet/statement.xlsx",
  );
  assert.equal(
    resolveDropshipperBackendPath(["wallet", "transactions", "abc-123", "order-breakdown"]),
    "/api/v1/dropshipper/wallet/transactions/abc-123/order-breakdown",
  );
  assert.equal(
    resolveDropshipperBackendPath(["payouts", "pay-1", "cancel"]),
    "/api/v1/dropshipper/payouts/pay-1/cancel",
  );
});

test("getDropshipperWalletStatementXlsxUrl encodes optional date range cleanly", () => {
  assert.equal(getDropshipperWalletStatementXlsxUrl(), "/api/dropshipper/wallet/statement.xlsx");
  assert.equal(
    getDropshipperWalletStatementXlsxUrl({ dateFrom: "2026-12-01", dateTo: "2026-12-31" }),
    "/api/dropshipper/wallet/statement.xlsx?date_from=2026-12-01&date_to=2026-12-31",
  );
});
