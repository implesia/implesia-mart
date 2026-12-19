import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  buildSchedulerJobPatch,
  formatRunCounts,
  formatRunDuration,
  formatSchedulerJobTitle,
  hydrateSchedulerDraft,
  schedulerStatusMeta,
  validateExpiryPolicyForm,
} from "../lib/admin/scheduler-ui";
import type { ScheduledJobConfig } from "../lib/mart-api/admin-dropshipping";

const ROOT = process.cwd();

function readFile(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function sampleJob(overrides: Partial<ScheduledJobConfig> = {}): ScheduledJobConfig {
  return {
    job_name: "plan_expiry_reminders",
    title: "Plan Expiry Reminders & Order Hold",
    description: "Hourly plan expiry reminders",
    enabled: true,
    schedule_type: "interval",
    interval_minutes: 60,
    run_hour_dhaka: null,
    run_minute_dhaka: null,
    last_run_at: "2026-12-19T12:00:00Z",
    last_status: "success",
    updated_at: "2026-12-19T12:00:00Z",
    ...overrides,
  };
}

test("Phase 8B AC-4: buildSchedulerJobPatch sends strict backend field names (no 422 extra fields)", () => {
  const intervalJob = sampleJob({ schedule_type: "interval", interval_minutes: 60 });
  const intervalDraft = hydrateSchedulerDraft(intervalJob);
  intervalDraft.enabled = false;
  intervalDraft.interval_minutes = "30";
  const intervalPatch = buildSchedulerJobPatch(intervalJob, intervalDraft);
  assert.deepEqual(intervalPatch, { enabled: false, interval_minutes: 30 });
  assert.equal("daily_hour_dhaka" in intervalPatch, false);
  assert.equal("run_hour_dhaka" in intervalPatch, false);

  // Clamps interval to [5, 1440]
  assert.deepEqual(
    buildSchedulerJobPatch(intervalJob, { ...intervalDraft, interval_minutes: "1" }),
    { enabled: false, interval_minutes: 5 },
  );

  const dailyJob = sampleJob({
    job_name: "nightly_telegram_summary",
    schedule_type: "daily_dhaka",
    interval_minutes: null,
    run_hour_dhaka: 21,
    run_minute_dhaka: 15,
  });
  const dailyDraft = hydrateSchedulerDraft(dailyJob);
  assert.equal(dailyDraft.run_hour_dhaka, "21");
  assert.equal(dailyDraft.run_minute_dhaka, "15");
  const dailyPatch = buildSchedulerJobPatch(dailyJob, {
    ...dailyDraft,
    run_hour_dhaka: "22",
    run_minute_dhaka: "30",
  });
  assert.deepEqual(dailyPatch, {
    enabled: true,
    run_hour_dhaka: 22,
    run_minute_dhaka: 30,
  });
  assert.equal("daily_hour_dhaka" in dailyPatch, false);
  assert.equal("daily_minute_dhaka" in dailyPatch, false);
});

test("Phase 8B AC-4: status badge mapping covers all backend ScheduledJobStatus values", () => {
  assert.equal(schedulerStatusMeta("success").tone, "emerald");
  assert.equal(schedulerStatusMeta("error").tone, "rose");
  assert.equal(schedulerStatusMeta("skipped_lock").tone, "amber");
  assert.equal(schedulerStatusMeta("skipped_redis").tone, "amber");
  assert.equal(schedulerStatusMeta("running").tone, "sky");
  assert.equal(schedulerStatusMeta(null).label, "Never run");
});

test("Phase 8B AC-4: job titles, duration, counts, and expiry policy validation", () => {
  assert.equal(
    formatSchedulerJobTitle("premium_grace_sweep", undefined),
    "Premium Template Grace & Domain Sweep",
  );
  assert.equal(
    formatSchedulerJobTitle("custom_job_x", "Custom Title"),
    "Custom Title",
  );
  assert.equal(
    formatRunDuration("2026-12-19T12:00:00.000Z", "2026-12-19T12:00:01.500Z"),
    "1.5s",
  );
  assert.equal(formatRunCounts({ checked: 4, sent: 2 }), "checked=4, sent=2");
  assert.equal(formatRunCounts({}), "—");

  assert.equal(
    validateExpiryPolicyForm({
      expiryReminderDays: "7,3,1",
      pendingPartnerRemindHours: 24,
      pendingPartnerAutocancelHours: 48,
    }),
    null,
  );
  assert.ok(
    validateExpiryPolicyForm({
      expiryReminderDays: "abc",
      pendingPartnerRemindHours: 24,
      pendingPartnerAutocancelHours: 48,
    }),
  );
  assert.ok(
    validateExpiryPolicyForm({
      expiryReminderDays: "7,3,1",
      pendingPartnerRemindHours: 48,
      pendingPartnerAutocancelHours: 24,
    }),
  );
});

test("Phase 8B AC-4/AC-5 source guards: schedule_type, run_hour_dhaka, responsive mobile cards", () => {
  const page = readFile("app/admin/dropshipping/scheduler/page.tsx");
  assert.ok(page.includes("job.schedule_type"), "Must read backend schedule_type (not schedule_kind)");
  assert.ok(page.includes("buildSchedulerJobPatch"), "Must build strict PATCH payload");
  assert.ok(page.includes("md:hidden"), "Must render responsive mobile cards for Recent Job Runs");
  assert.ok(!page.includes("schedule_kind"), "Must not use broken schedule_kind field");
  assert.ok(!page.includes("daily_hour_dhaka"), "Must not use broken daily_hour_dhaka field");
});
