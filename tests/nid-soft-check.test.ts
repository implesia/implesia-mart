import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { mapAdminDropshipperPartner } from "../lib/mart-api/admin-dropshipping.ts";
import { buildDropshipperApplyPayload } from "../lib/mart-api/dropshipper.ts";
import {
  NID_CHECK_DETAIL_KEYS,
  NID_CLEAR_PHOTO_BN,
  NID_CLEAR_PHOTO_EN,
  NID_IMAGE_ACCEPT,
  NID_IMAGE_MAX_BYTES,
  NID_OCR_ENGINE,
  NID_OCR_LANGS,
  buildNidCheckSubmission,
  capNidCheckStrings,
  convertBanglaDigits,
  emptyNidOcrCapture,
  extractNidDigitRuns,
  findNidKeywords,
  formatNidCheckedAt,
  nidCheckBadgeModel,
  nidCheckStatusFromMatches,
  nidDigits,
  nidNumbersMatch,
  normalizeNidOcrText,
  parseNidCheckDetails,
  parseNidCheckStatus,
  validateNidImageFile,
  validateTypedNid,
  withNidOcrSide,
  type NidOcrCapture,
} from "../lib/dropshipper/nid-check.ts";

const CHECKED_AT = "2026-12-13T12:00:00.000Z";

function capture(text: string, confidence: number | null = 90): NidOcrCapture {
  return withNidOcrSide(emptyNidOcrCapture(), "front", { text, confidence, ok: true }, CHECKED_AT);
}

test("normalizeNidOcrText maps Bangla digits and collapses whitespace", () => {
  assert.equal(convertBanglaDigits("১২৩৪৫৬৭৮৯০"), "1234567890");
  assert.equal(normalizeNidOcrText("  National \n  ID  ১২৩  "), "national id 123");
  assert.equal(normalizeNidOcrText("People’s Republic"), "people's republic");
});

test("findNidKeywords matches English and Bangla phrases and tolerates spacing", () => {
  const text = [
    "National  ID",
    "NID No: 123",
    "Date of\nBirth",
    "Government of the People's Republic of Bangladesh",
    "জাতীয়   পরিচয়পত্র",
    "গণপ্রজাতন্ত্রীবাংলাদেশসরকার",
  ].join("\n");
  const found = findNidKeywords(text);
  assert.deepEqual(found, [
    "National ID",
    "NID No",
    "NID",
    "Date of Birth",
    "জাতীয় পরিচয়পত্র",
    "Government of the People's Republic of Bangladesh",
    "গণপ্রজাতন্ত্রী বাংলাদেশ সরকার",
  ]);
  assert.deepEqual(findNidKeywords("NationalID card"), ["National ID"]);
  assert.deepEqual(findNidKeywords("candidate midnight valid"), []);
});

test("extractNidDigitRuns keeps 10, 13, and 17 digit numbers and ignores inner spaces and dashes", () => {
  const runs = extractNidDigitRuns(
    "phone 01712345678 NID 1234 5678 90 and 1234-5678-9012-3 plus 12345678901234567",
  );
  assert.deepEqual(runs, ["1234567890", "1234567890123", "12345678901234567"]);
  assert.deepEqual(extractNidDigitRuns("NID ১২৩৪-৫৬৭৮-৯০"), ["1234567890"]);
  assert.deepEqual(extractNidDigitRuns("123456789"), []);
  assert.deepEqual(extractNidDigitRuns("123456789012"), []);
});

test("nidNumbersMatch compares Bangla or dashed typed NID to extracted runs", () => {
  const extracted = ["1234567890", "1234567890123"];
  assert.equal(nidNumbersMatch(extracted, "1234 5678 90"), true);
  assert.equal(nidNumbersMatch(extracted, "১২৩৪৫৬৭৮৯০১২৩"), true);
  assert.equal(nidNumbersMatch(extracted, "12345678901234567"), false);
  assert.equal(nidNumbersMatch(extracted, ""), false);
  assert.equal(nidDigits("১২৩৪-৫৬"), "123456");
});

test("nidCheckStatusFromMatches passes only when both checks pass", () => {
  assert.equal(nidCheckStatusFromMatches(true, true), "passed");
  assert.equal(nidCheckStatusFromMatches(true, false), "needs_review");
  assert.equal(nidCheckStatusFromMatches(false, true), "needs_review");
  assert.equal(nidCheckStatusFromMatches(false, false), "needs_review");
});

