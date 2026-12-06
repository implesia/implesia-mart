# Phase 3A — Admin Dropshipping Sidebar Badges & Partner Notification Preferences (`feat/p3a-notifications`, 2026-12-02)

- Added `DropshippingBadgesProvider` + `DropshippingBadge` in admin shell (`GET /api/v1/admin/dropshipping/badges`, live refresh on `dropshipping.alert`).
- Added `/dropshipper/notifications` partner notification preferences page (`GET`/`PATCH /api/dropshipper/notification-preferences`, money & security locked ON) + sidebar nav link.
- All new strings translated in `en` and `bn`.
- Cross-repo: ship with backend `feat/p3a-notifications`.
# Phase 3B — Admin Scheduler, Expiry Hold & Storefront Hold UI (`feat/p3b-scheduler-expiry`, 2026-12-02)

- Added `/admin/dropshipping/scheduler` (linked in Dropshipping sidebar) to manage `downgrade_to_free` vs `hold_new_orders`, grace/reminder/auto-cancel settings, per-job enable & Asia/Dhaka schedule, manual **Run Now**, and recent run history.
- Added partner order-hold banner (`DropshipperShell`) with Renew CTA and storefront checkout hold banner (`StoreCheckoutView`) with shop phone contact + disabled submit.
- Added bilingual `partner_orders_on_hold` error copy and all new UI phrases in `en` + `bn`.
- Cross-repo: ship with backend `feat/p3b-scheduler-expiry` (migration `0128`).
# Phase 4A — Subscription History, Dynamic Plans & Launch Free Mode UI (`feat/p4a-plans-history`, 2026-12-02)

- Public `/dropshipping` pricing and `/dropshipper/billing` render dynamic plans from API, show Launch Mode ("Free for all") banner & countdown, display `"শীঘ্রই"` / `"Coming soon"` for TBD prices, and show partner Subscription Period History.
- Gated features (`TemplatesTab` extra templates, `DropshipperAnalyticsPage` ad-spend logging) stay visible with lock icons, short value preview, and `"আপগ্রেড করুন"` CTA to `/dropshipper/billing`.
- Admin `/admin/dropshipping/plans` adds Launch Mode + Notice Days + Grace Days controls and full plan editor fields (Bangla name, highlight badge, public toggle, max templates, TBD toggles, ad-profit analytics, priority support).
- Admin `/admin/dropshipping/partners/[id]` shows Subscription Period History, Account Event Timeline, and an audited **Grant / Extend / Change Plan** modal.
- Cross-repo: ship with backend `feat/p4a-plans-history` (migration `0128`).
# Admin Dropshipper Management Console (`feat/admin-dropshipper-console`, 2026-12-02)

- Reorganized `"Dropshipper"` sidebar with nested items (Overview, Partners, Subscriptions, Dropship Orders, Money & Wallets, Dropship Reports, Activity Log, Dropship Settings) keeping all legacy URLs working.
- Upgraded `/admin/dropshipping` Overview KPIs, added `/admin/dropshipping/subscriptions`, upgraded `/admin/dropshipping/partners/[id]` to 8 deep-linkable tabs, and added `/activity`, `/wallet-adjustments`, `/reports/performance`, and `/reports/inventory-demand` with `.xlsx` exports.
- Cross-repo: ship with backend `feat/admin-dropshipper-console` (migration `0128`).
# Dropship Inventory Reports & Catalog Excel Import (`feat/dropship-inventory-reports`, 2026-12-02)

- Added `/admin/dropshipping/inventory` (linked under Dropshipping in sidebar) with Demand vs Stock, Partner Products, Stock Held by Awaiting-Partner Orders, and validated Catalog Excel Import (blank `.xlsx` template, preview, confirm, one-click undo), plus `.xlsx` exports.
- Added bilingual `out_of_stock` error copy and UI phrases in `en` + `bn`.
- Cross-repo: ship with backend `feat/dropship-inventory-reports` (migration `0128`).
# Phase 4B — Dropshipper Portal UX (`feat/p4b-portal-ux`, 2026-12-02)

- Reorganized sidebar into non-collapsible **Core** (`মূল`) and collapsible **More Tools** (`আরও টুলস`) while keeping all existing routes reachable.
- Added 7-step onboarding checklist on `/dropshipper` with progress, dismiss, and optional admin help-video link.
- Enhanced `/dropshipper/catalog` (single/bulk Add to Store + Share Kit modal), `/dropshipper/orders` (Auto Order Transfer ON/OFF indicator + bulk Confirm & Send + status pills), `/dropshipper/billing` (unified Payment & Renewal History + hold banner), and `/dropshipper/wallet` (live profit unlock timeline + read-only payout account with Request Change modal).
- Cross-repo: ship with backend `feat/p4b-portal-ux` (migration `0128`).
# Phase 5A — Bangla-First Public Dropshipping Landing (`feat/p5a-landing`, 2026-12-02)

