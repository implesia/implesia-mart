# TODO

> **Status update (2026-11-24):** Some items below are still marked "not live". Check `docs/ops/RELEASE_LOG.md` and `docs/planning/ROADMAP.md` before treating them as undeployed. The 24 Nov 2026 release took Turnstile, CAPI, the customer courier report, and the checkout token-wait fix to production.

Open items found in the code and in recent work. Remove an item when it is done.

## Done (not live / pending production deployment)

- **Real-Time WebSocket Foundation & Live Communication UI (Phases 20–21, 2026-11-22).** Complete real-time layer and live support experience consuming backend Phases 18–19:
  - Same-origin BFF WebSocket ticket routes (`/api/auth/ws-ticket`, `/api/customer/ws-ticket`) and isolated `"admin"` / `"customer"` leader-tab WebSocket client (`lib/realtime/ws-client.ts`) with `BroadcastChannel` fan-out, 25s heartbeat, exponential backoff + jitter, and automatic polling fallback.
  - Instant `order.new` WebSocket alerts in Admin (`order-alerts-provider.tsx`) and instant `notification.created` / `notification.unread` updates in Customer Notification Bell (`customer-notification-bell.tsx`).
  - Customer Live Support: `/dashboard/messages` 2-pane inbox with order selector, cursor history, typing indicator, image attachments, plus floating storefront `SupportChatWidget` (hidden on `/admin` and `/checkout`).
  - Admin Communication Center (`/admin/communication`): 3-pane SaaS Inbox with dynamic RBAC (`communication` module), KPI pills, seller-ready channel filters, Public Reply vs Internal Staff Note mode, image attachments, and collapsible customer/order context pane.

- **SaaS Admin Reporting, Product View, & Superadmin Safe Delete Suite (Phases D–G, 2026-11-21).** Complete SaaS admin upgrade consuming backend Phases A–C:
  - Collapsible SaaS sidebar navigation & upgraded Executive Dashboard (`/admin`) with Net Realized Sales, COGS, Net Profit/Loss, Margin %, Collected vs Due, Stock Capital Value, Online vs Offline bar, and Unknown Cost audit callout.
  - Optional Supplier picker & per-variant `cost_price` with live Unit Profit/Margin previews; dedicated `/admin/products/[id]/view` executive product page + visible sticky `Actions` (`View`/`Edit`/`Delete`) on `/admin/products`.
  - 7-page SaaS Reports Suite (`/admin/reports`, `/profit-loss`, `/products`, `/sales`, `/inventory`, `/suppliers`, `/delivery-coupons`) with persistent URL-synced filters, Excel `.xlsx` exports, and Print/PDF support.
  - Superadmin-only safe delete & merge modals (`ImpactDeleteModal`) for Orders (with stock ledger reconciliation), Badges (merge/unlink), and Suppliers (merge/archive/hard delete), plus walk-in immediate delivery toggle on offline orders, payment collection on order detail, and SaaS KPI/nav polish on Inventory, Inquiries, and Carts.

