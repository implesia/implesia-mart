# Roadmap — Implesia Mart

Status as of 24 Nov 2026 (Asia/Dhaka). Production facts are in [`docs/ops/RELEASE_LOG.md`](../ops/RELEASE_LOG.md). This file is the product roadmap. Older `docs/HANDOFF.md` and some "not live" notes in `TODO.md` may lag behind it.

বাংলা: যা লাইভ, যা চলছে, আর যা পরের কাজ — এখানে সাজানো।

## Done (live in production, 24 Nov 2026)

- **Dynamic RBAC fix** — migration `0108` seeds system roles with `ON CONFLICT DO NOTHING`. Built-in viewer `read_only` is closed again on sensitive admin GETs; the customer report and courier-check stay readable for a viewer with orders `read_only`.
- **Meta CAPI match-quality fields** on public Purchase, with Pixel/CAPI dedup (`event_id` = `purchase_<order_number>`). Offline and admin-created orders do not send CAPI.
- **Turnstile on public checkout** — the API fails closed in production if the secret is missing; the frontend widget is on `/checkout` only. Admin and offline orders are not checked.
- **Admin customer courier report** — `/admin/orders/customer-report`, plus a risk badge on the order page and Create Order. Migration `0109` (`courier_check_results`). Live courier calls stay behind `COURIER_CHECK_ENABLED` (off by default).
- **Checkout Turnstile token-wait fix** — place-order waits for a Turnstile token before submit (up to 8 seconds), keeps the form if none arrives, and shows the widget again after an error, expiry, or `turnstile_failed`. Live at 16:25 (Asia/Dhaka) on 24 Nov 2026. Details in [`docs/ops/RELEASE_LOG.md`](../ops/RELEASE_LOG.md).

Earlier platform work already on `main` (customer accounts and dashboard, SaaS admin reports, inventory, invoices, dynamic roles `0106`/`0107`, and related admin tools) is the baseline these releases sit on. See `CHANGELOG.md` and `HANDOFF.md` for that history.

## In progress

- **Realtime chat release** — built as backend PR #24 with migration `0110`, intended to move `testing` → `main` as a separate release. Tushar approved that release at 16:38 (Asia/Dhaka) on 24 Nov 2026. DevOps Bot is releasing it with a fresh backup first. **Production result pending.** Do not treat chat as live until [`RELEASE_LOG.md`](../ops/RELEASE_LOG.md) records a successful production deploy. Backend PR #24 was merged to `testing` at 17:00 (Asia/Dhaka) on 24 Nov 2026, commit `65c57ea`. It is not on `main` yet (`main` remains `87b65c2`, Alembic `0109` in production).

## Next

The order below is the agreed priority, not a promise that every item lands in the next 30 days. The 30-day cut is in [`NEXT_30_DAYS.md`](NEXT_30_DAYS.md).

### 1. Five automations (Tushar will run the prompts in Antigravity)

1. Telegram daily summary and packing list.
2. Email, plus WhatsApp links (`wa.me`).
3. Facebook and Google product feeds.
4. Order status page upgrade.
5. Steadfast courier API.

### 2. Orders Management upgrades

- A4 invoice and 4×6 / A6 label.
- Call status on the order desk.
- Duplicate-order warning.
- Ready to Pack / Packed workflow.

Some of this already exists in some form in admin (orders desk, A4 customer invoice, earlier print/label work). The roadmap item is to finish and harden it as a daily packing workflow.

### 3. Offline order entry synced to reports

Walk-in / offline orders must show up correctly in sales and profit reports. Some of this path already exists; remaining work is to make the daily offline flow complete and trustworthy.

### 4. Dropshipping v1

A simple first version within about a month. Recommended model: Implesia sets a minimum price; the dropshipper keeps the markup. Full seller-store marketplace is **not** part of v1.

### 5. Marketplace (6–12 months)

Sellers open their own stores, dropshippers resell, subscriptions plus commission on profit. See [`MISSION_VISION.md`](MISSION_VISION.md) and [`BUSINESS_PLAN.md`](BUSINESS_PLAN.md).

## Later categories

After the current electronics set (kettle, room heater, electric stove, water heater): AC, TV, washing machine, blender; then clothing and surgical items. Timing is **TBD (Tushar to decide)**.

## Open process items

- Close stale backend PRs **#9, #10, and #19**? Their work is already on `main`. Tushar has not yet approved closing them.
- After the realtime chat release succeeds or fails, record the result in [`docs/ops/RELEASE_LOG.md`](../ops/RELEASE_LOG.md) and update this file.
