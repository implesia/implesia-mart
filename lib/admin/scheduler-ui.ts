import type {
  ScheduledJobConfig,
  ScheduledJobConfigPatch,
} from "@/lib/mart-api/admin-dropshipping";

export type SchedulerJobDraft = {
  enabled: boolean;
  interval_minutes: string;
  run_hour_dhaka: string;
  run_minute_dhaka: string;
};

const JOB_TITLE_FALLBACKS: Record<string, string> = {
  plan_expiry_reminders: "Plan Expiry Reminders & Order Hold",
  admin_expiry_digest: "Admin 7-Day Expiry Digest",
  pending_partner_orders: "Pending-Partner Order Reminders & Auto-Cancel",
  nightly_telegram_summary: "Nightly Telegram Operations Summary",
  wallet_ledger_reconciliation: "Wallet Ledger Reconciliation",
  premium_grace_sweep: "Premium Template Grace & Domain Sweep",
  custom_domain_sync: "Custom Domain Verification Sync",
};

export function formatSchedulerJobTitle(
  jobName: string,
  apiTitle?: string | null,
): string {
  const trimmed = (apiTitle ?? "").trim();
  if (trimmed) return trimmed;
  return (
    JOB_TITLE_FALLBACKS[jobName] ??
    jobName
      .split("_")
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

export function hydrateSchedulerDraft(job: ScheduledJobConfig): SchedulerJobDraft {
  return {
    enabled: Boolean(job.enabled),
    interval_minutes: job.interval_minutes != null ? String(job.interval_minutes) : "60",
    run_hour_dhaka: job.run_hour_dhaka != null ? String(job.run_hour_dhaka) : "21",
    run_minute_dhaka: job.run_minute_dhaka != null ? String(job.run_minute_dhaka) : "0",
  };
}

/**
 * Builds a strict PATCH payload matching backend `ScheduledJobConfigUpdate`
 * (`extra="forbid"`): interval jobs send `interval_minutes` (5..1440);
 * `daily_dhaka` jobs send `run_hour_dhaka` (0..23) and `run_minute_dhaka` (0..59).
 */
export function buildSchedulerJobPatch(
  job: Pick<ScheduledJobConfig, "schedule_type">,
  draft: SchedulerJobDraft,
): ScheduledJobConfigPatch {
  if (job.schedule_type === "interval") {
    const rawMin = Number(draft.interval_minutes);
    const interval = Number.isFinite(rawMin)
      ? Math.min(1440, Math.max(5, Math.round(rawMin)))
      : 60;
    return {
      enabled: draft.enabled,
      interval_minutes: interval,
    };
  }
  const rawHour = Number(draft.run_hour_dhaka);
  const rawMinute = Number(draft.run_minute_dhaka);
  return {
    enabled: draft.enabled,
    run_hour_dhaka: Number.isFinite(rawHour)
      ? Math.min(23, Math.max(0, Math.round(rawHour)))
      : 21,
    run_minute_dhaka: Number.isFinite(rawMinute)
      ? Math.min(59, Math.max(0, Math.round(rawMinute)))
      : 0,
  };
}

export type SchedulerStatusTone = "emerald" | "rose" | "amber" | "sky" | "slate";

export function schedulerStatusMeta(status: string | null | undefined): {
  label: string;
  tone: SchedulerStatusTone;
  bucket: "success" | "error" | "skipped" | "running" | "other";
} {
  switch (status) {
    case "success":
    case "succeeded":
      return { label: "Succeeded", tone: "emerald", bucket: "success" };
    case "error":
    case "failed":
      return { label: "Failed", tone: "rose", bucket: "error" };
    case "skipped_lock":
      return { label: "Skipped (Locked)", tone: "amber", bucket: "skipped" };
    case "skipped_redis":
      return { label: "Skipped (Redis Down)", tone: "amber", bucket: "skipped" };
    case "skipped":
      return { label: "Skipped", tone: "amber", bucket: "skipped" };
    case "running":
      return { label: "Running", tone: "sky", bucket: "running" };
    default:
      return { label: status || "Never run", tone: "slate", bucket: "other" };
  }
}

export function formatRunDuration(
  startedAt: string | null | undefined,
  finishedAt: string | null | undefined,
): string {
  if (!startedAt || !finishedAt) return "—";
  const start = Date.parse(startedAt);
  const end = Date.parse(finishedAt);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return "—";
  const ms = end - start;
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const mins = Math.floor(ms / 60_000);
  const secs = Math.round((ms % 60_000) / 1000);
  return `${mins}m ${secs}s`;
}

export function formatRunCounts(
  counts: Record<string, unknown> | null | undefined,
): string {
  if (!counts) return "—";
  const entries = Object.entries(counts);
  if (entries.length === 0) return "—";
  return entries.map(([k, v]) => `${k}=${String(v)}`).join(", ");
}

export function validateExpiryPolicyForm(input: {
  expiryReminderDays: string;
  pendingPartnerRemindHours: number;
  pendingPartnerAutocancelHours: number;
}): string | null {
  const parts = input.expiryReminderDays
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    return "Enter at least one reminder day (e.g. 7,3,1).";
  }
  for (const part of parts) {
    if (!/^\d+$/.test(part)) {
      return `Invalid reminder day "${part}". Use comma-separated integers between 1 and 60.`;
    }
    const n = Number(part);
    if (n < 1 || n > 60) {
      return `Reminder day "${part}" must be between 1 and 60.`;
    }
  }
  if (input.pendingPartnerAutocancelHours <= input.pendingPartnerRemindHours) {
    return "Pending-Partner Auto-Cancel hours must be greater than Reminder hours.";
  }
  return null;
}