- **Customer Authentication & Account Management (2026-11-21).** Complete end-to-end customer auth, profile, and dashboard:
  - Isolated session cookies (`implesia_cust_access`, `implesia_cust_refresh`) completely separated from admin staff cookies.
  - BFF proxy routes: `/api/customer/login`, `register`, `logout`, `session`, `profile`, `profile/avatar`, `change-password`, `orders`, `orders/[number]`, `orders/[number]/tracking`, `purchased-products`, `dashboard-summary`, `notifications`, `notifications/[id]/read`, `notifications/[id]`, `notifications/mark-all-read`, `cart/merge`, `cart/[[...path]]`, `products/[id]/can-review`, `products/[id]/reviews`.
  - Global `CustomerAuthProvider` and `useCustomerAuth()` hook in client layout with automatic guest-to-account cart merge (`implesia.cart.guest.v1`) and authenticated account cart routing through `/api/customer/cart`.
  - Storefront Header: Login link for guests; Avatar dropdown ("আমার ড্যাশবোর্ড", "আমার অর্ডারসমূহ", "প্রোফাইল সেটিংস", "লগআউট") for authenticated customers; responsive mobile drawer integration.
  - Auth screens: Modern responsive `/login` and `/register` with 11-digit BD mobile phone validation (013-019), password visibility toggle, error handling, and `?next=` redirection.
  - Protected customer dashboard (`/dashboard`):
    - Overview: 3 KPI summary cards (Total Orders, Active, Delivered), recent orders preview table, and default delivery address.
    - Orders (`/dashboard/orders`): Status filter tabs (All, Running, Delivered, Cancelled), item thumbnail/summary, courier tracking link, and printable invoice modal.
    - Profile (`/dashboard/profile`): Name, phone, email, district, area, full street address editor with instant toast alerts.
    - Security (`/dashboard/security`): Change password form.
  - Checkout shipping form auto-populates logged-in customer's profile info with a verified customer badge.
- **Admin Inventory Suppliers Management (2026-11-20).** Upgraded `/admin/inventory/suppliers`:
  - Modernized table layout with search, status filtering, and pagination.
  - Professional Supplier Create modal with clear placeholders, contact validation, and notes.
  - Soft-delete functionality with safety confirmation modal; product and purchase history links remain intact.
  - Resolved React 19 synchronous `setState` in `useEffect` warning.
- **Admin Coupons Creation Page (2026-11-20).** Full screen responsive layout for `/admin/coupons/new` and `coupon-form.tsx`:
  - Removed narrow max-width constraint; expanded to full responsive width.
  - Real-time voucher coupon badge preview, clear helper text, and category/product selection.

## Open / Pending Next Steps

- **Deploy to Production (Manual Execution):**
  - Backend (VPS `72.60.199.155`): Take `pg_dump` backup first, pull `main`, run `alembic upgrade head` through **`0108`** (single head, including `0102`–`0108`), and run `docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build` (starts API + Redis 7).
  - Proxy: Verify Caddy `reverse_proxy` and Cloudflare **Network → WebSockets = ON** for `wss://mart-api.implesia.com/api/v1/ws`.
  - Frontend: Deploy Cloudflare Workers bundle (`npm run deploy:vinext`).
- **Customer Notifications Bell / Drawer (2026-11-21):** Done — added live storefront header notification bell with unread count badge, quick 5-item dropdown, and cross-component event sync (`customer-notification-bell.tsx`).
- **Customer Dashboard Shell & Overview Upgrade (2026-11-21):** Done — grouped sidebar navigation with live unread & cart badges, mobile `Sheet` drawer, 5 live KPI cards, 2-column summary section, real customer avatar, executive header dropdown, and `/dashboard/security` → `/dashboard/settings` redirect.
- **Customer Order Receipt Modal, Dedicated Order Tracking & Purchased History (2026-11-21):** Done — upgraded `/dashboard/orders` with live detail fetch and printable receipt, built `/dashboard/tracking` with 5-step timeline & courier card, and built `/dashboard/purchases` with payment filters and review CTAs.
- **Customer Account & Utility Dashboard Pages (2026-11-21):** Done — built `/dashboard/notifications` (30-day retention notice, filters, mark-read, delete), `/dashboard/address` (auto-fill badge, edit & clear), `/dashboard/profile` (avatar upload/delete + profile editor), `/dashboard/settings` (polished password change with strength meter), and `/dashboard/cart` (account-synced in-dashboard cart).
- **Customer Product Reviews UI (2026-11-21):** Done — created live `ProductReviewsTab` wired into `product-details-tabs.tsx` with `?tab=reviews` / `#reviews` smooth scroll, 5-to-1 rating breakdown, paginated verified review cards, guest login redirect, `can-review` eligibility card, interactive 1–5 star submission form with Bangla toast, and unit tests (`tests/product-reviews.test.ts`).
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
