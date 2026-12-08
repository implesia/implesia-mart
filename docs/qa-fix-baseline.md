# QA Fix Phase 0 — Baseline Report (`implesia-mart`)

Recorded on `2026-12-07` from branch `fix/qa-phase-0-baseline` (branched off `testing`). No code, config, dependency, or lockfile changes were made.

## 1. Git Baseline

- `testing` HEAD: `4461b6e` (`Merge pull request #49 from implesia/cursor/fix-staging-deploy-name-doubling-ff2c`)
- Matches audited baseline (`4461b6e`): **YES** (0 commits since audited baseline).

## 2. Project Rules Summary (10 Bullets)

1. Read `AGENTS.md`, `docs/README.md`, `docs/AI_INSTRUCTIONS.md`, `docs/planning/WORKING_AGREEMENT.md`, and `docs/ops/RELEASE_LOG.md` before changing code.
2. Check `node_modules/next/dist/docs/` before modifying Next.js 16 APIs (breaking changes vs older Next.js conventions).
3. Never commit to, merge into, rebase onto, or PR against `main`; land feature branches (`fix/qa-phase-<N>-<short-name>`) via PR into `testing` only.
4. Never deploy (`wrangler deploy`, `npm run deploy:*`), force-push, or rewrite pushed history.
5. Never commit, print, or log secrets or `.env.local` values; public IDs only (Turnstile site key, GA4, Meta Pixel) belong in `wrangler.jsonc`.
6. Use existing brand tokens and components; keep UI changes minimal and focused with no unrequested redesign.
7. Write a failing test reproducing each finding first, then apply the minimal fix and commit both together (`<FINDING-ID>: <short message>`).
8. After every task, update `docs/CHANGELOG.md` (newest first) and update `docs/BUSINESS_LOGIC.md`, `docs/API.md`, and `docs/TODO.md` when applicable.
9. Run full checks (`npm run lint`, `npm run typecheck`, `npm test`, `npm run build`) before committing; never add `@ts-ignore`, `eslint-disable`, or test skips to silence failures.
10. Stop and escalate under `DECISION NEEDED` whenever a fix requires a product/business/copy decision.

## 3. Baseline Check Results

| Check | Result | Details |
| :--- | :--- | :--- |
| `npm ci` | **PASS** (exit 0) | 825 packages installed cleanly |
| `npm run lint` | **PASS** (exit 0) | **0 errors**, 13 pre-existing warnings (`@typescript-eslint/no-unused-vars`) |
| `npm run typecheck` | **PASS** (exit 0) | `tsc --noEmit` — 0 errors |
| `npm test` | **PASS** (exit 0) | **564 passed**, 0 failed, 0 skipped across 19 suites (`43.9s`) |
| `npm run build` | **PASS** (exit 0) | Next.js 16.2.4 (Turbopack) — compiled in `3.1m`, TypeScript in `3.8m`, `140/140` static pages in `5.9s` (`7m 4s` total) |

## 4. Evidence Paths Verified (8/8 Present)

- `app/api/dropshipper/[...path]/route.ts` — OK
- `lib/storefront-engine/builder-api.ts` — OK
- `app/globals.css` — OK
- `app/layout.tsx` — OK
- `app/(client)/_components/common/material-icon.tsx` — OK
- `app/dropshipper/billing/page.tsx` — OK
- `app/s/[slug]/checkout/_components/store-checkout-view.tsx` — OK
- `proxy.ts` — OK

## 5. Reusable Test Helpers & Fixtures

- **Module alias loader (`tests/register-alias.mjs`)**: Loaded via `node --import ./tests/register-alias.mjs --test` (configured in `package.json` `test` script); resolves `@/*` imports and extensionless relative imports to `.ts` files under the repo root.
- **Test TypeScript config (`tests/tsconfig.json`)**: Typecheck settings for `node:test` suites.
- **Representative dropshipper & storefront test files**:
  - `tests/dropshipper-bff-allowlist.test.ts` — BFF route allowlist assertions
  - `tests/dropshipper-portal.test.ts` & `tests/dropshipper-storefront.test.ts` — portal & storefront helpers
  - `tests/mp06-storefront-engine.test.ts`, `tests/mp11-editor.test.ts`, `tests/mp13-premium-gating.test.ts`, `tests/mp14-custom-domain.test.ts`, `tests/mp15-storefront-qa.test.ts` — storefront builder, gating, domain, and QA tests
  - `tests/p4a-plans-history.test.ts` & `tests/p4b-portal-ux.test.ts` — billing & plan UI helpers
  - `tests/site-contact.test.ts` — guards against retired phone/company strings across `app/`, `lib/`, `components/`, `tests/`
