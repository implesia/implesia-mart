import assert from "node:assert/strict";
import test from "node:test";

import { DROPSHIPPING_SETTING_HELPERS } from "@/lib/mart-api/admin-dropship-automation";

const REQUIRED_SETTING_KEYS = [
  "enabled",
  "registrationFee",
  "newSellerMaxActiveOrders",
  "trustedDeliveryThreshold",
  "negativeWalletLimit",
  "payoutUnlockDays",
  "requireCodReconciled",
  "minWithdrawalAmount",
  "rtoChargeMode",
  "rtoFixedFee",
  "platformFeePercent",
  "packagingFeeFlat",
  "autoForwardEligibleMinDelivered",
  "autoForwardEligibleMaxRtoPercent",
  "autoSuspendEnabled",
  "autoSuspendMinOrders",
  "autoSuspendMaxRtoPercent",
  "newPartnerCallConfirmOrders",
];

test("DROPSHIPPING_SETTING_HELPERS provides both EN and BN helper text for every setting", () => {
  for (const key of REQUIRED_SETTING_KEYS) {
    const entry = DROPSHIPPING_SETTING_HELPERS[key];
    assert.ok(entry, `Missing helper text entry for setting: ${key}`);
    assert.ok(entry.en.trim().length >= 10, `EN helper text too short for ${key}`);
    assert.ok(entry.bn.trim().length >= 10, `BN helper text too short for ${key}`);
  }
});
