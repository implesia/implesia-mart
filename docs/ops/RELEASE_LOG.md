# Release log — Implesia Mart

Production releases and the infra they run on. Newest first. Times are **Asia/Dhaka** unless a filename or an external stamp says otherwise. Never put secrets in this file.

বাংলা: প্রোডাকশনে এখন কী লাইভ, আর ব্যাকআপ/ইনফ্রা কোথায় — এখানে লেখা।

## Current infra (as of 24 Nov 2026)

### API (backend)

- Panel: Slasha at `vps.flygertech.cloud`.
- Production app: `implesia-mart-api`, serves `https://mart-api.implesia.com`, deploys from Git branch `main`. Health check: `GET /health/ready`.
- Staging app: `implesia-mart-api-staging`, deploys from Git branch `testing`.
- Stack: FastAPI + Alembic + PostgreSQL, on the VPS (not the older Render Postgres runbook in `implesia-mart-backend` `docs/backup-restore.md`).

### Storefront (frontend)

- Site: `https://mart.implesia.com`.
- Next.js on vinext, deployed with **Cloudflare Workers Builds** from `main`.
- Runtime public vars live in `wrangler.jsonc` (`vars`) because Workers Builds overwrites dashboard vars. That is why the Turnstile site key and the GA4 / Pixel ids are set there. No secrets belong in `wrangler.jsonc`.

### Backups

- Daily backups at **00:00 UTC** (06:00 Asia/Dhaka), stored locally on the VPS and in the R2 bucket `implesia-mart-db-backups`.
- A production deploy or migration still needs its **own fresh backup first**, in addition to the daily copy.
- Dump files contain customer and order data. Keep them out of git, chat, and the application image.

### Public IDs (not secrets)

- Turnstile site key: `0x4AAAAAAGQPLDjA0g1uJ5u7` (the secret stays on the API as `TURNSTILE_SECRET_KEY` and is not recorded here).
- GA4: `G-SPW4M1XN18`.
- Meta Pixel / dataset: `1149497531150111`. Purchase dedup: `event_id` = `purchase_<order_number>`.
- Telegram orders chat id: `-5516957263`.

### Alembic chain relevant to late-Nov releases

- `0107` — production head before the 24 Nov 2026 API release (dynamic roles).
- `0108` — seed roles, `ON CONFLICT DO NOTHING`.
- `0109` — `courier_check_results`, gated by `COURIER_CHECK_ENABLED`.
- `0110` — realtime communication; approved for a separate release, **not confirmed live** at the time this entry was written.

---

## 2026-11-24 — Turnstile, CAPI, RBAC, customer report, then token-wait fix

### Backend

- PR **#23** merged to `main` at **15:22** (Asia/Dhaka). Commit: `87b65c2`.
- Main CI passed at **15:32** (Asia/Dhaka).
- Slasha auto-deploy from `main` **did not start**. DevOps Bot took a fresh backup and used manual **Deploy latest**.
- Backups: `db-20261124090604.dmp` (pre-release copy) and `db-20261124093610.dmp` (fresh copy taken before the manual deploy).
- Migrations ran **`0107` → `0109`**.
- After deploy: `/health/ready` was ok, and the new authenticated route returned **401** without a staff session (expected).
- Pre-release rollback git points (if a rollback were ever approved): frontend `746b225`, backend `8ac3134`. No rollback was performed.

### Frontend (PR #31)

- PR **#31** merged to `main`: `497db680`.
- Cloudflare version **`3aa9e71c`** reached 100%. Home, product, and checkout pages returned 200. The Turnstile site key was present in the checkout payload.

### Database checks

Alembic head **`0109`**. Row counts matched the pre-release backup and were unchanged after the deploy:

| Table | Count |
| --- | ---: |
| orders | 9 |
| order_items | 9 |
| products | 15 |
| users | 2 |
| categories | 13 |
| inquiries | 0 |

### Checkout verification

- An automated Chrome session from the box failed twice at checkout with `নিরাপত্তা যাচাই ব্যর্থ হয়েছে`. No Turnstile widget was visible, and **no order was created** by that test.
- Tushar's checkout from a real phone **succeeded**. The automated failure was treated as automation-only, not a customer outage.
- After that confirmation, a small hardening fix was approved and released (next section).

### Frontend token-wait fix

- Code: wait up to 8 seconds for a Turnstile token before placing an order; load the widget script `afterInteractive`; keep the form if no token arrives; show the widget again after an error, expiry, or `turnstile_failed`.
- PR **#32** → `testing`, then PR **#33** → `main` `f9373d06` (merge committed at 16:23 Asia/Dhaka).
- Cloudflare version **`bdc65f69`** was live at **16:25** (Asia/Dhaka).
- Rollback target for this fix: Cloudflare version **`3aa9e71c`**. No rollback was performed.

### Realtime chat (separate release, result pending)

- Tushar approved the realtime chat release at **16:38** (Asia/Dhaka) on 24 Nov 2026.
- Scope: backend PR **#24**, migration **`0110`**, `testing` → `main`, with a new backup first.
- Backend PR #24 was merged to `testing` at **17:00** (Asia/Dhaka) on 24 Nov 2026, commit `65c57ea`. It is **not on `main`** yet (`main` remains `87b65c2`).
- DevOps Bot was releasing it to production at the time this log was written. **Production result pending.** Do not record chat as live until a later entry here confirms the production deploy, the Alembic head, and row-count checks.
- This planning-docs branch must not be merged to `main` while that release is in flight.

### What this release did not change

- No data restore or rollback.
- Stale backend PRs #9, #10, and #19 were left open; closing them needs Tushar's OK.
- Courier live checks remain gated by `COURIER_CHECK_ENABLED` (default off).
