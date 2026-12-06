#!/usr/bin/env node
/**
 * Safe staging deploy wrapper for Implesia Mart (Cloudflare Workers via vinext).
 *
 * Hard-fails unless the resolved Worker config targets ONLY `implesia-mart-staging`
 * with zero custom domains/routes and zero reused production KV bindings.
 *
 * Usage:
 *   node scripts/deploy-staging.mjs            # build + deploy to implesia-mart-staging
 *   node scripts/deploy-staging.mjs --dry-run  # build + wrangler deploy --dry-run
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const EXPECTED_WORKER = "implesia-mart-staging";
const PROD_HOSTS = ["mart.implesia.com", "mart-api.implesia.com"];
const isDryRun = process.argv.includes("--dry-run");
const rootDir = process.cwd();
const wranglerPath = path.join(rootDir, "wrangler.jsonc");
const resolvedConfigPath = path.join(rootDir, "dist", "server", "wrangler.json");

function stripJsoncComments(raw) {
  return raw
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

function fail(msg) {
  console.error(`\n[deploy:staging] ABORTED: ${msg}\n`);
  process.exit(1);
}

function run(cmd, args, env) {
  const res = spawnSync(cmd, args, {
    cwd: rootDir,
    env,
    stdio: "inherit",
    shell: false,
  });
  if (res.error) fail(`Failed to execute ${cmd}: ${res.error.message}`);
  if (res.status !== 0) process.exit(res.status ?? 1);
}

function runCapture(cmd, args, env) {
  const res = spawnSync(cmd, args, {
    cwd: rootDir,
    env,
    encoding: "utf8",
    shell: false,
  });
  if (res.error) fail(`Failed to execute ${cmd}: ${res.error.message}`);
  return { status: res.status ?? 1, stdout: res.stdout || "", stderr: res.stderr || "" };
}

// 1. Validate source wrangler.jsonc env.staging BEFORE building
const sourceConfig = JSON.parse(stripJsoncComments(fs.readFileSync(wranglerPath, "utf8")));
const prodKvIds = new Set((sourceConfig.kv_namespaces ?? []).map((kv) => kv.id).filter(Boolean));
const stagingEnv = sourceConfig.env?.staging;

if (!stagingEnv) {
  fail("Missing env.staging in wrangler.jsonc");
}
if (stagingEnv.name !== EXPECTED_WORKER) {
  fail(`Expected env.staging.name="${EXPECTED_WORKER}", got "${stagingEnv.name ?? ""}"`);
}
if (stagingEnv.workers_dev !== true) {
  fail("env.staging.workers_dev must be true");
}
if (Array.isArray(stagingEnv.routes) && stagingEnv.routes.length > 0) {
  fail("env.staging.routes must be empty (no custom domains or zone bindings allowed in staging)");
}
for (const kv of stagingEnv.kv_namespaces ?? []) {
  if (prodKvIds.has(kv.id)) {
    fail(`env.staging reuses production KV namespace id "${kv.id}"`);
  }
}

const stagingSiteUrl =
  process.env.STAGING_SITE_URL?.trim() || stagingEnv.vars?.NEXT_PUBLIC_SITE_URL || "";
const stagingApiUrl =
  process.env.STAGING_API_URL?.trim() || stagingEnv.vars?.NEXT_PUBLIC_MART_API_URL || "";

for (const prodHost of PROD_HOSTS) {
  if (stagingSiteUrl.includes(prodHost) || stagingApiUrl.includes(prodHost)) {
    fail(`Staging URL must never point to production host "${prodHost}"`);
  }
}

console.log(`[deploy:staging] Building vinext bundle for ${EXPECTED_WORKER}...`);
console.log(`[deploy:staging]   NEXT_PUBLIC_SITE_URL     = ${stagingSiteUrl}`);
console.log(`[deploy:staging]   NEXT_PUBLIC_MART_API_URL = ${stagingApiUrl}`);

const buildEnv = {
  ...process.env,
  CLOUDFLARE_ENV: "staging",
  NEXT_PUBLIC_SITE_URL: stagingSiteUrl,
  NEXT_PUBLIC_MART_API_URL: stagingApiUrl,
};

run("npx", ["vinext", "build"], buildEnv);

// 2. Validate the resolved dist/server/wrangler.json AFTER build
if (!fs.existsSync(resolvedConfigPath)) {
  fail(`Resolved config not found at ${resolvedConfigPath}`);
}
const resolved = JSON.parse(fs.readFileSync(resolvedConfigPath, "utf8"));

if (resolved.name !== EXPECTED_WORKER) {
  fail(
    `Resolved Worker name is "${resolved.name ?? ""}", expected "${EXPECTED_WORKER}". Refusing to deploy!`,
  );
}
if (Array.isArray(resolved.routes) && resolved.routes.length > 0) {
  fail(
    `Resolved staging config unexpectedly contains routes (${JSON.stringify(resolved.routes)}). Refusing to deploy!`,
  );
}
if (resolved.workers_dev !== true) {
  fail("Resolved staging config does not have workers_dev=true. Refusing to deploy!");
}
for (const kv of resolved.kv_namespaces ?? []) {
  if (prodKvIds.has(kv.id)) {
    fail(`Resolved staging config reuses production KV id "${kv.id}". Refusing to deploy!`);
  }
}

console.log(
  `[deploy:staging] Verified resolved target: name=${resolved.name}, workers_dev=${resolved.workers_dev}, routes=[]`,
);

// 3. Verify final Worker name via wrangler --dry-run
const wranglerEnv = { ...process.env };
delete wranglerEnv.CLOUDFLARE_ENV;

console.log("[deploy:staging] Verifying final Worker name via wrangler --dry-run...");
const dryRunResult = runCapture(
  "npx",
  ["wrangler", "deploy", "--dry-run", "--config", resolvedConfigPath, "--outdir", path.join(rootDir, "dist", "staging-verify")],
  wranglerEnv,
);

if (dryRunResult.status !== 0) {
  fail(`wrangler --dry-run failed with exit code ${dryRunResult.status}`);
}

const dryRunOutput = dryRunResult.stdout + dryRunResult.stderr;
const workerNameMatch = dryRunOutput.match(/(?:Worker Name:|name:)\s+([^\s\n]+)/i);
const detectedWorkerName = workerNameMatch ? workerNameMatch[1] : null;

if (!detectedWorkerName) {
  console.warn("[deploy:staging] WARNING: Could not detect Worker name from dry-run output.");
  console.warn("[deploy:staging] Proceeding with resolved config verification only.");
} else if (detectedWorkerName !== EXPECTED_WORKER) {
  fail(
    `wrangler would deploy to Worker "${detectedWorkerName}", expected "${EXPECTED_WORKER}". ` +
    `This suggests CLOUDFLARE_ENV is leaking or the config is incorrect.`,
  );
} else {
  console.log(`[deploy:staging] ✓ Confirmed wrangler will deploy to "${EXPECTED_WORKER}"`);
}

// 4. Deploy (or dry-run for user)
const wranglerArgs = ["wrangler", "deploy", "--config", resolvedConfigPath];

if (isDryRun) {
  wranglerArgs.push("--dry-run", "--outdir", path.join(rootDir, "dist", "staging-dry-run"));
  console.log("[deploy:staging] Running wrangler deploy --dry-run (no live deploy)...");
} else {
  console.log(`[deploy:staging] Deploying to Cloudflare Worker "${EXPECTED_WORKER}"...`);
}

run("npx", wranglerArgs, wranglerEnv);