test("buildNidCheckSubmission uses the exact payload keys, caps, and engine", () => {
  const longItems = Array.from({ length: 25 }, (_, index) => `k${index}`.padEnd(10, "x"));
  longItems.push("y".repeat(65));
  assert.equal(capNidCheckStrings(longItems).length, 20);
  assert.equal(capNidCheckStrings(longItems).some((item) => item.length > 64), false);

  const manyNumbers = Array.from({ length: 25 }, (_, index) => `${String(index).padStart(2, "0")}34567890`).join(" ");
  const submission = buildNidCheckSubmission(
    withNidOcrSide(
      capture(`National ID\n${manyNumbers}\n1234567890`, 150.129),
      "back",
      { text: "NID", confidence: 80, ok: true },
      CHECKED_AT,
    ),
    "1234-567890",
  );
  assert.ok(submission);
  assert.equal(submission.status, "passed");
  assert.deepEqual(Object.keys(submission.details), [...NID_CHECK_DETAIL_KEYS]);
  assert.equal(submission.details.keywords_found.includes("National ID"), true);
  assert.equal(submission.details.keyword_match, true);
  assert.equal(submission.details.number_match, true);
  assert.equal(submission.details.extracted_numbers.length, 20);
  assert.equal(submission.details.extracted_numbers[0], "0034567890");
  assert.equal(submission.details.typed_nid_length, 10);
  assert.equal(submission.details.engine, NID_OCR_ENGINE);
  assert.equal(submission.details.langs, NID_OCR_LANGS);
  assert.equal(submission.details.confidence, 90);
  assert.equal(submission.details.checked_at, CHECKED_AT);
  assert.equal("error" in submission.details, false);
});

test("a failed keyword or number match is needs_review, and OCR that never ran is omitted", () => {
  const missed = buildNidCheckSubmission(capture("hello shop photo", null), "1234567890");
  assert.ok(missed);
  assert.equal(missed.status, "needs_review");
  assert.equal(missed.details.keyword_match, false);
  assert.equal(missed.details.number_match, false);
  assert.equal(missed.details.confidence, null);

  const keywordOnly = buildNidCheckSubmission(capture("National ID card", 10), "1234567890");
  assert.equal(keywordOnly?.status, "needs_review");
  assert.equal(keywordOnly?.details.keyword_match, true);
  assert.equal(keywordOnly?.details.number_match, false);

  assert.equal(buildNidCheckSubmission(emptyNidOcrCapture(), "1234567890"), null);
});

test("validateNidImageFile allows jpeg, png, and webp up to 5 MB", () => {
  assert.equal(NID_IMAGE_ACCEPT, "image/jpeg,image/png,image/webp");
  assert.equal(validateNidImageFile({ type: "image/jpeg", size: NID_IMAGE_MAX_BYTES }), null);
  assert.equal(validateNidImageFile({ type: "image/png", size: 10 }), null);
  assert.equal(validateNidImageFile({ type: "image/webp", size: 10 }), null);
  assert.equal(validateNidImageFile({ type: "image/gif", size: 10 }), "invalid_kyc_file_type");
  assert.equal(validateNidImageFile({ type: "", size: 10 }), "invalid_kyc_file_type");
  assert.equal(validateNidImageFile({ type: "image/jpeg", size: 0 }), "invalid_kyc_file_type");
  assert.equal(
    validateNidImageFile({ type: "image/jpeg", size: NID_IMAGE_MAX_BYTES + 1 }),
    "kyc_file_too_large",
  );
});

test("validateTypedNid allows blank and only 10, 13, or 17 digits", () => {
  assert.equal(validateTypedNid(""), null);
  assert.equal(validateTypedNid("   "), null);
  assert.equal(validateTypedNid("1234567890"), null);
  assert.equal(validateTypedNid("1234567890123"), null);
  assert.equal(validateTypedNid("12345678901234567"), null);
  assert.equal(validateTypedNid("123456789"), "invalid_nid_number");
  assert.equal(validateTypedNid("12345678901"), "invalid_nid_number");
  assert.equal(validateTypedNid("1234abcd90"), "invalid_nid_number");
  assert.equal(validateTypedNid("123456789012345678"), "invalid_nid_number");
});

test("apply payload includes the check only after OCR and does not add extra detail keys", () => {
  const base = {
    shopName: "Token Shop",
    shopPhone: "01733000333",
    payoutMethod: "bkash" as const,
    payoutAccountNumber: "01733000333",
  };
  const omitted = buildDropshipperApplyPayload(base);
  assert.equal("nid_check_status" in omitted, false);
  assert.equal("nid_check_details" in omitted, false);

  const submission = buildNidCheckSubmission(capture("NID 1234567890", 86.5), "1234567890");
  assert.ok(submission);
  const sent = buildDropshipperApplyPayload({ ...base, nidNumber: "1234567890", nidCheck: submission });
  assert.equal(sent.nid_check_status, "passed");
  assert.deepEqual(Object.keys(sent.nid_check_details as object), [...NID_CHECK_DETAIL_KEYS]);
});

