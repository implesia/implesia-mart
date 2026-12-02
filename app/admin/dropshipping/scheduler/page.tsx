"use client";

import { useCallback, useEffect, useState } from "react";

import {
  AdminPageHeader,
  adminButtonClass,
  adminFieldClass,
} from "@/app/admin/_components/admin-ui";
import { useAdminPermissions } from "@/app/admin/_components/use-admin-permissions";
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

function statusBadgeClass(status: string | null | undefined): string {
  switch (status) {
    case "succeeded":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "failed":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "skipped":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "running":
      return "bg-sky-50 text-sky-700 border-sky-200";
    default:
      return "bg-slate-100 text-slate-600 border-slate-200";
  }
}

type JobDraft = {
  enabled: boolean;
  interval_minutes: string;
  daily_hour_dhaka: string;
  daily_minute_dhaka: string;
};

export default function AdminDropshippingSchedulerPage() {
  const { tx } = useI18n();
  const { canRead, canWrite } = useAdminPermissions("dropshipping");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [settings, setSettings] = useState<DropshippingSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const [jobs, setJobs] = useState<ScheduledJobConfig[]>([]);
  const [runs, setRuns] = useState<ScheduledJobRun[]>([]);
  const [drafts, setDrafts] = useState<Record<string, JobDraft>>({});
  const [savingJob, setSavingJob] = useState<string | null>(null);
  const [runningJob, setRunningJob] = useState<string | null>(null);

  const hydrateDrafts = (list: ScheduledJobConfig[]) => {
    const next: Record<string, JobDraft> = {};
    for (const j of list) {
      next[j.job_name] = {
        enabled: j.enabled,
        interval_minutes: j.interval_minutes != null ? String(j.interval_minutes) : "60",
        daily_hour_dhaka: j.daily_hour_dhaka != null ? String(j.daily_hour_dhaka) : "21",
        daily_minute_dhaka: j.daily_minute_dhaka != null ? String(j.daily_minute_dhaka) : "0",
      };
    }
    setDrafts(next);
  };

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
  }, []);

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
  }, [canRead]);

  function flashNotice(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(""), 4000);
  }

  async function handleSavePolicy(e: React.FormEvent) {
    e.preventDefault();
    if (!settings || !canWrite) return;
    setSavingSettings(true);
    setError("");
    try {
      const updated = await updateAdminDropshippingSettings({
        subscriptionExpiryPolicy: settings.subscriptionExpiryPolicy,
        subscriptionGraceDays: settings.subscriptionGraceDays,
        expiryReminderDays: settings.expiryReminderDays,
        pendingPartnerRemindHours: settings.pendingPartnerRemindHours,
        pendingPartnerAutocancelHours: settings.pendingPartnerAutocancelHours,
        launchFreeMode: settings.launchFreeMode,
      });
      setSettings(updated);
      flashNotice(tx("Expiry policy and timeout rules saved."));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save expiry policy.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveJob(job: ScheduledJobConfig) {
    if (!canWrite) return;
    const d = drafts[job.job_name];
    if (!d) return;
    setSavingJob(job.job_name);
    setError("");
    try {
      const patch =
        job.schedule_kind === "interval"
          ? {
              enabled: d.enabled,
              interval_minutes: Math.max(5, Number(d.interval_minutes) || 60),
            }
          : {
              enabled: d.enabled,
              daily_hour_dhaka: Math.min(23, Math.max(0, Number(d.daily_hour_dhaka) || 0)),
              daily_minute_dhaka: Math.min(59, Math.max(0, Number(d.daily_minute_dhaka) || 0)),
            };
      const updated = await updateAdminSchedulerJob(job.job_name, patch);
      setJobs((prev) => prev.map((x) => (x.job_name === updated.job_name ? updated : x)));
      flashNotice(`${tx("Saved schedule for")} ${updated.title}.`);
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
      flashNotice(
        `${job.title}: ${run.status}${run.error_summary ? ` (${run.error_summary})` : ""}`,
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run job.");
    } finally {
      setRunningJob(null);
    }
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        {tx("You do not have permission to view dropshipping scheduler settings.")}
      </div>
    );
  }

  return (
    <div className="space-y-6">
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
            className={adminButtonClass.secondary}
          >
            {tx("Refresh")}
          </button>
        }
      />

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      {loading && !settings ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {tx("Loading scheduler and expiry settings...")}
        </div>
      ) : null}

      {/* Section 1: Expiry Policy & Timeout Rules */}
      {settings ? (
        <form
          onSubmit={handleSavePolicy}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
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
                className={adminButtonClass.primary}
              >
                {savingSettings ? tx("Saving...") : tx("Save Policy")}
              </button>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                    subscriptionGraceDays: Math.max(0, Number(e.target.value) || 0),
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
                    pendingPartnerRemindHours: Math.max(1, Number(e.target.value) || 24),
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
                    pendingPartnerAutocancelHours: Math.max(
                      2,
                      Number(e.target.value) || 48,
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
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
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
              return (
                <div
                  key={job.job_name}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{job.title}</span>
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                        {job.job_name}
                      </code>
                      {job.last_status ? (
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadgeClass(job.last_status)}`}
                        >
                          {job.last_status}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-slate-600">{job.description}</p>
                    <p className="text-[11px] text-slate-500">
                      {tx("Last run (Asia/Dhaka):")} {formatDhaka(job.last_run_at)}
                      {job.last_summary ? ` · ${job.last_summary}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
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

                    {job.schedule_kind === "interval" ? (
                      <label className="flex items-center gap-1 text-xs text-slate-600">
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
                          className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs"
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
                          value={draft.daily_hour_dhaka}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [job.job_name]: {
                                ...draft,
                                daily_hour_dhaka: e.target.value,
                              },
                            }))
                          }
                          className="w-14 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                          aria-label={tx("Hour (Asia/Dhaka)")}
                        />
                        <span>:</span>
                        <input
                          type="number"
                          min={0}
                          max={59}
                          disabled={!canWrite}
                          value={draft.daily_minute_dhaka}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [job.job_name]: {
                                ...draft,
                                daily_minute_dhaka: e.target.value,
                              },
                            }))
                          }
                          className="w-14 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                          aria-label={tx("Minute (Asia/Dhaka)")}
                        />
                      </div>
                    )}

                    {canWrite ? (
                      <>
                        <button
                          type="button"
                          disabled={savingJob === job.job_name}
                          onClick={() => void handleSaveJob(job)}
                          className={adminButtonClass.secondary}
                        >
                          {savingJob === job.job_name ? tx("Saving...") : tx("Save")}
                        </button>
                        <button
                          type="button"
                          disabled={runningJob === job.job_name}
                          onClick={() => void handleRunNow(job)}
                          className={adminButtonClass.primary}
                        >
                          {runningJob === job.job_name ? tx("Running...") : tx("Run Now")}
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Recent Job Runs */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900">{tx("Recent Job Runs")}</h2>
          <p className="text-xs text-slate-500">
            {tx("Latest execution history across scheduler ticks and manual triggers.")}
          </p>
        </div>

        {runs.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            {tx("No job runs recorded yet.")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">{tx("Job")}</th>
                  <th className="py-2 pr-3 font-semibold">{tx("Trigger")}</th>
                  <th className="py-2 pr-3 font-semibold">{tx("Started (Dhaka)")}</th>
                  <th className="py-2 pr-3 font-semibold">{tx("Status")}</th>
                  <th className="py-2 pr-3 font-semibold">{tx("Summary / Counts")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {runs.map((run) => (
                  <tr key={run.id} className="align-top">
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-800">
                      {run.job_name}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{run.triggered_by}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">
                      {formatDhaka(run.started_at)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadgeClass(run.status)}`}
                      >
                        {run.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">
                      {run.error_summary ? (
                        <span className="font-medium text-rose-700">{run.error_summary}</span>
                      ) : (
                        <span className="font-mono text-[11px] text-slate-600">
                          {Object.entries(run.counts ?? {})
                            .map(([k, v]) => `${k}=${String(v)}`)
                            .join(", ") || "—"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
