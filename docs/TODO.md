# TODO

> **Status update (2026-11-24):** Some items below are still marked "not live". Check `docs/ops/RELEASE_LOG.md` and `docs/planning/ROADMAP.md` before treating them as undeployed. The 24 Nov 2026 release took Turnstile, CAPI, the customer courier report, and the checkout token-wait fix to production.

Open items found in the code and in recent work. Remove an item when it is done.

## Done (not live) — soft in-browser NID check (2026-12-13)

- `/dropshipper/apply` runs Tesseract.js `eng+ben` in the browser and sends `nid_check_status` / `nid_check_details`. `/admin/dropshipping/partners/[id]` shows the KYC badge.
- Ship together with backend PR #52. Current `DropshipperApplyRequest` uses `extra="forbid"`, so the new fields 422 until that PR is on `testing`.

## Open — backend cache on public store reads (2026-12-11)

- `implesia-mart-backend`: `GET /api/v1/public/stores/{slug}` (and products, product, and reviews) still answers `Cache-Control: public, max-age=30, s-maxage=60, stale-while-revalidate=120`. The Workers app bypasses that for non-Cloudflare origins. Production `mart-api.implesia.com` needs `Cache-Control: private, no-store` or a purge of those URLs on publish/unpublish, because a Worker cannot override another zone's cache.

## Done (Pending Production Deployment — Phases 23–26 / Steadfast Integration)

- **Phase 25 — Admin & Staff Steadfast Operations + Superadmin Courier Finance UI (2026-11-25):**
  - Typed Steadfast API client (`lib/mart-api/steadfast.ts`) covering ping, single/bulk booking, status refresh, tracking, pickup/return requests, overview, thana sync, and superadmin-only balance/payments/COD reconciliation.
  - Upgraded `/admin/orders/ready-to-pack` with bulk **"Book on Steadfast"** + results modal, **"Request Rider Pickup"** modal, and green **"Booked (CID / Tracking)"** pills.
  - Added `SteadfastOrderCard` to `/admin/orders/[number]` and collapsible **"Live Steadfast Tracking"** preview to `/admin/communication` Context Pane.
  - Built `/admin/orders/courier` (**Courier Hub**) with live `Ping` status + `401` circuit-breaker banner, 4 KPI cards, **Return Requests & Warehouse Check** tab, and strictly `useIsSuperadmin()`-gated **Courier Finance & COD Reconciliation** tab + payout detail drawer.
- **Phase 26 — Customer Live Courier Tracking & Smart Location Autocomplete (2026-11-25):**
  - Enriched `/dashboard/tracking` and `/order-status` with sanitized step-by-step Steadfast `live_events` beneath the 5-step progress stepper and a **"Live courier updates active"** badge (zero raw `_approval_pending`, `fraud_score`, or internal notes).
  - Wired non-blocking `GET /api/v1/delivery/locations` searchable District → Thana/Area `<datalist>` autocomplete into Checkout, `/dashboard/address`, and `/admin/orders/new` with unconditional free-text fallback.

## Live in Production (Deployed Migrations `0100`–`0111`)