- Rebuilt `/dropshipping` with Bangla-first copy + `বাংলা / EN` switch (`useI18n()`), honest 6-step flow, Auto Order Transfer explainer, Earnings Calculator with safe public catalog preview, Free/Paid features, Launch Mode / TBD plans, live payout timeline, real-only Trust section, and FAQ accordion.
- Added per-language `generateMetadata`, `hreflang` (`bn-BD`/`en`/`x-default`), `FAQPage` JSON-LD, dedicated `/dropshipping/opengraph-image`, and `/dropshipping` in `app/sitemap.ts`.
- Cross-repo: ship with backend `feat/p5a-landing` (migration `0128`).
# Phase 5B — Storefront Dropshipping Nav, Home Strip & 3-Step Apply (`feat/p5b-nav-signup`, 2026-12-02)

- Built-in `"ড্রপশিপিং"` link rendered in desktop/mobile header and `"আমাদের সাথে ব্যবসা করুন"` footer section whenever CMS lacks a `/dropshipping` link (zero duplicates, CMS data never mutated).
- Admin-toggleable `<HomeDualStrip />` mounted below `<HeroSection />` on `/`.
- Dual-path `/register` (`"আমি কিনতে চাই"` / `"আমি ড্রপশিপার হতে চাই"`), `/login?next=/dropshipper/apply` context banner, and 3-step `/dropshipper/apply` wizard with draft auto-save, NID privacy callout, and pending review-time + next steps screen.
- Cross-repo: ship with backend `feat/p5b-nav-signup` (migration `0128`).
# Phase 6A — Admin Dropshipping Automation (`feat/p6a-admin-automation`, 2026-12-02)

- Added `/admin/dropshipping/pricing` for bulk dropship pricing rules (`Cost + X%` / `Retail - Y%`, min sell %, rounding, missing-cost warnings, diff preview, and one-click undo).
- Added `<PayoutBatchToolbar>` on `/admin/dropshipping/payouts` for pending `.xlsx` export and bulk mark-paid (manual TrxIDs or `.xlsx` upload with preview).
- Added `Cancel %` + advisory `Auto-Transfer Eligible` pill on `/admin/dropshipping/partners`, `Call to Confirm` flag on `/admin/orders`, and bilingual helper text + risk controls on `/admin/dropshipping/settings`.
- Cross-repo: ship with backend `feat/p6a-admin-automation` (migration `0128`).
# Phase 6B — Customer Self-Service, Returns Queue & Tier Display (`feat/p6b-customer-feed`, 2026-12-02)

- Customer `/dashboard/orders`: self-cancel modal on `"new"` orders, return/replacement modal with private photo upload on `"delivered"` orders (status badge, no automatic refunds), and `"আবার কিনুন"` reorder syncing live-priced items into cart.
- Admin `/admin/orders/returns`: Returns Queue with status filters, signed evidence photo previews, admin note, and Approve/Complete/Reject controls (no automatic refunds).
- Product pages: display best 2 quantity-discount tiers initially + `"আরও"`/`"more"` toggle (display only; pricing logic unchanged).
- Consolidated dropshipping rules added to `docs/BUSINESS_LOGIC.md`.
- Cross-repo: ship with backend `feat/p6b-customer-feed` (migration `0128`, `GET /api/v1/feeds/products.xml`).

---

# Phase 2 — Email Password Reset & Verification UI (`feat/p2-email-password-reset`, 2026-12-02)

- Added `/forgot-password`, `/reset-password`, and `/verify-email` backed by same-origin `/api/customer/*` BFF proxy routes.
- Added `"পাসওয়ার্ড ভুলে গেছেন?"` on `/login`, recommended email hint on `/register`, email-missing / email-unverified security banner on `/dashboard`, Verified/Unverified status + send-verification button on `/dashboard/profile`, and required Account Email input on `/dropshipper/apply`.
- All new strings & error codes (`invalid_or_expired_token`, `email_required`, `email_required_for_dropshipper`) translated in `en` and `bn`.
- Cross-repo: ship with backend `feat/p2-email-password-reset` (migration `0127`).

---

