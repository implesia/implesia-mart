import assert from "node:assert/strict";
import test from "node:test";

import { bn, en } from "../lib/i18n/messages.ts";
import {
  cookiesForSwitch,
  defaultLocale,
  formatMoney,
  resolveLocale,
} from "../lib/i18n/locale.ts";
import { phraseBn, phraseEn } from "../lib/i18n/phrases.ts";
import { flattenKeys, phrase, translate } from "../lib/i18n/translate.ts";

test("bn and en dictionaries have the same keys", () => {
  const english = flattenKeys(en).sort();
  const bangla = flattenKeys(bn).sort();
  assert.deepEqual(bangla, english);
  assert.deepEqual(Object.keys(phraseBn).sort(), Object.keys(phraseEn).sort());
  assert.equal(phrase("en", "Cancel"), "Cancel");
  assert.notEqual(phrase("bn", "Cancel"), "Cancel");
  assert.equal(phrase("bn", "Cancel").includes("বাতিল") || phrase("bn", "Cancel").length > 0, true);
});

test("each surface has its default language", () => {
  assert.equal(defaultLocale("portal"), "bn");
  assert.equal(defaultLocale("auth"), "bn");
  assert.equal(defaultLocale("admin"), "en");
  assert.equal(resolveLocale("portal", null), "bn");
  assert.equal(resolveLocale("admin", null), "en");
  assert.equal(resolveLocale("auth", null), "bn");
  assert.equal(resolveLocale("auth", "en"), "en");
  assert.equal(resolveLocale("admin", "bn"), "bn");
});

test("the language switch persists on the surface cookie and the last-choice cookie", () => {
  assert.deepEqual(cookiesForSwitch("portal", "en"), [
    { name: "im_lang_portal", value: "en" },
    { name: "im_lang", value: "en" },
  ]);
  assert.deepEqual(cookiesForSwitch("admin", "bn"), [
    { name: "im_lang_admin", value: "bn" },
    { name: "im_lang", value: "bn" },
  ]);
  assert.deepEqual(cookiesForSwitch("auth", "bn"), [{ name: "im_lang", value: "bn" }]);
});

test("a missing key falls back to English and warns outside production", () => {
  const warnings: unknown[][] = [];
  const original = console.warn;
  console.warn = (...args: unknown[]) => {
    warnings.push(args);
  };
  try {
    assert.equal(translate("bn", "nav.Missing Label"), "Missing Label");
    assert.equal(warnings.length > 0, true);
    assert.match(String(warnings[0]?.[0]), /missing bn key/);
  } finally {
    console.warn = original;
  }
});

test("money keeps Western digits and the taka sign", () => {
  assert.equal(formatMoney(1070), "৳1,070");
});
