import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

describe("Staging deploy config safety (wrangler.jsonc)", () => {
  const raw = fs.readFileSync(path.join(process.cwd(), "wrangler.jsonc"), "utf8");
  const cfg = JSON.parse(
    raw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, ""),
  ) as {
    name?: string;
    kv_namespaces?: Array<{ id?: string }>;
    env?: {
      staging?: {
        name?: string;
        workers_dev?: boolean;
        routes?: unknown[];
        kv_namespaces?: Array<{ id?: string }>;
        vars?: Record<string, string>;
      };
    };
  };

  it("keeps production worker untouched and isolates env.staging to implesia-mart-staging", () => {
    assert.equal(cfg.name, "implesia-mart");
    const staging = cfg.env?.staging;
    assert.ok(staging, "env.staging must exist");
    assert.equal(staging.name, "implesia-mart-staging");
    assert.equal(staging.workers_dev, true);
    assert.deepEqual(staging.routes ?? [], []);
  });

  it("never reuses production KV namespaces or production URLs in staging", () => {
    const prodKvIds = new Set((cfg.kv_namespaces ?? []).map((k) => k.id).filter(Boolean));
    const staging = cfg.env?.staging;
    assert.ok(staging);
    for (const kv of staging.kv_namespaces ?? []) {
      assert.equal(prodKvIds.has(kv.id), false, `Staging must not reuse prod KV ${kv.id}`);
    }
    const siteUrl = staging.vars?.NEXT_PUBLIC_SITE_URL ?? "";
    const apiUrl = staging.vars?.NEXT_PUBLIC_MART_API_URL ?? "";
    assert.ok(
      siteUrl.startsWith("https://implesia-mart-staging.") && siteUrl.endsWith(".workers.dev"),
      `Expected workers.dev staging URL, got ${siteUrl}`,
    );
    assert.equal(siteUrl.includes("mart.implesia.com"), false);
    assert.equal(apiUrl.includes("mart-api.implesia.com"), false);
  });

  it("prevents Worker name doubling (no -staging-staging suffix)", () => {
    const staging = cfg.env?.staging;
    assert.ok(staging);
    assert.equal(staging.name, "implesia-mart-staging");
    assert.equal(staging.name?.includes("-staging-staging"), false, "Name must never double the suffix");
  });
});