# Dropship Order Routing UI (`feat/dropship-order-routing`, 2026-12-01)

- Partner Settings (`/dropshipper/settings`) explains ON vs OFF in plain Bangla/English and locks the toggle with admin reason when `autoForwardLocked` is true.
- Admin Partners drawer (`/admin/dropshipping/partners`) lets `dropshipping:write` staff lock auto-forward OFF (reason required) or unlock it.
- Admin Orders List (`/admin/orders/list`) adds Channel (`retail`/`dropship`), Partner Status (`pending_partner`/`sent_to_implesia`/`self_fulfilled`), and Partner Shop filters, plus `DO NOT PACK` markers for awaiting-partner orders.
- Cross-repo: ship with backend `feat/dropship-order-routing` (migration `0126`).

---

# Phase 0B — Private NID / KYC UI (`feat/p0b-private-kyc`, 2026-12-01)

- Removed public `nidFrontUrl`/`nidBackUrl` from `DropshipperProfile` and `AdminDropshipperPartner`; UI now reads `hasNidFront`/`hasNidBack`/`hasLegacyUnmigratedNid`.
- `/dropshipper/apply` sends `nid_front_token`/`nid_back_token`, uses signed previews from upload and `GET /api/dropshipper/me/nid-urls`, and translates KYC error codes in both `en` and `bn`.
- `/admin/dropshipping/partners` and `/admin/dropshipping/partners/[id]` render `<AdminNidViewer>` backed by `GET /api/v1/admin/dropshipping/partners/{id}/nid-urls` (TTL `<= 10m`, Asia/Dhaka expiry time, **Refresh links** button).
- Cross-repo: must ship together with backend `feat/p0b-private-kyc` (migration `0125`).

---

# Phase 0A-2: Partner checkout Turnstile, white-label & honest copy (2026-12-01)