- Customer Authentication, Profile, Reviews, Notifications, and 9-page Customer Dashboard (`0102`–`0104`).
- SaaS Accounting, 7-page Reports Suite + `.xlsx` exports, `/admin/products/[id]/view`, and Superadmin Safe Delete `ImpactDeleteModal` (`0105`).
- Dynamic RBAC module permissions & custom staff roles (`0106`–`0108`), Customer Phone Report & Courier Fraud Check (`0109`), Real-Time WebSocket + Live Communication UI (`0110`), and Web Push Notifications (`0111`).
- Checkout Turnstile (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`), Meta CAPI match quality, Orders Desk, Coupons, and Home SEO settings.

## Done — dropshipper BFF allowlist (2026-12-03)

- `notification-preferences` and `onboarding` are on the `/api/dropshipper/*` allowlist, so the notifications page and the dashboard checklist reach the Mart API instead of a BFF 404.

## Done (not live) — Phase 3A dropshipping sidebar badges & notification preferences (2026-12-02)

- Added live admin dropshipping sidebar badges (`GET /api/v1/admin/dropshipping/badges`, realtime `dropshipping.alert` refresh) and `/dropshipper/notifications` partner notification preferences page (money & security locked ON). Ship with backend `feat/p3a-notifications`.
## Done (not live) — Phase 3B scheduler, plan expiry hold & checkout hold UI (2026-12-02)

- Added `/admin/dropshipping/scheduler` (expiry policy, grace & timeout settings, job schedules in Asia/Dhaka, manual Run Now, run history), partner order-hold banner in `DropshipperShell`, and storefront checkout hold banner in `StoreCheckoutView`. Ship with backend `feat/p3b-scheduler-expiry` (migration `0128`).
## Done (not live) — Admin Dropshipper Management Console (2026-12-02)

- Nested `"Dropshipper"` sidebar IA, upgraded Overview KPIs, Subscriptions Overview & Expiring Directory, 8-tab deep-linkable Partner Detail page, Activity Log, Wallet Adjustments, Partner Performance Report, Inventory & Demand Report, and `.xlsx` exports. Ship with backend `feat/admin-dropshipper-console` (migration `0128`).
## Done (not live) — Dropship Inventory Reports & Catalog Excel Import UI (2026-12-02)

- Added `/admin/dropshipping/inventory` (Demand vs Stock, Partner Products, Stock Held by Awaiting-Partner Orders, and validated Catalog Excel Import with template/preview/confirm/one-click undo) plus `.xlsx` exports and `out_of_stock` i18n copy. Ship with backend `feat/dropship-inventory-reports` (migration `0128`).
## Done (not live) — Phase 4B dropshipper portal UX (`feat/p4b-portal-ux`, 2026-12-02)

- Two-group sidebar (`Core` always visible + collapsible `More Tools`), 7-step Dashboard onboarding checklist with dismiss & optional admin help-video URL, Catalog single/bulk Add to Store + Share Kit modal (image download, Bangla FB caption, WhatsApp text), Orders Auto Order Transfer ON/OFF indicator + bulk Confirm & Send + clear status badges, Billing unified payment history + hold banner, and Wallet live unlock timeline + read-only payout account change request. Ship with backend `feat/p4b-portal-ux` (migration `0128`).
## Done (not live) — Phase 5A Bangla-first public dropshipping landing (`feat/p5a-landing`, 2026-12-02)

- Rebuilt `/dropshipping` as a Bangla-first mobile-friendly landing page with `বাংলা / EN` switch, 6 honest steps (live admin review-time text), Implesia vs Partner comparison, Auto Order Transfer explanation, safe Earnings Calculator + live catalog preview, Free/Paid feature grid, Launch Mode / TBD plans, live payout timeline, real-only Trust section, FAQ JSON-LD, `hreflang`, dedicated OG image, and `/dropshipping` in `sitemap.ts`. Ship with backend `feat/p5a-landing` (migration `0128`).
## Done (not live) — Phase 5B storefront dropshipping nav, home strip & 3-step apply (`feat/p5b-nav-signup`, 2026-12-02)

- Non-duplicating built-in `"ড্রপশিপিং"` link in desktop/mobile header and `"আমাদের সাথে ব্যবসা করুন"` footer section (CMS untouched), admin-toggleable `<HomeDualStrip />` below hero, dual-path `/register` + `/login?next=/dropshipper/apply` banner, and 3-step `/dropshipper/apply` wizard with NID privacy note, draft save & pending review-time screen. Ship with backend `feat/p5b-nav-signup` (migration `0128`).
## Done (not live) — Phase 6A admin dropshipping automation (`feat/p6a-admin-automation`, 2026-12-02)

- Added `/admin/dropshipping/pricing` (bulk pricing preview/apply/undo + bulk toggle), `<PayoutBatchToolbar>` on `/admin/dropshipping/payouts` (`.xlsx` export + manual/xlsx bulk mark-paid with preview), `Cancel %` + advisory `Auto-Transfer Eligible` badge on `/admin/dropshipping/partners`, `Call to Confirm` badge on `/admin/orders`, and bilingual EN/BN helper text + risk controls on `/admin/dropshipping/settings`. Ship with backend `feat/p6a-admin-automation` (migration `0128`).
## Done (not live) — Phase 6B customer self-service, returns queue & tier display (2026-12-02)

- Added self-cancel (`"new"` orders), return/replacement request with private photos (`"delivered"` orders, no automatic refund), and "আবার কিনুন" reorder on `/dashboard/orders`; Admin Returns Queue at `/admin/orders/returns`; best-2-tiers + `"আরও"`/`"more"` display toggle on product pages; and consolidated dropshipping rules in `docs/BUSINESS_LOGIC.md`. Ship with backend `feat/p6b-customer-feed` (migration `0128`).

## Done (not live) — Phase 2 email password reset & verification UI (2026-12-02)

- Added `/forgot-password` (Turnstile + generic confirmation + WhatsApp/phone support guidance), `/reset-password`, `/verify-email`, `"পাসওয়ার্ড ভুলে গেছেন?"` link on `/login`, email-on-file & verification banner on `/dashboard`, verified badge + verify CTA on `/dashboard/profile`, recommended email hint on `/register`, and required email input on `/dropshipper/apply`. Ship with backend `feat/p2-email-password-reset` (migration `0127`).

## Done (not live) — Dropship order routing UI (2026-12-01)

- Partner Settings shows admin auto-forward lock + reason and plain Bangla/English ON/OFF explanation.
- Admin Partners drawer supports locking/unlocking auto-forward OFF with required reason.
- Admin Orders List supports Channel, Partner Status, and Partner Shop filters and displays `DO NOT PACK` on `pending_partner` orders. Ship with backend `feat/dropship-order-routing`.

## Done (not live) — Phase 0B private NID / KYC views (2026-12-01)

- `/dropshipper/apply` uses opaque private upload tokens (`nid_front_token`/`nid_back_token`) and owner signed previews (`GET /api/dropshipper/me/nid-urls`).
- Admin KYC views (`/admin/dropshipping/partners` drawer & `/admin/dropshipping/partners/[id]`) render `<AdminNidViewer>` using short-lived signed links (`GET /api/v1/admin/dropshipping/partners/{id}/nid-urls`, max 10 minutes) with a **Refresh links** control and Asia/Dhaka expiry timestamp.
- Ship together with backend `feat/p0b-private-kyc` (migration `0125`) once `S3_PRIVATE_BUCKET` is configured.

## Done (not live) — Phase 0A-2 partner checkout Turnstile & honest copy (2026-12-01)

- Branch `feat/p0a-checkout-copy`: Turnstile on `/s/[slug]/checkout` and `/s/[slug]/lp/[productSlug]`, fixed duplicate `"| Implesia Mart"` title on `/dropshipping`, honest `/dropshipping` copy driven by live `GET /api/v1/public/dropshipping/settings`, `"Tap to zoom"` on touch devices in `ProductGallery`, single-source delivery copy (`lib/delivery-copy.ts`: Dhaka 24–48h, outside Dhaka 24–72h), and removal of hardcoded custom-dress fallbacks.

## Done (not live) — Step 1 storefront publish, draft preview & diagnostic (2026-12-01)

- Storefront Studio explicit **Go live** / **Unpublish** confirmation flow, server-state badge, unsaved warning, owner-only `/preview/store/[slug]` draft preview (`noindex`), removal of `profile.shopSlug` link fallbacks, `5xx`/timeout retryable error page (never 404), `301` slug redirect handling, and admin storefront diagnostic card on `fix/storefront-publish-404`. Coordinate merge with backend `fix/storefront-publish-404`.

## Done (not live) — bilingual UI

- Shells, nav, auth pages, admin editors, the admin dashboard, the customer dashboard, and the dropshipper portal (including apply) read `lib/i18n`. Page sentences live in `lib/i18n/phrases.ts`. Text a person typed into the CMS, and names that come from the API, stay as stored.

## Open / Pending Next Steps

- **Finish Steadfast Production Rollout (Slasha VPS + Cloudflare Workers):**
  1. *(Done)* Steadfast API key `implesia-mart-prod` + Webhook `https://mart-api.implesia.com/api/v1/webhooks/steadfast` configured; pre-migration DB snapshot `db-20261125110141.dmp` (`562.4 KB`) succeeded; Phases 23–26 merged to `main`.
  2. Restore clean 33-line formatting (28 original + 5 Steadfast vars) in Slasha `implesia-mart-api` → `Settings` → `Environment Variables` → **Save Changes**.
  3. Deploy latest backend `main` in Slasha (`alembic upgrade head` → `0112`) → deploy frontend (`npm run deploy:vinext`) → verify green `Ping` + run **"Sync Delivery Thanas"** on `/admin/orders/courier` + book 1 test parcel.
- **Automated Customer SMS via SSL Wireless:**
  - Connect credentials (`SMS_SSLWIRELESS_API_TOKEN`, `SMS_SSLWIRELESS_SID`) in backend `.env.production` when account is active.

- **Home SEO settings (2026-11-16).** Admin › Site › SEO and the storefront `generateMetadata` call `GET /api/v1/site/settings` and `GET` / `PATCH /api/v1/admin/site/settings` (backend PR #19, branch `cursor/storefront-seo-settings-0629`). Until the admin route answers, and only in dev or with `NEXT_PUBLIC_ENABLE_MOCK=true`, the form uses `lib/mart-mock/site-settings.ts`. The storefront never reads that stand-in; a failed public call uses the built-in title and description. Remove the stand-in once the route answers in the environment this app calls. Not live.
- **Orders management (2026-11-16).** Admin › Orders Management (overview, offline create, list, ready to pack, print, customer report, and the order page) calls the routes in `docs/API.md`. The A4 invoice, the 4×6 label, and `/order-status` follow the print-data and lookup fields on implesia-mart-backend PR #18. Customer Report calls `GET /api/v1/admin/customers/report` and `POST /api/v1/admin/customers/report/courier-check` (backend not in this repo yet). Until `GET /api/v1/admin/orders/overview` answers, `lib/mart-mock/orders-desk.ts` fills the admin screens, including a preview report for `01712345678`. When the desk is live, a missing report route is shown as an error. Remove the desk fallback once overview answers in the environment this app calls. Not live. `docs/ROADMAP.md` is not in this repo.
- **Coupons (2026-11-10).** Admin list, create, edit, activate, history, the reports tab, checkout apply/remove, `?coupon=` capture, and the purchase `coupon` param are in this repo. They call the coupon routes in `docs/API.md`. Until those routes answer, `lib/mart-mock/coupons.ts` prices quotes and fills the admin screens. Remove that fallback once they answer in the environment this app calls. Not live. `docs/ROADMAP.md` is not in this repo.
- **Admin new-order notifications (2026-11-10).** Polling, sound, toast, sidebar badge, tab title, browser notification, and the header bell are in the admin shell. They call `GET /api/v1/admin/orders/new` (backend PR #14, stacked on backend PR #13). Until that route answers, `lib/mart-mock/order-alerts.ts` is used. Remove the fallback once it answers in the environment this app calls. Not live. `docs/ROADMAP.md` is not in this repo.

## Open

- **Checkout Turnstile (2026-11-24).** Live in production. The public site key is set in `wrangler.jsonc` as the Worker runtime variable `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. The token-wait hardening (PRs #32/#33, Cloudflare version `bdc65f69` at 16:25 Asia/Dhaka) is also live. The secret stays on the API. See `docs/ops/RELEASE_LOG.md`.
- **Reports API fallback**: `/admin` and `/admin/reports` call the report paths in `docs/API.md` (backend PR #10, branch `cursor/admin-sales-reports-b0a9`). A missing `GET /api/v1/admin/reports/sales` still falls back to `lib/mart-mock/reports.ts`. Remove that fallback once those routes answer in the environment this app calls. The mock books a sale movement on the delivery day; the live ledger uses the movement's `created_at`.
- **Inventory API fallback**: the admin inventory screens call the ledger paths in `docs/API.md` (backend PR #9, branch `cursor/inventory-ledger-2808`). A missing `GET /api/v1/admin/inventory/suppliers` still falls back to `lib/mart-mock/inventory.ts`. Remove that fallback once those routes answer in the environment this app calls. `LOW_STOCK_THRESHOLD` is 5 until the shop has a setting for it. The history "Who" column shows `actor_id` because the movement payload has no name.
- **PATCH product errors**: the API's `PATCH /api/v1/admin/products/{id}` still answers 422 with English messages in the default envelope. The edit form shows that as a general error instead of per-field Bengali errors like create. Needs a backend change first.
- **Browser verification**: the bulk-delete UI on `/admin/products` passed lint, type check, build, unit tests and curl checks but has not had a full manual browser walkthrough (desktop and mobile).
- **Upload size limit in production**: the BFF accepts bodies up to 110 MB (`proxyClientMaxBodySize` in `next.config.ts`) and the form allows up to 100 MB of new video per save. Confirm the production proxy / Cloudflare Workers request limit accepts that size.
- **Prettier drift**: some existing files are not Prettier-formatted. Format them in a separate, formatting-only commit.
- **Image format text**: the product form description says "JPG, PNG, WEBP, GIF, or AVIF", but AVIF is refused on save (the API accepts JPEG, PNG, WEBP, GIF only). Fix the text.
- **Gallery order after save**: new uploads are appended after existing items by the API, so the order arranged in the form can change after save.
- **SEO on the deployed site**: the head-metadata fix (`htmlLimitedBots`) was verified on a local vinext/workerd preview only. After the next deploy, curl a product page with a Googlebot UA and check one `<title>` in `<head>`, and re-test in Search Console (URL inspection).
- **SEO blog post check**: no published blog post existed locally, so `blogs/[slug]` metadata (article og tags) was checked by type check/build only.
- **Search Console and Bing (manual)**: 1) Search Console → Add property. Preferred: _Domain_ property `implesia.com` (verify with the DNS TXT record in Cloudflare DNS; covers every host and protocol). Alternative: _URL prefix_ `https://mart.implesia.com/` with the HTML tag method: put only the `content` value in `GOOGLE_SITE_VERIFICATION` (runtime variable on the Worker; `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` still works if that name is already set), then press Verify. 2) Sitemaps → submit `https://mart.implesia.com/sitemap.xml`. 3) Bing Webmaster Tools: import from Search Console, or set `NEXT_PUBLIC_BING_SITE_VERIFICATION` (the `msvalidate.01` content) and submit the same sitemap. 4) Test a product URL in the Rich Results Test (merchant listing / product snippet). GA4 and Meta stay off until `NEXT_PUBLIC_GA4_ID` and `NEXT_PUBLIC_META_PIXEL_ID` are set as Worker runtime variables.
- **Cloudflare HTTPS and www (manual, cannot be done from code)**: in the Cloudflare dashboard for `implesia.com`: 1) SSL/TLS → Overview → mode **Full (strict)**. 2) SSL/TLS → Edge Certificates → **Always Use HTTPS** = On (HTTP → HTTPS 301). 3) If `www.mart.implesia.com` (or any other alias) resolves: DNS → proxied record for it, then Rules → Redirect Rules → "hostname equals www.mart.implesia.com" → dynamic redirect to `concat("https://mart.implesia.com", http.request.uri.path)`, status **301**, preserve query string. 4) HSTS: the app already sends `max-age=31536000` for this host. Do not turn on Cloudflare HSTS with `includeSubDomains` or preload unless every `implesia.com` subdomain is HTTPS-only. 5) Check: `curl -sI http://mart.implesia.com/` → 301 to https; `curl -sI https://www.mart.implesia.com/` → 301 to `https://mart.implesia.com/`; `curl -sI https://mart.implesia.com/ | grep -i strict-transport`.
- **SEO follow-ups on the deployed site**: sitemap, product JSON-LD, catalog 307 and HSTS were verified on a local vinext/workerd preview only. After deploy, re-check them and the Rich Results Test.
- **Return policy and shipping in JSON-LD are assumptions** (3 days, free, by mail; one BD-wide rate = the highest delivery charge). Confirm with the business and edit `lib/product-structured-data.ts`, or move them to admin settings.
- **Home media uploads on the deployed site**: the 50 MB video upload goes through the BFF; confirm the production Workers/Cloudflare request limit accepts it (same item as product video uploads). Checked locally only (dev server, desktop 1366 px and mobile 390 px).

## Code comments

- No `TODO` / `FIXME` comments in `app/`, `lib/`, `components/`, `tests/` or `proxy.ts` as of 2026-11-02.
- **SaaS Dropshipping / Seller Portal (Milestone 2/3):**
  - Seller registration & KYC → Admin approval → Seller Portal (catalog sync, orders, commissions, payouts, seller live chat).
- **PATCH product errors**: the API's `PATCH /api/v1/admin/products/{id}` still answers 422 with English messages in the default envelope. Needs a backend change first.
- **Upload size limit in production**: confirm production proxy / Cloudflare Workers request limits accept up to 100 MB video uploads (`proxyClientMaxBodySize: 110mb`).
- **Prettier drift**: format older files in a separate formatting-only commit.
- **Image format text**: update product form copy to remove AVIF (API accepts JPEG, PNG, WEBP, GIF only).
- **Search Console, Bing & Cloudflare HTTPS/www (manual)**: verify domain property, submit `https://mart.implesia.com/sitemap.xml`, confirm Full (strict) SSL + Always Use HTTPS + `www` 301 redirect.
- **Return policy and shipping in JSON-LD**: confirm business defaults in `lib/product-structured-data.ts` or move to admin settings.

## Code comments

- No `TODO` / `FIXME` comments in `app/`, `lib/`, `components/`, `tests/` or `proxy.ts`.



## Done (not live) — Phase 4A subscription history, dynamic plans & launch free mode (2026-12-02)

- Branch `feat/p4a-plans-history`: dynamic pricing + TBD `"শীঘ্রই"` handling, Launch Mode ("Free for all") & Grace Days admin controls, partner & admin Subscription Period History + Account Event Timeline, admin Grant Plan modal, and visible lock + `"আপগ্রেড করুন"` CTAs. Ship with backend `feat/p4a-plans-history` (migration `0128`).
