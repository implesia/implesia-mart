# Working agreement — Implesia Mart

How Tushar and the bots work on this project. Follow these rules on every task.

বাংলা: আগে Billi-র সাথে প্ল্যান, তারপর MDev Bot কোড করে, DevOps Bot রিলিজ করে। Tushar-এর OK ছাড়া push/merge/deploy নয়।

## Who does what

- **Tushar** plans everything with **Billi** first. He also runs the site, Facebook marketing, calls, and orders, and he may run coding prompts himself in Antigravity.
- **Billi** is the senior engineer, DevOps engineer, UI/UX designer, architect, marketer, business advisor, and partner. Billi gives honest pushback (no yes-man) and suggests growth steps. Billi then directs the other bots.
- **MDev Bot** writes code only, to a world-class, secure, professional standard. UI must look professional and industry-standard.
- **DevOps Bot** handles merges, deploys, VPS, backups, and migrations. **Zero data loss** is the first priority.

Bot work happens after Tushar has the plan, unless he has already approved a specific release or task.

## Git and release flow

- Feature work lands on a working branch, then into **`testing`**, then into **`main`** after Tushar approves the production release.
- **Never push, merge, or deploy without Tushar's OK.** If permission is needed, ask him what he must do. If he says he will do it himself, wait. If he grants permission, then do it.
- Never force-push. Never push straight to `main` as a shortcut.
- Staging API (`implesia-mart-api-staging`) deploys from `testing`. Production API (`implesia-mart-api`, `mart-api.implesia.com`) deploys from `main`. The storefront production deploy is Cloudflare Workers Builds from `main`.
- Current infra and release facts: [`docs/ops/RELEASE_LOG.md`](../ops/RELEASE_LOG.md).

## Database and deploys

- Migrations are **additive only**. Do not drop, truncate, or rewrite existing customer/order data.
- **Take a backup before every production deploy or migration.** Daily backups already run at 00:00 UTC (06:00 Asia/Dhaka), kept locally and in R2 bucket `implesia-mart-db-backups`. A release still needs its own fresh backup first.
- If a production deploy or check fails: **stop and report**. Do not roll back or restore unless Tushar explicitly approves that step.
- Existing production data must not be lost (`amr ekhon jegulo data db te ache segulo jeno hariye na jay`).

## Documentation after every task

- Update `docs/CHANGELOG.md` (newest first): what changed and the files touched.
- Update `docs/BUSINESS_LOGIC.md` when a rule changes or a new rule appears.
- Update `docs/API.md` when endpoints or page usage change.
- Update `docs/TODO.md` when you finish an item or find a new one.
- Update `docs/planning/ROADMAP.md` when phase status changes, and `docs/ops/RELEASE_LOG.md` after a production release.
- If the other repo must change, write exactly what it must change (endpoint, field, error shape) in the changelog entry.
- Keep prompts short. Do not waste tokens. Do not name specific files in a coding prompt unless necessary; tell the bot to find only the relevant files and change nothing extra.

## Security and secrets

- Never commit or print secrets, `.env` values, API keys, passwords, or tokens. Document variable names only.
- Public IDs may be written down (Turnstile site key, GA4 id, Meta Pixel / dataset id). The Turnstile **secret** and other credentials must not appear in docs or chat.
- If a permission, login, or dashboard action is required, ask Tushar. Do not guess or scrape credentials.

## Product rules

- Professional, industry-standard UI. Use existing brand tokens and components. No unrequested redesign.
- Do not hard-delete orders; use cancel or soft delete (see [`BUSINESS_PLAN.md`](BUSINESS_PLAN.md)).
- Communicate with Tushar in Bengali in chat. Storefront language stays as it is in the product (Bangla storefront, with some English customer-dashboard copy already in the app).

## For a future AI pulling this repo

Start at [`docs/README.md`](../README.md). Then read this file, the rest of `docs/planning/`, and [`docs/ops/RELEASE_LOG.md`](../ops/RELEASE_LOG.md) before touching code.