- Branch `feat/p0a-checkout-copy` (pair with backend `feat/p0a-checkout-copy`).
- Partner storefront checkout (`/s/[slug]/checkout`) and 1-page landing funnel (`/s/[slug]/lp/[productSlug]`) now mount `StoreTurnstile` using the existing `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `lib/turnstile.ts` helpers.
- `/dropshipping` uses `pageMetadata()` (no duplicate `"| Implesia Mart"` suffix) and builds honest copy from live `GET /api/v1/public/dropshipping/settings`.
- All hardcoded delivery ETAs import from `lib/delivery-copy.ts` (Dhaka 24–48h, outside Dhaka 24–72h); `ProductGallery` shows `"Tap to zoom"` on touch devices; hardcoded custom-dress fallbacks were removed in code without touching CMS/DB rows.

---

# Step 1 Handoff — Storefront Publish, Draft Preview & Error Handling (2026-12-01)

Branch: `fix/storefront-publish-404` (from `testing`). Paired with backend `fix/storefront-publish-404` (migration `0124`).

- Studio uses explicit **Go live** / **Unpublish** confirmation actions; status badge strictly reflects `savedStore.isPublished` (`Live` + Asia/Dhaka `publishedAt` or `Draft`).
- Draft store links open owner-only `/preview/store/[slug]` (`noindex`, never public); all `profile.shopSlug` link fallbacks are removed.
- Public `/s/[slug]` loader distinguishes `404` (calls `notFound()`), `301` (permanent redirect preserving subpath), and `5xx`/timeout (logs and renders retryable `StoreErrorView`).
- Admin partner pages include `StorefrontDiagnosticCard` and storefront slug / Draft-Live / `published_at` status.

---

# How to add a translated string (2026-11-30)

UI copy for the customer dashboard, dropshipper portal, admin chrome, and auth pages lives in `lib/i18n/messages.ts` (short labels and errors) and `lib/i18n/phrases.ts` (whole sentences, keyed by the original source string). Add the same key in both languages. Read a short key with `t("group.key")` and a sentence with `tx("The original sentence")` from `useI18n()`. A missing Bangla key falls back to English and logs a warning when `NODE_ENV` is not `production`. Do not hardcode a new sentence in these surfaces. Do not translate text that is saved into the CMS or comes back from the API.

Auth errors shown to the user should use the API `error.code` and `errorText(code, fallback)`. New codes need an `errors.<code>` entry in both dictionaries. The backend stores the choice on `users.preferred_language` and `users.admin_preferred_language` (migration `0123`).

---

# Daily Handoff & Cross-Device Sync — 2026-11-25

> **Status update (2026-11-24):** This handoff was written on 2026-11-22. Production is no longer waiting on migrations `0100`–`0107`. As of 24 Nov 2026 the production API is on `main` `87b65c2` at Alembic `0109`, and the storefront is on `main` `f9373d06` (Cloudflare version `bdc65f69`). For current planning and release facts, start at `docs/README.md`, then `docs/planning/` and `docs/ops/RELEASE_LOG.md`.

> **Purpose:** Single source of truth for resuming work seamlessly between **Home Laptop** and **Office PC** via Git without copying local AI chat databases.
> **Language Preference (Tushar):** Communicate with Tushar in **Bengali (বাংলা)** in chat sessions. Storefront & Customer Dashboard UI text is in **English**.
> **Core Scale Mandate (ALWAYS KEEP IN MIND):**
> - Target scale: **10,000+ active visitors/users** and **1,000+ sellers/dropshippers**.
> - Every schema, query, API, caching layer, and real-time feature is engineered for high concurrency (proper DB indexes, zero N+1 queries, Redis caching & Pub/Sub, leader-tab WebSocket sharing, strict RBAC isolation).

---

## 1. Completed Work — 2026-11-25 (Phases 25–26, Local Verified, Pending Production Deploy)

### Phase 25 — Admin & Staff Steadfast Operations + Superadmin Courier Finance UI
- **Typed Steadfast Client (`lib/mart-api/steadfast.ts`):** All Phase 23–24 BFF proxy calls + `SteadfastApiError` + pure status/return/KPI formatters.
- **Ready to Pack (`app/admin/orders/_components/ready-to-pack.tsx`):** Bulk **"Book on Steadfast"** with per-order results modal (auto-populated CID/tracking + field validation errors), **"Request Rider Pickup"** modal, and green **"Booked (CID / Tracking)"** pills.
- **Order Detail (`steadfast-order-card.tsx`, `order-detail.tsx`):** 1-click booking with COD preview, copyable tracking code, distinct `Pending Rider Approval` vs confirmed badges, Return Stage pills, 60s-cooldown Refresh Status, Request Return modal, and collapsible timeline.
- **Admin Support Chat Context Pane (`app/admin/communication/_components/context-pane.tsx`):** Collapsible **"Live Steadfast Tracking"** preview on linked Order cards.
- **Courier Hub (`/admin/orders/courier`, `courier-hub.tsx`, `nav.ts`):** Live `Ping` pill + `401` circuit-breaker warning banner, **Request Pickup**, **Sync Delivery Thanas**, 4 parcel-state KPI cards, **Return Requests & Warehouse Check** tab (`Return Received` highlight), and strictly `useIsSuperadmin()`-gated **Courier Finance & COD Reconciliation** tab + payout detail drawer + 1-click reconciliation.

### Phase 26 — Customer Live Courier Tracking & Smart Location Autocomplete
- **Customer & Public Live Tracking (`app/(client)/dashboard/tracking/page.tsx`, `app/(client)/order-status/_components/order-status-view.tsx`, `lib/mart-api/orders.ts`):** Step-by-step sanitized Steadfast `live_events` timeline beneath the 5-step progress stepper with **"Live courier updates active"** badge (defense-in-depth scrubbing of `_approval_pending`, `fraud_score`, `merchant_reports`, internal notes).
- **Smart District → Thana/Area Autocomplete (`lib/mart-api/delivery.ts`, `lib/mart-api/use-delivery-locations.ts`, `checkout-shipping-form.tsx`, `dashboard/address/page.tsx`, `create-order.tsx`):** Cached non-blocking `GET /api/v1/delivery/locations` `<datalist>` suggestions with English & Bengali aliases and unconditional free-text fallback so checkout never blocks.

### Already Live in Production (Migrations `0100`–`0111`)
- Customer Auth & 9-page Dashboard (`0102`–`0104`), SaaS Accounting & 7-page Reports Suite (`0105`), Dynamic RBAC (`0106`–`0108`), Customer Phone Report & Courier Fraud Check (`0109`), Real-Time WebSockets + Live Communication (`0110`), Web Push (`0111`), and Checkout Turnstile.

---

## 2. Steadfast Production Rollout Checklist (Slasha VPS + Cloudflare Workers — In Progress)
1. **Steadfast Merchant Portal (`https://steadfast.com.bd`) — DONE:** API key `implesia-mart-prod` created and Webhook `https://mart-api.implesia.com/api/v1/webhooks/steadfast` saved with Bearer secret.
2. **Pre-Migration DB Backup — DONE:** PostgreSQL 16 snapshot `db-20261125110141.dmp` (`562.4 KB`) completed (**Succeeded**) in Slasha before any changes.
3. **GitHub `main` — DONE:** `feat/phases-23-26-steadfast-courier` verified and merged into `main` (`48619e8`).
4. **Slasha Environment Variables (NEXT — Before Deploy):** Restore clean newline formatting for all 33 variables (28 original + 5 Steadfast/Courier) in `implesia-mart-api` → `Settings` → `Environment Variables` → **Save Changes** (live production still healthy on `ade799b`).
5. **Backend Deploy (`0112`):** Deploy latest `main` in Slasha `Deployments` (`scripts/start.sh` runs `alembic upgrade head` → `0112`) and confirm healthy startup.
6. **Frontend Deploy:** Run `npm run deploy:vinext` (Cloudflare Workers) after backend `0112` is **Live**.
7. **Live Verification:** Open `https://mart.implesia.com/admin/orders/courier` → verify live `Ping` badge (`GET /api/v1/admin/courier/steadfast/ping`) → click **"Sync Delivery Thanas"** → book 1 test parcel → verify webhook delivery, live tracking on `/dashboard/tracking` & `/order-status`, and Superadmin balance/payments view.

