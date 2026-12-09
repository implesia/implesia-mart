import assert from "node:assert/strict";
import test from "node:test";

import {
  PlanLimitApiError,
  isPlanLimitError,
  parsePlanLimitPayload,
} from "@/lib/mart-api/dropshipper-hybrid";
import { MartApiError } from "@/lib/mart-api/products";

test("parsePlanLimitPayload extracts standardized 403 plan_limit metadata", () => {
  const info = parsePlanLimitPayload({
    error: {
      code: "plan_limit",
      message: "Your Starter plan allows up to 5 external products.",
      message_bn: "আপনার Starter প্ল্যানে সর্বোচ্চ 5টি নিজস্ব প্রোডাক্ট যোগ করা যাবে।",
      required_plan: "growth",
      current_plan: "starter",
      limit: 5,
    },
  });
  assert.ok(info);
  assert.equal(info.code, "plan_limit");
  assert.equal(info.requiredPlan, "growth");
  assert.equal(info.currentPlan, "starter");
  assert.equal(info.limit, 5);
  assert.match(info.messageBn, /5টি/);

  const err = new PlanLimitApiError(info, 403);
  assert.equal(isPlanLimitError(err), true);
  assert.equal(err.status, 403);
  assert.equal(err.code, "plan_limit");
});

test("non plan_limit errors are not flagged as PlanLimitApiError", () => {
  assert.equal(
    parsePlanLimitPayload({
      error: { code: "validation_error", message: "Invalid price" },
    }),
    null,
  );
  assert.equal(isPlanLimitError(new MartApiError("Invalid price", { code: "validation_error" })), false);
  assert.equal(isPlanLimitError(new Error("Network error")), false);
});
