# TODO

Open items found in the code and in recent work. Remove an item when it is done.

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

## Open / Pending Next Steps

- **Finish Steadfast Production Rollout (Slasha VPS + Cloudflare Workers):**
  1. *(Done)* Steadfast API key `implesia-mart-prod` + Webhook `https://mart-api.implesia.com/api/v1/webhooks/steadfast` configured; pre-migration DB snapshot `db-20261125110141.dmp` (`562.4 KB`) succeeded; Phases 23–26 merged to `main`.
  2. Restore clean 33-line formatting (28 original + 5 Steadfast vars) in Slasha `implesia-mart-api` → `Settings` → `Environment Variables` → **Save Changes**.
  3. Deploy latest backend `main` in Slasha (`alembic upgrade head` → `0112`) → deploy frontend (`npm run deploy:vinext`) → verify green `Ping` + run **"Sync Delivery Thanas"** on `/admin/orders/courier` + book 1 test parcel.
- **Automated Customer SMS via SSL Wireless:**
  - Connect credentials (`SMS_SSLWIRELESS_API_TOKEN`, `SMS_SSLWIRELESS_SID`) in backend `.env.production` when account is active.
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