---

## 3. Next Milestone Backlog
- **SaaS Dropshipping / Seller Portal (Milestone 2/3):** Seller registration & KYC → Admin approval → Seller Portal (catalog sync, orders, commissions, payouts, seller chat).
- **SSL Wireless Automated SMS:** Supply production credentials when account is active.


## Phase 0 (MP00) — Handoff Notes (2026-12-06)

- After deploy, an admin can open **Admin → Site → Header** and **Admin → Site → Footer** and click **Add Dropshipping link** once on each page to append `/dropshipping` to the live saved CMS menus without disturbing existing links (undoable in one click).
- See backend `scripts/smoke_check_readonly.py` and backend `docs/HANDOFF.md` for read-only staging/production smoke checks.

---

## Cloudflare Workers Deploy: Staging vs Production (2026-12-06)

### Staging (`implesia-mart-staging` — `workers.dev` only, zero custom domains)
- **Target Worker:** `implesia-mart-staging` (`https://implesia-mart-staging.implesiaitltd.workers.dev`)
- **Staging API:** `https://implesia-mart-api-staging.72.60.199.155.sslip.io` (configured in `wrangler.jsonc` under `env.staging.vars`; can be overridden at deploy time via `STAGING_API_URL`)
- **Isolation Guarantees:** `env.staging` sets `workers_dev: true`, `routes: []`, `kv_namespaces: []` (never reuses production KV `VINEXT_KV_CACHE`), and empty analytics/Turnstile/GSC IDs. `scripts/deploy-staging.mjs` validates both `wrangler.jsonc` and the built `dist/server/wrangler.json` and aborts if the resolved Worker name is not `implesia-mart-staging`, if any route/custom domain exists, or if any production KV ID or production URL is referenced.
- **Worker Name Verification:** The script sets `CLOUDFLARE_ENV=staging` ONLY for the vinext build step (which flattens `wrangler.jsonc` env.staging into `dist/server/wrangler.json`). It then removes `CLOUDFLARE_ENV` before invoking wrangler, preventing wrangler from applying the env suffix a second time. The script runs `wrangler deploy --dry-run` first, parses its output to verify the final Worker name matches `implesia-mart-staging`, and aborts if any mismatch is detected (such as `implesia-mart-staging-staging`).
- **Commands:**
  - Dry-run check (no live deploy): `npm run deploy:staging:dry`
  - Live staging deploy: `npm run deploy:staging`
- **Required Environment Variables (names only — never commit values):**
  - `CLOUDFLARE_API_TOKEN` — Cloudflare API token with **Account → Workers Scripts:Edit** (scoped to the staging Worker `implesia-mart-staging` if supported by your token policy; no Zone/DNS/Routes permissions needed for staging).
  - `CLOUDFLARE_ACCOUNT_ID` — Cloudflare account ID (optional if already logged in via `wrangler login`).
  - `STAGING_API_URL` / `STAGING_SITE_URL` — optional runtime overrides for the staging API/site URLs.

### Production (`implesia-mart` — `mart.implesia.com`)
- **Target Worker:** `implesia-mart` (binds custom domain `mart.implesia.com` + production KV `VINEXT_KV_CACHE`)
- **Commands:** `npm run deploy:vinext` (or alias `npm run deploy:prod`) — deploys from `main` only.

