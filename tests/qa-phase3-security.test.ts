import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { deriveRequestHost } from "../lib/dropshipper-storefront/custom-host";
import { resolveStoreNavHref, safeExternalSocialUrl } from "../lib/dropshipper-storefront/funnel";
import { buildCustomerRegisterPayload } from "../lib/mart-api/customer";
import { buildDropshipperApplyPayload } from "../lib/mart-api/dropshipper";

test("A-08: buildCustomerRegisterPayload and buildDropshipperApplyPayload include turnstile_token", () => {
  const regWithToken = buildCustomerRegisterPayload({
    fullName: "Test Buyer",
    phone: "01700000000",
    email: "buyer@example.com",
    password: "password123",
    turnstileToken: "ts-reg-token-123",
  });
  assert.equal(regWithToken.turnstile_token, "ts-reg-token-123");

  const regWithoutToken = buildCustomerRegisterPayload({
    fullName: "Test Buyer",
    phone: "01700000000",
    password: "password123",
  });
  assert.equal("turnstile_token" in regWithoutToken, false);

  const applyWithToken = buildDropshipperApplyPayload({
    shopName: "Test Shop",
    shopPhone: "01700000000",
    email: "login@example.com",
    payoutMethod: "bkash",
    payoutAccountNumber: "01700000000",
    turnstileToken: "ts-apply-token-456",
  });
  assert.equal(applyWithToken.turnstile_token, "ts-apply-token-456");

  const routeSrc = fs.readFileSync(
    path.join(process.cwd(), "app/api/customer/register/route.ts"),
    "utf8",
  );
  assert.match(routeSrc, /turnstile_token/);

  const regPageSrc = fs.readFileSync(
    path.join(process.cwd(), "app/(client)/register/page.tsx"),
    "utf8",
  );
  assert.match(regPageSrc, /readTurnstileSiteKey/);

  const regFormSrc = fs.readFileSync(
    path.join(process.cwd(), "app/(client)/register/_components/register-form.tsx"),
    "utf8",
  );
  assert.match(regFormSrc, /<StoreTurnstile/);

  const applyPageSrc = fs.readFileSync(
    path.join(process.cwd(), "app/dropshipper/apply/page.tsx"),
    "utf8",
  );
  assert.match(applyPageSrc, /readTurnstileSiteKey/);

  const applyFormSrc = fs.readFileSync(
    path.join(process.cwd(), "app/dropshipper/apply/_components/dropshipper-apply-form.tsx"),
    "utf8",
  );
  assert.match(applyFormSrc, /<StoreTurnstile/);
});

test("A-07: resolveStoreNavHref blocks javascript:, data:, vbscript:, and http:// schemes", () => {
  assert.equal(resolveStoreNavHref("my-shop", "javascript:alert(1)"), "/s/my-shop");
  assert.equal(resolveStoreNavHref("my-shop", "data:text/html,<script>x</script>"), "/s/my-shop");
  assert.equal(resolveStoreNavHref("my-shop", "vbscript:msgbox(1)"), "/s/my-shop");
  assert.equal(resolveStoreNavHref("my-shop", "http://evil.example"), "/s/my-shop");
  assert.equal(resolveStoreNavHref("my-shop", "#products"), "/s/my-shop#all-products");
  assert.equal(resolveStoreNavHref("my-shop", "https://example.com/offer"), "https://example.com/offer");
  assert.equal(resolveStoreNavHref("my-shop", "tel:+8801700000000"), "tel:+8801700000000");
  assert.equal(resolveStoreNavHref("my-shop", "mailto:hi@example.com"), "mailto:hi@example.com");
});

test("A-07: safeExternalSocialUrl rejects javascript: and bare non-URLs instead of prefixing https://", () => {
  assert.equal(safeExternalSocialUrl("javascript:alert(1)"), null);
  assert.equal(safeExternalSocialUrl("data:text/html,hi"), null);
  assert.equal(safeExternalSocialUrl("vbscript:alert(1)"), null);
  assert.equal(safeExternalSocialUrl("facebook.com/no-scheme"), null);
  assert.equal(safeExternalSocialUrl("https://facebook.com/myshop"), "https://facebook.com/myshop");
});

test("A-07: all three storefront templates wrap hero cta_href with resolveStoreNavHref", () => {
  const templates = [
    "app/s/[slug]/_components/templates/modern-tech.tsx",
    "app/s/[slug]/_components/templates/minimal-boutique.tsx",
    "app/s/[slug]/_components/templates/flash-deal.tsx",
  ];
  for (const rel of templates) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
    assert.match(src, /resolveStoreNavHref\(store\.slug,\s*store\.hero_config\.cta_href/);
  }
});

test("B-11: deriveRequestHost uses Host header only and ignores spoofed X-Forwarded-Host", () => {
  const headers = new Headers({
    host: "mart.implesia.com",
    "x-forwarded-host": "evil-tenant.example.com",
  });
  assert.equal(deriveRequestHost(headers), "mart.implesia.com");

  const proxySrc = fs.readFileSync(path.join(process.cwd(), "proxy.ts"), "utf8");
  assert.match(proxySrc, /deriveRequestHost\(request\.headers\)/);
  assert.doesNotMatch(proxySrc, /request\.headers\.get\("x-forwarded-host"\)/);
});

test("Support chat page does not auto-create conversation on mount", () => {
  const src = fs.readFileSync(
    path.join(process.cwd(), "app/dropshipper/messages/page.tsx"),
    "utf8",
  );
  assert.match(src, /listCustomerConversations/);
  const effectIdx = src.indexOf("useEffect(() => {");
  const handleSendIdx = src.indexOf("async function handleSend");
  const effectBody = src.slice(effectIdx, handleSendIdx);
  assert.doesNotMatch(effectBody, /createOrReuseCustomerConversation/);
});

test("Admin sign-out clears both admin and customer storefront cookies", () => {
  const src = fs.readFileSync(path.join(process.cwd(), "lib/auth/bff.ts"), "utf8");
  assert.match(src, /clearSessionCookies\(result\)/);
  assert.match(src, /clearCustomerCookies\(result\)/);
  assert.match(src, /implesia_cust_refresh/);
});

test("B-02: buildDropshipperApplyPayload forwards optional contact_email", () => {
  const payload = buildDropshipperApplyPayload({
    shopName: "Test Shop",
    shopPhone: "01700000000",
    email: "login@example.com",
    contactEmail: "biz@example.com",
    payoutMethod: "bkash",
    payoutAccountNumber: "01700000000",
  });
  assert.equal(payload.email, "login@example.com");
  assert.equal(payload.contact_email, "biz@example.com");
});
