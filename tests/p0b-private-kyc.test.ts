import assert from "node:assert/strict";
import test from "node:test";

import { bn, en } from "../lib/i18n/messages.ts";
import { phraseBn, phraseEn } from "../lib/i18n/phrases.ts";
import { mapAdminDropshipperPartner } from "../lib/mart-api/admin-dropshipping.ts";
import {
  buildDropshipperApplyPayload,
  mapDropshipperProfile,
  mapDropshipperUploadResponse,
} from "../lib/mart-api/dropshipper.ts";

test("mapDropshipperProfile uses private NID flags and exposes no public NID URLs", () => {
  const mapped = mapDropshipperProfile({
    id: "prof-1",
    user_id: "user-1",
    status: "pending",
    tier: "new",
    shop_slug: "private-shop",
    shop_name: "Private Shop",
    shop_phone: "01711000111",
    nid_number: "1234567890",
    has_nid_front: true,
    has_nid_back: false,
    has_legacy_unmigrated_nid: true,
    // Even if an unexpected legacy field were passed, it is never surfaced
    nid_front_url: "/media/dropshippers/leak.png",
    nid_back_url: "/media/dropshippers/leak-back.png",
    payout_method: "bkash",
    payout_account_number: "01711000111",
  });

  assert.equal(mapped.hasNidFront, true);
  assert.equal(mapped.hasNidBack, false);
  assert.equal(mapped.hasLegacyUnmigratedNid, true);
  assert.equal("nidFrontUrl" in mapped, false);
  assert.equal("nidBackUrl" in mapped, false);
});

test("mapAdminDropshipperPartner uses private NID flags and exposes no public NID URLs", () => {
  const mapped = mapAdminDropshipperPartner({
    id: "prof-2",
    user_id: "user-2",
    status: "approved",
    tier: "trusted",
    shop_slug: "admin-view-shop",
    shop_name: "Admin View Shop",
    shop_phone: "01722000222",
    nid_number: "9876543210",
    has_nid_front: true,
    has_nid_back: true,
    has_legacy_unmigrated_nid: false,
    nid_front_url: "/media/dropshippers/should-not-appear.png",
    payout_method: "nagad",
    payout_account_number: "01722000222",
  });

  assert.equal(mapped.hasNidFront, true);
  assert.equal(mapped.hasNidBack, true);
  assert.equal(mapped.hasLegacyUnmigratedNid, false);
  assert.equal("nidFrontUrl" in mapped, false);
  assert.equal("nidBackUrl" in mapped, false);
});

test("buildDropshipperApplyPayload sends opaque NID upload tokens and never public URLs", () => {
  const payload = buildDropshipperApplyPayload({
    shopName: "Token Shop",
    shopPhone: "01733000333",
    nidNumber: "1122334455",
    nidFrontToken: "opaque-front-token",
    nidBackToken: "opaque-back-token",
    payoutMethod: "bkash",
    payoutAccountNumber: "01733000333",
  });

  assert.equal(payload.nid_front_token, "opaque-front-token");
  assert.equal(payload.nid_back_token, "opaque-back-token");
  assert.equal("nid_front_url" in payload, false);
  assert.equal("nid_back_url" in payload, false);
});

test("mapDropshipperUploadResponse preserves signed previewUrl for private NIDs", () => {
  const signedUrl = "https://r2-private.example/kyc/u1/nid_front/abc.png?X-Amz-Expires=300";
  const nidRes = mapDropshipperUploadResponse({
    field: "nid_front",
    url: null,
    upload_token: "tok_123",
    preview_url: signedUrl,
    expires_at: "2026-12-01T12:00:00Z",
  });

  assert.equal(nidRes.url, null);
  assert.equal(nidRes.uploadToken, "tok_123");
  assert.equal(nidRes.previewUrl, signedUrl);
  assert.equal(nidRes.expiresAt, "2026-12-01T12:00:00Z");

  const logoRes = mapDropshipperUploadResponse({
    field: "shop_logo",
    url: "/media/dropshippers/logo.png",
    upload_token: null,
    preview_url: "/media/dropshippers/logo.png",
    expires_at: null,
  });

  assert.equal(logoRes.url, "/media/dropshippers/logo.png");
  assert.equal(logoRes.uploadToken, null);
  assert.ok(logoRes.previewUrl.endsWith("/media/dropshippers/logo.png"));
});

test("private KYC error codes and phrases exist in both EN and BN dictionaries", () => {
  const errorCodes = [
    "kyc_storage_not_configured",
    "nid_upload_not_allowed",
    "invalid_kyc_file_type",
    "kyc_file_too_large",
    "invalid_kyc_token",
    "kyc_link_expired",
  ] as const;

  for (const code of errorCodes) {
    assert.ok(en.errors[code]?.length > 0, `Missing en.errors.${code}`);
    assert.ok(bn.errors[code]?.length > 0, `Missing bn.errors.${code}`);
    assert.notEqual(en.errors[code], bn.errors[code], `Expected Bangla translation for ${code}`);
  }

  const phrases = [
    "Refresh links",
    "Loading private KYC links…",
    "Legacy NID files are awaiting migration to private storage and are hidden from public URLs.",
  ];
  for (const key of phrases) {
    assert.equal(phraseEn[key], key);
    assert.ok(phraseBn[key]?.length > 0 && phraseBn[key] !== key);
  }
});