test("admin partner mapping reads passed, needs_review, and null NID checks", () => {
  const passed = mapAdminDropshipperPartner({
    id: "p1",
    shop_name: "Shop",
    shop_phone: "017",
    nid_check_status: "passed",
    nid_check_details: {
      keywords_found: ["NID"],
      keyword_match: true,
      number_match: true,
      extracted_numbers: ["1234567890"],
      typed_nid_length: 10,
      engine: "tesseract.js",
      langs: "eng+ben",
      confidence: 86.5,
      checked_at: CHECKED_AT,
    },
  });
  assert.equal(passed.nidCheckStatus, "passed");
  assert.deepEqual(passed.nidCheckDetails?.keywordsFound, ["NID"]);
  assert.equal(passed.nidCheckDetails?.numberMatch, true);
  assert.equal(passed.nidCheckDetails?.confidence, 86.5);

  const review = mapAdminDropshipperPartner({
    id: "p2",
    nid_check_status: "needs_review",
    nid_check_details: { keyword_match: false, number_match: false, confidence: null },
  });
  assert.equal(review.nidCheckStatus, "needs_review");
  assert.equal(review.nidCheckDetails?.confidence, null);

  const legacy = mapAdminDropshipperPartner({ id: "p3" });
  assert.equal(legacy.nidCheckStatus, null);
  assert.equal(legacy.nidCheckDetails, null);
  assert.equal(parseNidCheckStatus("spoofed"), null);
  assert.equal(parseNidCheckDetails(null), null);
});

test("NID check badge model covers passed, needs review, and not checked", () => {
  const details = parseNidCheckDetails({
    keywords_found: ["National ID", "NID"],
    keyword_match: true,
    number_match: false,
    extracted_numbers: ["1234567890"],
    typed_nid_length: 10,
    engine: "tesseract.js",
    langs: "eng+ben",
    confidence: 86.5,
    checked_at: CHECKED_AT,
  });
  assert.ok(details);

  const passed = nidCheckBadgeModel("passed", details, "en");
  assert.equal(passed.label, "NID check passed");
  assert.equal(passed.tone, "passed");
  assert.match(passed.badgeClass, /emerald/);
  assert.equal(passed.lines.map((line) => line.label).join("|"), "Keywords found|Number match|Confidence|Checked at");
  assert.match(passed.lines[0]?.value ?? "", /National ID/);
  assert.equal(passed.lines[1]?.value, "No");
  assert.equal(passed.lines[2]?.value, "86.5");
  assert.match(formatNidCheckedAt(CHECKED_AT), /18:00/);
  assert.match(passed.lines[3]?.value ?? "", /18:00/);

  const review = nidCheckBadgeModel("needs_review", details, "en");
  assert.equal(review.label, "NID needs review");
  assert.equal(review.tone, "needs_review");
  assert.match(review.badgeClass, /amber/);

  const missing = nidCheckBadgeModel(null, null, "en");
  assert.equal(missing.label, "Not checked");
  assert.equal(missing.tone, "unchecked");
  assert.match(missing.badgeClass, /slate/);
  assert.deepEqual(missing.lines, []);

  const bangla = nidCheckBadgeModel("passed", details, "bn");
  assert.equal(bangla.label, "NID যাচাই পাস");
  assert.equal(bangla.lines[1]?.value, "না");
  assert.notEqual(NID_CLEAR_PHOTO_BN, NID_CLEAR_PHOTO_EN);
});

test("Tesseract.js is dynamic-imported and the partner page mounts the badge", () => {
  const ocr = fs.readFileSync(path.join(process.cwd(), "lib/dropshipper/nid-ocr.ts"), "utf8");
  assert.match(ocr, /import\("tesseract\.js"\)/);
  assert.doesNotMatch(ocr, /^import\s+.+from\s+"tesseract\.js"/m);
  assert.doesNotMatch(ocr, /langPath\s*:/);
  assert.match(ocr, /NID_OCR_LANGS/);

  const applyPage = fs.readFileSync(path.join(process.cwd(), "app/dropshipper/apply/page.tsx"), "utf8");
  assert.match(applyPage, /readTurnstileSiteKey/);
  assert.doesNotMatch(applyPage, /recognizeNidImage/);

  const apply = fs.readFileSync(
    path.join(process.cwd(), "app/dropshipper/apply/_components/dropshipper-apply-form.tsx"),
    "utf8",
  );
  assert.match(apply, /recognizeNidImage/);
  assert.match(apply, /NID_IMAGE_ACCEPT/);
  assert.match(apply, /NID_CLEAR_PHOTO_BN/);
  assert.match(apply, /NID_CLEAR_PHOTO_EN/);
  assert.match(apply, /nidCheck:/);

  const detail = fs.readFileSync(
    path.join(process.cwd(), "app/admin/dropshipping/partners/[id]/page.tsx"),
    "utf8",
  );
  assert.match(detail, /AdminNidCheckBadge/);
  assert.match(detail, /partner\.nidCheckStatus/);
  assert.match(detail, /partner\.nidCheckDetails/);

  const badge = fs.readFileSync(
    path.join(process.cwd(), "app/admin/dropshipping/partners/_components/admin-nid-check-badge.tsx"),
    "utf8",
  );
  assert.match(badge, /nidCheckBadgeModel/);
  assert.match(badge, /<details/);
});
