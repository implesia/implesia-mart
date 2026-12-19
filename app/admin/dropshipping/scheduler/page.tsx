"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock, Play, RefreshCw, Save, ShieldAlert } from "lucide-react";

import {
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
import {
  buildSchedulerJobPatch,
  formatRunCounts,
  formatRunDuration,
  formatSchedulerJobTitle,
  hydrateSchedulerDraft,
  schedulerStatusMeta,
  validateExpiryPolicyForm,
  type SchedulerJobDraft,
  type SchedulerStatusTone,
} from "@/lib/admin/scheduler-ui";
import { useI18n } from "@/lib/i18n/provider";
import {
  getAdminDropshippingSettings,
  getAdminSchedulerJobs,
  triggerAdminSchedulerJob,
  updateAdminDropshippingSettings,
  updateAdminSchedulerJob,
  type DropshippingSettings,
  type ScheduledJobConfig,
  type ScheduledJobRun,
  type SubscriptionExpiryPolicy,
} from "@/lib/mart-api/admin-dropshipping";
import { cn } from "@/lib/utils";

function formatDhaka(iso: string | null | undefined): string {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(dt);
}

function toneBadgeClass(tone: SchedulerStatusTone): string {
  switch (tone) {
    case "emerald":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "rose":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "amber":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "sky":
      return "bg-sky-50 text-sky-700 border-sky-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

type RunFilter = "all" | "success" | "error" | "skipped";

export default function AdminDropshippingSchedulerPage() {
  const { tx } = useI18n();
  const { canRead, canWrite } = useAdminPermissions("dropshipping");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ tone: "emerald" | "amber" | "rose"; text: string } | null>(
    null,
  );

  const [settings, setSettings] = useState<DropshippingSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const [jobs, setJobs] = useState<ScheduledJobConfig[]>([]);
  const [runs, setRuns] = useState<ScheduledJobRun[]>([]);
  const [drafts, setDrafts] = useState<Record<string, SchedulerJobDraft>>({});
  const [savingJob, setSavingJob] = useState<string | null>(null);
  const [runningJob, setRunningJob] = useState<string | null>(null);
  const [runFilter, setRunFilter] = useState<RunFilter>("all");

  const hydrateDrafts = useCallback((list: ScheduledJobConfig[]) => {
    const next: Record<string, SchedulerJobDraft> = {};
    for (const j of list) {
      next[j.job_name] = hydrateSchedulerDraft(j);
    }
    setDrafts(next);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [settingsRes, schedRes] = await Promise.all([
        getAdminDropshippingSettings(),
        getAdminSchedulerJobs(50),
      ]);
      setSettings(settingsRes);
      setJobs(schedRes.jobs);
      setRuns(schedRes.recent_runs);
      hydrateDrafts(schedRes.jobs);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load scheduler data.");
    } finally {
      setLoading(false);
    }
  }, [hydrateDrafts]);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    async function fetchInitial() {
      try {
        const [settingsRes, schedRes] = await Promise.all([
          getAdminDropshippingSettings(),
          getAdminSchedulerJobs(50),
        ]);
        if (!active) return;
        setSettings(settingsRes);
        setJobs(schedRes.jobs);
        setRuns(schedRes.recent_runs);
        hydrateDrafts(schedRes.jobs);
        setError("");
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load scheduler data.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void fetchInitial();
    return () => {
      active = false;
    };
  }, [canRead, hydrateDrafts]);

  function flashNotice(text: string, tone: "emerald" | "amber" | "rose" = "emerald") {
    setNotice({ tone, text });
  }

  async function handleSavePolicy(e: React.FormEvent) {
    e.preventDefault();
    if (!settings || !canWrite) return;
    const validationErr = validateExpiryPolicyForm({
      expiryReminderDays: settings.expiryReminderDays,
      pendingPartnerRemindHours: settings.pendingPartnerRemindHours,
      pendingPartnerAutocancelHours: settings.pendingPartnerAutocancelHours,
    });
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setSavingSettings(true);
    setError("");
    try {
      const updated = await updateAdminDropshippingSettings({
        subscriptionExpiryPolicy: settings.subscriptionExpiryPolicy,
        subscriptionGraceDays: settings.subscriptionGraceDays,
        expiryReminderDays: settings.expiryReminderDays.trim(),
        pendingPartnerRemindHours: settings.pendingPartnerRemindHours,
        pendingPartnerAutocancelHours: settings.pendingPartnerAutocancelHours,
        launchFreeMode: settings.launchFreeMode,
      });
      setSettings(updated);
      flashNotice(tx("Expiry policy and timeout rules saved."), "emerald");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save expiry policy.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveJob(job: ScheduledJobConfig) {
    if (!canWrite) return;
    const draft = drafts[job.job_name];
    if (!draft) return;
    setSavingJob(job.job_name);
    setError("");
    try {
      const patch = buildSchedulerJobPatch(job, draft);
      const updated = await updateAdminSchedulerJob(job.job_name, patch);
      setJobs((prev) => prev.map((x) => (x.job_name === updated.job_name ? updated : x)));
      setDrafts((prev) => ({
        ...prev,
        [updated.job_name]: hydrateSchedulerDraft(updated),
      }));
      const title = formatSchedulerJobTitle(updated.job_name, updated.title);
      flashNotice(`${tx("Saved schedule for")} ${title}.`, "emerald");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update job.");
    } finally {
      setSavingJob(null);
    }
  }

  async function handleRunNow(job: ScheduledJobConfig) {
    if (!canWrite) return;
    setRunningJob(job.job_name);
    setError("");
    try {
      const run = await triggerAdminSchedulerJob(job.job_name);
      const title = formatSchedulerJobTitle(job.job_name, job.title);
      const meta = schedulerStatusMeta(run.status);
      const detail = run.error_summary
        ? ` — ${run.error_summary}`
        : Object.keys(run.counts ?? {}).length > 0
          ? ` (${formatRunCounts(run.counts)})`
          : "";
      const tone =
        meta.bucket === "error" ? "rose" : meta.bucket === "skipped" ? "amber" : "emerald";
      flashNotice(`${title}: ${meta.label}${detail}`, tone);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run job.");
    } finally {
      setRunningJob(null);
    }
  }

  const metrics = useMemo(() => {
    const enabledCount = jobs.filter((j) => j.enabled).length;
    const failedJobs = jobs.filter(
      (j) => schedulerStatusMeta(j.last_status).bucket === "error",
    ).length;
    const failedRuns = runs.filter((r) => schedulerStatusMeta(r.status).bucket === "error").length;
    return {
      totalJobs: jobs.length,
      enabledCount,
      failedJobs,
      recentRuns: runs.length,
      failedRuns,
    };
  }, [jobs, runs]);

  const filteredRuns = useMemo(() => {
    if (runFilter === "all") return runs;
    return runs.filter((r) => schedulerStatusMeta(r.status).bucket === runFilter);
  }, [runs, runFilter]);

  if (!canRead) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        {tx("You do not have permission to view dropshipping scheduler settings.")}
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-5 pb-10">
      <AdminPageHeader
        title={tx("Scheduler & Plan Expiry")}
        description={tx(
          "Manage background jobs (Asia/Dhaka), subscription expiry policy, awaiting-partner auto-cancel, and nightly Telegram summary.",
        )}
        action={
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className={cn(adminButtonClass.secondary, "inline-flex items-center gap-1.5")}
          >
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
            {tx("Refresh")}
          </button>
        }
      />

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? (
        <div
          role="status"
          className={cn(
            "rounded-xl border px-4 py-3 text-sm font-medium",
            notice.tone === "rose"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : notice.tone === "amber"
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800",
          )}
        >
          {notice.text}
        </div>
      ) : null}

      {/* Summary KPI Strip */}
      {!loading && jobs.length > 0 ? (
        <section
          aria-label={tx("Scheduler summary")}
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("Registered Jobs")}
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-slate-900">
              {metrics.totalJobs}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {metrics.enabledCount} {tx("enabled")}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("Disabled Jobs")}
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-slate-900">
              {metrics.totalJobs - metrics.enabledCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">{tx("Paused from auto-tick")}</p>
          </div>
          <div
            className={cn(
              "rounded-xl border p-3.5 shadow-xs",
              metrics.failedJobs > 0
                ? "border-rose-200 bg-rose-50/50"
                : "border-slate-200 bg-white",
            )}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("Jobs with Last Error")}
            </p>
            <p
              className={cn(
                "mt-1 text-2xl font-black tabular-nums",
                metrics.failedJobs > 0 ? "text-rose-700" : "text-emerald-700",
              )}
            >
              {metrics.failedJobs}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">{tx("Health status")}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {tx("Recent Runs Logged")}
            </p>
            <p className="mt-1 text-2xl font-black tabular-nums text-slate-900">
              {metrics.recentRuns}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {metrics.failedRuns} {tx("failed")}
            </p>
          </div>
        </section>
      ) : null}

      {loading && !settings ? (
        <div className="flex h-44 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" />
        </div>
      ) : null}

      {/* Section 1: Expiry Policy & Timeout Rules */}
      {settings ? (
        <form
          onSubmit={handleSavePolicy}
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {tx("Expiry Policy & Order Timeouts")}
              </h2>
              <p className="text-xs text-slate-500">
                {tx(
                  "Choose what happens after a partner's grace period ends and when unconfirmed partner orders auto-cancel.",
                )}
              </p>
            </div>
            {canWrite ? (
              <button
                type="submit"
                disabled={savingSettings}
                className={cn(adminButtonClass.primary, "inline-flex items-center gap-1.5")}
              >
                <Save className="h-3.5 w-3.5" />
                {savingSettings ? tx("Saving...") : tx("Save Policy")}
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                {tx("Post-Grace Expiry Policy")}
              </span>
              <select
                value={settings.subscriptionExpiryPolicy}
                disabled={!canWrite}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    subscriptionExpiryPolicy: e.target.value as SubscriptionExpiryPolicy,
                  })
                }
                className={adminFieldClass}
              >
                <option value="downgrade_to_free">
                  {tx("Downgrade to Free (Starter)")}
                </option>
                <option value="hold_new_orders">
                  {tx("Hold New Orders (until renewed)")}
                </option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                {tx("Grace Period (Days)")}
              </span>
              <input
                type="number"
                min={0}
                max={30}
                disabled={!canWrite}
                value={settings.subscriptionGraceDays}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    subscriptionGraceDays: Math.min(30, Math.max(0, Number(e.target.value) || 0)),
                  })
                }
                className={adminFieldClass}
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                {tx("Reminder Days Before Expiry (CSV)")}
              </span>
              <input
                type="text"
                disabled={!canWrite}
                value={settings.expiryReminderDays}
                placeholder="7,3,1"
                onChange={(e) =>
                  setSettings({ ...settings, expiryReminderDays: e.target.value })
                }
                className={adminFieldClass}
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                {tx("Pending-Partner Reminder (Hours)")}
              </span>
              <input
                type="number"
                min={1}
                max={168}
                disabled={!canWrite}
                value={settings.pendingPartnerRemindHours}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    pendingPartnerRemindHours: Math.min(
                      168,
                      Math.max(1, Number(e.target.value) || 1),
                    ),
                  })
                }
                className={adminFieldClass}
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                {tx("Pending-Partner Auto-Cancel (Hours)")}
              </span>
              <input
                type="number"
                min={2}
                max={336}
                disabled={!canWrite}
                value={settings.pendingPartnerAutocancelHours}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    pendingPartnerAutocancelHours: Math.min(
                      336,
                      Math.max(2, Number(e.target.value) || 2),
                    ),
                  })
                }
                className={adminFieldClass}
              />
            </label>

            <label className="flex items-center gap-2.5 self-end rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
              <input
                type="checkbox"
                disabled={!canWrite}
                checked={settings.launchFreeMode}
                onChange={(e) =>
                  setSettings({ ...settings, launchFreeMode: e.target.checked })
                }
                className="h-4 w-4 accent-[#0b5e56]"
              />
              <span className="text-xs font-semibold text-slate-700">
                {tx("Launch Free Mode (never holds orders)")}
              </span>
            </label>
          </div>
        </form>
      ) : null}

      {/* Section 2: Scheduled Jobs */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900">{tx("Scheduled Jobs")}</h2>
          <p className="text-xs text-slate-500">
            {tx(
              "All jobs use Redis distributed locks so multi-worker deployments execute each run once. Daily times use Asia/Dhaka.",
            )}
          </p>
        </div>

        {jobs.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            {tx("No scheduled jobs configured.")}
          </p>
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => {
              const draft = drafts[job.job_name];
              if (!draft) return null;
              const title = formatSchedulerJobTitle(job.job_name, job.title);
              const statusMeta = schedulerStatusMeta(job.last_status);
              const isSaving = savingJob === job.job_name;
              const isRunning = runningJob === job.job_name;

              return (
                <div
                  key={job.job_name}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3.5 transition hover:border-slate-300 sm:p-4 xl:flex-row xl:items-center xl:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{title}</span>
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                        {job.job_name}
                      </code>
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                          toneBadgeClass(statusMeta.tone),
                        )}
                      >
                        {tx(statusMeta.label)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{job.description}</p>
                    <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                      <Clock className="h-3 w-3 shrink-0" />
                      <span>
                        {tx("Last run (Asia/Dhaka):")} {formatDhaka(job.last_run_at)}
                      </span>
                      <span>·</span>
                      <span className="font-medium text-slate-600">
                        {job.schedule_type === "interval"
                          ? `${tx("Interval:")} ${job.interval_minutes ?? 60}m`
                          : `${tx("Daily:")} ${String(job.run_hour_dhaka ?? 21).padStart(2, "0")}:${String(job.run_minute_dhaka ?? 0).padStart(2, "0")} Dhaka`}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-2.5 xl:border-t-0 xl:pt-0">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        disabled={!canWrite}
                        checked={draft.enabled}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [job.job_name]: { ...draft, enabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-[#0b5e56]"
                      />
                      {tx("Enabled")}
                    </label>

                    {job.schedule_type === "interval" ? (
                      <label className="flex items-center gap-1.5 text-xs text-slate-600">
                        <span>{tx("Every")}</span>
                        <input
                          type="number"
                          min={5}
                          max={1440}
                          disabled={!canWrite}
                          value={draft.interval_minutes}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [job.job_name]: {
                                ...draft,
                                interval_minutes: e.target.value,
                              },
                            }))
                          }
                          aria-label={`${title} interval minutes`}
                          className="h-8 w-16 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-900"
                        />
                        <span>{tx("min")}</span>
                      </label>
                    ) : (
                      <div className="flex items-center gap-1 text-xs text-slate-600">
                        <span>{tx("Daily (Dhaka)")}</span>
                        <input
                          type="number"
                          min={0}
                          max={23}
                          disabled={!canWrite}
                          value={draft.run_hour_dhaka}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [job.job_name]: {
                                ...draft,
                                run_hour_dhaka: e.target.value,
                              },
                            }))
                          }
                          className="h-8 w-14 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-900"
                          aria-label={`${title} hour (Asia/Dhaka)`}
                        />
                        <span>:</span>
                        <input
                          type="number"
                          min={0}
                          max={59}
                          disabled={!canWrite}
                          value={draft.run_minute_dhaka}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [job.job_name]: {
                                ...draft,
                                run_minute_dhaka: e.target.value,
                              },
                            }))
                          }
                          className="h-8 w-14 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-900"
                          aria-label={`${title} minute (Asia/Dhaka)`}
                        />
                      </div>
                    )}

                    {canWrite ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isSaving || isRunning}
                          onClick={() => void handleSaveJob(job)}
                          className={cn(
                            adminButtonClass.secondary,
                            "inline-flex items-center gap-1",
                          )}
                        >
                          <Save className="h-3.5 w-3.5" />
                          {isSaving ? tx("Saving...") : tx("Save")}
                        </button>
                        <button
                          type="button"
                          disabled={isRunning || isSaving}
                          onClick={() => void handleRunNow(job)}
                          className={cn(
                            adminButtonClass.primary,
                            "inline-flex items-center gap-1",
                          )}
                        >
                          <Play className="h-3.5 w-3.5" />
                          {isRunning ? tx("Running...") : tx("Run Now")}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Recent Job Runs */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4 sm:px-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">{tx("Recent Job Runs")}</h2>
            <p className="text-xs text-slate-500">
              {tx("Latest execution history across scheduler ticks and manual triggers.")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: tx("All") },
                { id: "success", label: tx("Succeeded") },
                { id: "error", label: tx("Failed") },
                { id: "skipped", label: tx("Skipped") },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRunFilter(f.id)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-semibold transition",
                  runFilter === f.id
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredRuns.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-slate-500">
            {tx("No job runs recorded for this filter.")}
          </p>
        ) : (
          <>
            {/* Mobile Cards (<md) */}
            <div className="divide-y divide-slate-100 md:hidden">
              {filteredRuns.map((run) => {
                const meta = schedulerStatusMeta(run.status);
                return (
                  <div key={run.id} className="space-y-1.5 p-3.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {formatSchedulerJobTitle(run.job_name)}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">{run.job_name}</p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                          toneBadgeClass(meta.tone),
                        )}
                      >
                        {tx(meta.label)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{formatDhaka(run.started_at)}</span>
                      <span className="font-mono tabular-nums">
                        {formatRunDuration(run.started_at, run.finished_at)}
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-[11px]">
                      {run.error_summary ? (
                        <span className="break-words font-medium text-rose-700">
                          {run.error_summary}
                        </span>
                      ) : (
                        <span className="break-all font-mono text-slate-600">
                          {formatRunCounts(run.counts)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[46rem] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="px-4 py-2.5 font-semibold">{tx("Job")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Started (Dhaka)")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Duration")}</th>
                    <th className="px-3 py-2.5 font-semibold">{tx("Status")}</th>
                    <th className="px-4 py-2.5 font-semibold">{tx("Summary / Counts")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRuns.map((run) => {
                    const meta = schedulerStatusMeta(run.status);
                    return (
                      <tr key={run.id} className="align-top hover:bg-slate-50/70">
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-slate-900">
                            {formatSchedulerJobTitle(run.job_name)}
                          </p>
                          <p className="font-mono text-[10px] text-slate-500">{run.job_name}</p>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                          {formatDhaka(run.started_at)}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap font-mono tabular-nums text-slate-600">
                          {formatRunDuration(run.started_at, run.finished_at)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={cn(
                              "inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                              toneBadgeClass(meta.tone),
                            )}
                          >
                            {tx(meta.label)}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">
                          {run.error_summary ? (
                            <span className="font-medium text-rose-700">{run.error_summary}</span>
                          ) : (
                            <span className="font-mono text-[11px] text-slate-600">
                              {formatRunCounts(run.counts)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
