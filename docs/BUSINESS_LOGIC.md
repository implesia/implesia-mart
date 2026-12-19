# Business logic (frontend)

How the UI applies the API's rules. The API is the source of truth (see the backend repo's `docs/BUSINESS_LOGIC.md`); the frontend checks the same limits early to give better messages. Update this file whenever a rule changes.

## General

- Storefront data always comes from the API. A failed catalog response shows no stand-in products.
- Public calls use `publicRequestInit` (`lib/mart-api/public-request.ts`): `cache: "no-store"`, no credentials, no Authorization header. Admin changes therefore show on the next storefront request. Home SEO is the exception: `GET /api/v1/site/settings` is reused for about 60 seconds (the same window as the API's `Cache-Control: public, max-age=60`), so a saved title shows on the next home request after that window.
- Admin pages are behind `proxy.ts`: without the access or refresh cookie, `/admin/*` redirects to `/admin/login`.
- Admin API calls go through the BFF (`/api/proxy/...`), which only forwards allowlisted admin paths, requires same-origin requests and attaches the staff token. Language preference uses `api/v1/auth/preferences`.

## Language

- Customer dashboard and dropshipper portal open in Bangla. Admin opens in English. Login and register follow the last language cookie, and Bangla when that cookie is missing.
- The switch writes `im_lang_portal` or `im_lang_admin`, and always writes `im_lang` so the next auth page matches. A signed-in switch also saves `preferred_language` (portal) or `admin_preferred_language` (admin).
- Shown API errors use `error.code` and `lib/i18n/messages.ts`. The English message from the API is the fallback.
- Dates and money helpers in `lib/i18n/locale.ts` keep Western digits. Currency stays ৳.

## Password Reset & Email on File

Code: `app/(client)/login/page.tsx`, `app/(client)/forgot-password/page.tsx`, `app/(client)/reset-password/page.tsx`, `app/(client)/verify-email/page.tsx`, `app/(client)/dashboard/page.tsx`, `app/(client)/dashboard/profile/page.tsx`, `app/dropshipper/apply/page.tsx`.

- Customer `/login` links to `/forgot-password` ("পাসওয়ার্ড ভুলে গেছেন?"). Staff `/admin/login` is out of scope.
- `/forgot-password` mounts Turnstile (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`), always displays a generic confirmation message (no user enumeration), and shows WhatsApp/phone support guidance (`/contact-us`) for accounts without an email on file.
- `/reset-password` validates `?token=...` on load, enforces ≥6-char passwords, clears local customer cookies on success, and prompts sign-in with the new password.
- `/dashboard` shows a banner for users without an email on file (linking to `/dashboard/profile`) or with an unverified email (one-click "Send Verification Link").
- `/register` recommends adding an email for self-service password recovery; `/dropshipper/apply` requires a valid email address before submitting.

## Dropshipping Sidebar Badges & Partner Notification Preferences (Phase 3A)

Code: `app/admin/_components/dropshipping-badges-provider.tsx`, `app/admin/_config/nav.ts`, `app/dropshipper/notifications/page.tsx`.

- Staff with `dropshipping:read` permission see live pending queue badges on Dropshipping (total), Partners & KYC (applications + account changes), Plans & Subscriptions (plan payments), Payout Requests, and Wallet Top-Ups. Counts refresh every 60s and immediately on realtime `dropshipping.alert` events.
- Partners manage per-category In-App and Web Push channels at `/dropshipper/notifications`. Money/Payouts and Account/Security alerts are locked ON (`locked: true`) and cannot be disabled. See backend `docs/BUSINESS_LOGIC.md` for the full notification matrix.
- The dropshipper catch-all BFF forwards `notification-preferences` and `onboarding` (including dismiss and mark-shared). A prefix that is not on that allowlist is 404 and never reaches the Mart API.

## Storefront Section Engine Types & Registry (Phase 6)

Code: `lib/storefront-engine/types.ts`, `lib/storefront-engine/registry.ts`, `lib/mart-api/public-stores.ts`.

- Frontend mirrors the backend's 23-type v1 `SECTION_REGISTRY` (14 general + 9 PDP) and `StyleTokens` schema. `PublicStorefront.published_version` is optional and `null` for legacy stores, keeping existing `/s/[slug]` rendering unchanged until Phase 7.
- The dropshipper catch-all BFF forwards `notification-preferences`, `onboarding` (including dismiss and mark-shared), and `risk-check`. A prefix that is not on that allowlist is 404 and never reaches the Mart API.

## Fake-Order & Return-Risk Check (Phase 1 / F1)

Code: `lib/mart-api/order-risk.ts`, `components/orders/order-risk-badge.tsx`, `app/admin/orders/_components/customer-risk-badge.tsx`, `app/dropshipper/orders/page.tsx`, `app/dropshipper/orders/new/page.tsx`, `app/admin/dropshipping/settings/page.tsx`.

- `OrderRiskBadge` loads asynchronously and always fails open to `"unknown"` on network or courier timeout so checkout, order creation, and order forwarding are never blocked by risk-check outages.
- Medium and High risk badges display a **"Call the customer first"** guidance banner and an expandable bilingual **"Why / কারণ"** reason list. Partner endpoints never receive raw courier data or cross-store customer PII.
- Admins can tune all 8 scoring thresholds and the default-OFF **"Require Advance Delivery Charge on High Risk"** toggle at `/admin/dropshipping/settings` without redeploying.
## Transparent Wallet & Fixed Payout Schedule (Phase 2 / F5)

Code: `lib/mart-api/dropshipper.ts`, `lib/mart-api/admin-dropshipping.ts`, `app/dropshipper/wallet/page.tsx`, `app/admin/dropshipping/payouts/page.tsx`, `app/admin/dropshipping/settings/page.tsx`.

- `/dropshipper/wallet` displays fixed payout schedule details (next payout date, Asia/Dhaka cutoff, effective per-plan minimum, no instant payout promise), plain-Bangla cancel/return rules, entry-type ledger filter, running balance, per-order profit breakdown modal, XLSX/PDF statement export, idempotent withdrawal requests (`Idempotency-Key`), and cancel-before-cutoff on pending requests.
- `/admin/dropshipping/payouts` displays total partner liability, next payout run totals, overdue counts, per-run-date filter chips, and on-demand ledger reconciliation. Fixed payout weekdays, cutoff hour, holidays, and account-change cooldown are configured in `/admin/dropshipping/settings`.
## Partner-Branded Invoice & Packing Slip (Phase 3 / F3A + Phase 7 Print Upgrade)

Code: `app/admin/orders/_components/print-documents.tsx`, `app/admin/orders/_components/print-desk.tsx`, `app/admin/orders/_components/ready-to-pack.tsx`, `app/dropshipper/orders/print/page.tsx`, `app/dropshipper/orders/page.tsx`, `lib/admin/download-print-pdf.ts`, `lib/admin/print-sheet.ts`.

- Both Admin Print Desk (`/admin/orders/print`) and Partner Print Desk (`/dropshipper/orders/print`) share `PrintDocuments` and `downloadPrintSheets`, supporting **Horizontal A4 (`layout=a4`, 297×210mm)** and **Horizontal A5 (`layout=a5`, 210×148mm)** invoices (with balanced left/right padding), **80mm Thermal** invoices (preserved for partner thermal printers), **Packing Slip** (items & quantities only, no prices), and thermal **2×3 inch (`layout=label2x3`)** & **3×3 inch (`layout=label3x3`)** parcel labels. Legacy `kind=label&layout=thermal80` URLs gracefully fall back to `label2x3`.
- Both Invoice and Parcel Label QR codes encode the **Invoice ID / Order Number** directly (`invoiceQrValue(order)`) rather than a shop URL for instant warehouse/courier barcode-scanner lookup.
- Dropship orders automatically render with partner shop name, logo (text fallback when missing), helpline phone, optional address, and plan-gated `"Powered by Implesia"` footer (`hidePoweredBy`), with zero Implesia branding or internal wholesale/cost prices. Retail orders keep the Implesia invoice branding.
- The dropshipper catch-all BFF forwards `notification-preferences`, `onboarding`, and `marketing-kit`. A prefix that is not on that allowlist is 404 and never reaches the Mart API.

## Marketing Kit per Product (Phase 4 / F2)

Code: `lib/mart-api/dropshipper-marketing.ts`, `app/dropshipper/_components/catalog-share-kit-modal.tsx`, `app/dropshipper/page.tsx`, `app/s/[slug]/_components/store-marketing-beacon.tsx`.

- Partner catalog items open the full Marketing Kit modal via `/api/dropshipper/marketing-kit/products/{id}` with 3 Bangla caption templates, editable text, remembered custom footer (`PATCH /api/dropshipper/marketing-kit/footer`), 1-click `.zip` download, 1-click social shares (Facebook, WhatsApp, Messenger, Copy Link, Web Share) with UTM links built via `buildStoreBaseUrl` (`/s/{slug}` or future custom domain), and per-product Shares/Visits/Orders stats.
- Storefront layout mounts `StoreMarketingBeacon` to store first-touch UTM params in `sessionStorage` and fire a single deduped `POST /api/v1/public/stores/{slug}/marketing-visit` beacon when landing on a product or landing-funnel page with `?utm_campaign=kit`. Storefront checkout and landing funnel attach the stored first-touch UTM fields to `createPublicStoreOrder`.
- Storefront product pages emit OpenGraph + Twitter `summary_large_image` tags with absolute image URLs for rich Facebook/WhatsApp previews.
## Scheduler, Plan Expiry Hold & Nightly Summary (Phase 3B)

Code: `app/admin/dropshipping/scheduler/page.tsx`, `app/dropshipper/_components/dropshipper-shell.tsx`, `app/s/[slug]/checkout/_components/store-checkout-view.tsx`, `lib/mart-api/admin-dropshipping.ts`.

- Admin `/admin/dropshipping/scheduler` (RBAC `dropshipping:read`/`write`) controls `subscriptionExpiryPolicy` (`downgrade_to_free` vs `hold_new_orders`), `subscriptionGraceDays`, `expiryReminderDays`, `pendingPartnerRemindHours`, `pendingPartnerAutocancelHours`, `launchFreeMode`, and per-job enable/schedule/manual run (timestamps displayed in `Asia/Dhaka`).
- When a partner's `EffectivePlan.order_hold_active` is true, `DropshipperShell` renders an order-hold banner with a Renew CTA (`/dropshipper/billing`) while noting that in-flight orders, settlements, and withdrawals continue normally.
- When `PublicStorefront.orders_on_hold` is true, `/s/[slug]/checkout` shows a polite bilingual hold banner with the shop's phone contact and disables order submission.
## Admin Dropshipper Management Console (`feat/admin-dropshipper-console`)

Code: `app/admin/_config/nav.ts`, `lib/mart-api/admin-dropshipper-console.ts`, `app/admin/dropshipping/`.

- Sidebar organizes dropshipping management under `"Dropshipper"` (RBAC module `dropshipping`) with nested links while preserving every legacy `/admin/dropshipping/*` URL.
- Partner detail (`/admin/dropshipping/partners/[id]`) uses deep-linkable `?tab=summary|orders|subscription|wallet|kyc|store|activity|notes` tabs.
- Subscriptions overview (`/admin/dropshipping/subscriptions`) displays MRR estimate, monthly revenue, and a sortable/filterable expiring directory (7/14/30 days) with `.xlsx` export.
- All list and report views (partners, orders, subscriptions, activity log, wallet adjustments, partner performance, inventory demand) support server-side pagination, filtering, and `.xlsx` export with Asia/Dhaka timestamps and `৳` Western digits.
## Dropship Inventory Reports & Catalog Excel Import (`feat/dropship-inventory-reports`)

Code: `app/admin/dropshipping/inventory/page.tsx`, `lib/mart-api/admin-dropship-inventory.ts`.

- Admin `/admin/dropshipping/inventory` (RBAC `dropshipping:read`/`write`) provides 4 tabs: Demand vs Stock (with configurable lead days, days of cover, and reorder qty), Partner Products, Stock Held by Awaiting-Partner Orders (linking directly to orders), and Catalog Excel Import (blank `.xlsx` template → row-by-row validation preview → confirm → one-click undo).
- Every report tab supports `.xlsx` download. Out-of-stock errors on partner storefronts map via `out_of_stock` in `lib/i18n/messages.ts`.
## Dropshipper Portal UX (Phase 4B)

Code: `app/dropshipper/_config/nav.ts`, `app/dropshipper/_components/dropshipper-shell.tsx`, `app/dropshipper/_components/onboarding-checklist-card.tsx`, `app/dropshipper/_components/wallet-timeline-and-payout-card.tsx`, `app/dropshipper/_components/billing-history-card.tsx`, `app/dropshipper/_components/catalog-share-kit-modal.tsx`, `app/dropshipper/catalog/page.tsx`, `app/dropshipper/orders/page.tsx`, `app/dropshipper/billing/page.tsx`, `app/dropshipper/wallet/page.tsx`.

- Sidebar navigation is organized into two groups: non-collapsible **Core** (`মূল`: Dashboard, Catalog, Orders, Wallet, Help) always open, and collapsible **More Tools** (`আরও টুলস`) collapsed by default unless the current route belongs to it. Every existing portal route remains reachable.
- Dashboard mounts a 7-step Quick Start Checklist backed by `GET /api/dropshipper/onboarding` (dismissible, with optional admin-configured Help Video URL).
- Wholesale Catalog supports single **Add to my store**, multi-select **Add Selected to Store**, suggested profit preview, and **Share Kit** (image download, Bangla Facebook caption, WhatsApp share text with `৳` Western-digit price & store link).
- Orders page displays a live **Auto Order Transfer ON/OFF** indicator (with lock reason if admin-locked), clear status badges, and checkboxes + **Bulk Confirm & Send** for `pending_partner` orders.
- Billing page shows hold status/reason when suspended and mounts unified **Payment & Renewal History** matching admin records.
- Wallet page displays the live profit-unlock timeline (`Delivered -> Pending N days -> Available -> Withdraw`) and a read-only Verified Payout Account with **Request Change** workflow.
## Public Dropshipping Landing (Phase 5A)

Code: `app/(client)/dropshipping/page.tsx`, `app/(client)/dropshipping/_components/dropshipping-landing-client.tsx`, `lib/dropshipper-storefront/p5a-landing-content.ts`, `app/(client)/dropshipping/opengraph-image.tsx`, `app/sitemap.ts`.

- Opens in Bangla by default with a one-click `বাংলা / EN` switch backed by Phase 1 `useI18n()`, and supports `?lang=en` with per-language metadata and `hreflang` alternates (`bn-BD`, `en`, `x-default`).
- Earnings calculator uses safe public catalog preview items (`GET /api/v1/public/dropshipping/catalog-preview`) or admin-configured defaults — never displays or computes exact wholesale cost — and explicitly discloses that customers pay delivery and RTO parcels incur a courier charge.
- Plans display respects live `launch_mode_enabled` banners and `is_price_tbd` ("শীঘ্রই ঘোষণা" / "Price TBD") while keeping the Starter plan free.
- Trust section displays only real business details, live phone/WhatsApp from `getPublicSiteContact()`, live `active_catalog_count`, and `active_partners_count` only when `>= 10` (no fake testimonials).
## Storefront Dropshipping Navigation, Home Strip & Apply Wizard (Phase 5B)

Code: `lib/dropshipper-storefront/nav-injection.ts`, `lib/mart-api/header.ts`, `lib/mart-api/footer.ts`, `app/(client)/_components/home/home-dual-strip.tsx`, `app/(client)/page.tsx`, `app/(client)/register/page.tsx`, `app/(client)/login/page.tsx`, `app/dropshipper/apply/page.tsx`.

- `listPublicHeader` and `listPublicFooter` append a built-in `"ড্রপশিপিং"` (`/dropshipping`) item (and `"আমাদের সাথে ব্যবসা করুন"` footer section) ONLY when no enabled CMS item already points to `/dropshipping`. Saved CMS menus are never overwritten.
- Home page renders `<HomeDualStrip />` below `<HeroSection />` when `dropshipping_settings.enabled && show_home_dual_strip !== false`.
- `/register` offers two paths (`"আমি কিনতে চাই"` / `"আমি ড্রপশিপার হতে চাই"`); choosing dropshipper requires email and routes to `/dropshipper/apply` after signup. `/login?next=/dropshipper/apply` displays a short context banner.
- `/dropshipper/apply` guides partners through 3 short steps with a progress bar, explains why NID is needed and that photos are stored privately, auto-saves non-sensitive draft text locally, and shows admin-configured review time + next steps on the pending screen.
## Admin Dropshipping Automation & Risk UI (Phase 6A)

Code: `lib/mart-api/admin-dropship-automation.ts`, `app/admin/dropshipping/pricing/page.tsx`, `app/admin/dropshipping/payouts/_components/payout-batch-toolbar.tsx`, `app/admin/dropshipping/partners/page.tsx`, `app/admin/dropshipping/settings/page.tsx`, `app/admin/orders/_components/orders-list.tsx`.

- `/admin/dropshipping/pricing` previews wholesale (`Cost + X%` or `Retail - Y%`) and min-sell diffs with missing-cost warnings before applying, and supports one-click undo of any recorded batch plus bulk enable/disable dropshipping.
- `/admin/dropshipping/payouts` exports pending payouts to `.xlsx` (bKash/Nagad/Rocket/Bank + blank `trx_id`) and supports Bulk Mark Paid via manual per-row TrxID entry or `.xlsx` upload with row-by-row validation preview.
- `/admin/dropshipping/partners` shows `RTO %`, `Cancel %`, and an advisory `Auto-Transfer Eligible` pill (never auto-enables auto-forward).
- `/admin/orders` Order Desk shows an amber `Call to Confirm` flag on the first N orders of new partners.
- `/admin/dropshipping/settings` provides bilingual (EN/BN) helper text (`DROPSHIPPING_SETTING_HELPERS`) for every setting and an optional Auto-Suspend threshold (default OFF, with Dry-Run Risk Check).

## Badges

Code: `lib/mart-api/badge-rules.ts`, `lib/mart-api/badges.ts`, `app/admin/badges/`.

- Name max 32 characters; at most 8 badges per product; tones `primary`, `gold`, `dark`, `alert`, `soft`, `soft-gold` (mapped to brand classes in `BADGE_TONE_CLASS`).
- Product cards show at most 2 badges (`CARD_BADGE_LIMIT`); the product page shows all active ones.
- Built-in badges and badges in use cannot be deleted; the UI offers switching them off instead (the API returns 409).

## Products: drafts and published

- A product can be saved as a draft with only a name.
- Publishing needs a price (unless it has variants), a category and a main image; the form shows the missing fields.
- Drafts never appear on the storefront (the API filters them).

## Inventory (admin)

Code: `lib/admin/inventory.ts`, `lib/mart-api/inventory.ts`, `lib/mart-mock/inventory.ts`, `app/admin/inventory/`, `app/admin/products/_components/product-stock-panel.tsx`. The storefront does not import these modules.

- Staff roles come from `GET /api/v1/auth/me` (`viewer`, `editor`, `superadmin`) and are kept on the admin session. A viewer can open the inventory pages, export, download a template, and preview an import. Create, edit, confirm import, Record opening stock, and Adjust stock need an editor or superadmin. A session with no role stored is not treated as a viewer.
- Suppliers have a name (required, 160), phone (40), address (500) and note (500). There is no delete.
- A purchase needs a supplier, an Asia/Dhaka calendar date (`purchased_on`), and 1–100 lines. Invoice number and note are optional (64 and 500). Each line is `product_id`, quantity of 1 or more, and `unit_cost` (non-negative `numeric(12, 2)`). A product that tracks stock per option also needs that option's `variant_id`. The new-purchase search lists one row per option (the list card only says `has_variants`, so the form loads the product to read the options). The same product can be several lines when the options differ. The same option is not added twice. The JSON body sends `variant_id` and does not send `sku`. A line with no option is refused before save. The form shows a line total and a grand total from the numbers the user typed. `PurchaseRead` has no total; the list sums `quantity × unit_cost` of the returned lines for display only.
- The server, not the browser, sets `cost_price` to the weighted average when a purchase is saved and increases on-hand stock. The product panel refetches `quantity` and `cost_price` from the admin product after an adjustment, and whenever the product page loads. The mock applies the same formula so that refetch works while the ledger routes are missing.
- Stock movements are insert-only. `movement_type` is `opening`, `purchase`, `sale`, `return`, `cancel`, or `adjustment`. The history table shows `product_title`, signed `quantity`, and `actor_id` (the API does not return a name or email). `sku` is filled for a variant movement.
- Adjust stock posts `{ product_id, variant_id?, quantity, reason }`. `quantity` is a non-zero signed difference. Reason is required (500) and is stored as the movement note. A product that tracks stock per option requires `variant_id`: the dialog asks which option, and a plain product omits the field. The response is the movement, not the new balance. The panel then refetches the product and writes that option's new quantity back onto the form.
- `POST /opening-stock` records one opening movement per tracked product or variant and does not change the count. It is idempotent (`created`, `already_recorded`, `untracked`). An opening import must quote the current stock or leave quantity blank; it does not change the number. A second opening is rejected.
- Low stock: on-hand quantity at or below `LOW_STOCK_THRESHOLD` (5), including zero. There is no admin setting for this yet. A blank catalog quantity (made to order) is not low stock. Customers never see cost price, unit cost, or these admin stock tools.
- Dates and times on these pages use Asia/Dhaka. "This week" on the stock history page is Monday–Sunday. "This month" there is the calendar month. Custom from/to dates are inclusive. A timestamp just after Dhaka midnight belongs to the new Dhaka date, not the previous UTC date.
- Excel import is two steps. Preview (`POST /imports/preview`) saves nothing and returns `rows[]` of `row`, `valid`, `action`, `errors`, and `summary`. Confirm saves every valid actionable row in one transaction and returns `saved` and `skipped`. The toast is "N rows saved. M skipped." The same file bytes are a 409 conflict (`error.code` `conflict`, `details.file_hash`) until the editor confirms the re-import.
- Export Excel is `products`, `purchases`, or `movements`. The API date filter is `date_from` and `date_to`. Product and movement-type filters stay on the stock history list; they are not export query parameters. There is no supplier workbook.

## Admin cost price (কেনা দাম)

Code: `lib/admin/cost-price.ts`, `app/admin/products/_components/product-form.tsx`. The storefront does not import this module and does not read `cost_price`.

- Optional. The field sits next to the selling price. Empty is sent as `cost_price: null`, which clears a saved cost. Leaving the field out of a PATCH keeps the stored value (the form always sends the current value). A negative number, letters, more than two decimal places, or a value above 9,999,999,999.99 (`numeric(12, 2)`) is shown under the field and blocks Save draft and Publish. Nothing invalid is sent.
- Bengali digits are accepted. A trailing dot (`10.`) is the whole taka. Admin reads return a JSON number (the float of that decimal, so `12.50` is `12.5`) or `null`. A decimal string is still shown if one arrives.
- Margin uses the Shopify convention: percent of the **selling price**, not markup on cost.
  - profit taka = selling price − cost price
  - margin % = profit taka ÷ selling price × 100 (nearest 0.01; no percent when the selling price is 0)
- The selling price in that formula is the quantity-1 price after the base discount. On a product with variants it is the lowest active variant price (the same price the product list shows). Green (`--color-success`) when profit is above 0, red (`--color-error`) when it is below 0.
- Customers never see the cost or the margin. Only the admin product create/update/read payload carries `cost_price`.

## Admin new-order alerts

Code: `lib/admin/order-alerts.ts`, `lib/mart-api/order-alerts.ts`, `lib/mart-mock/order-alerts.ts`, `app/admin/_components/order-alerts/`. The storefront does not import these modules. Not live until `GET /api/v1/admin/orders/new` answers (backend PR #14).

- Signed-in staff on any admin page except `/admin/login` poll that route. A visible tab waits 25 seconds. A hidden tab waits 3 minutes and polls as soon as it is shown again. After an error the wait doubles, up to 5 minutes. HTTP 401 (anonymous or not staff) stops polling and the existing admin client clears the session. HTTP 422 (limit outside 1..50) backs off and does not switch to the mock. The client never sends a limit outside 1..50.
- One browser tab holds the poll lock. The lock is stale after 10 seconds without a heartbeat (every 3 seconds). A visible tab takes the lock from a hidden leader. That tab broadcasts each result. The others update from the broadcast, or from `localStorage` if `BroadcastChannel` is missing.
- The first response, when this browser has no cursor yet, is remembered and not announced. After that, a row counts as new only when its `created_at` is later than the cursor. The cursor becomes the response `now`. Rows are newest first. `id` is a UUID. `payment_method` is `cod` (Cash on delivery) or `bangla_qr` (Bangla QR). Anything else is ignored. The order link is `/admin/orders/<id>`.
- Unread orders add a count to the Orders Management item in the sidebar and `(N)` to the tab title. **সব পড়া হয়েছে** clears the unread count and leaves the recent list (up to 20). Sound on/off and volume are stored in this browser. The browser's notification permission is not stored; the popover shows `granted`, `denied`, `default`, or `unsupported`.
- Sound and the browser notification run once per order, on the tab that claimed it. A toast on that tab names the order number and the ৳ amount (thousands separators) and links to the order. If the browser blocks playback, the bar **শব্দ চালু করতে ক্লিক করুন** unlocks it. Times in the list are relative, using the Asia/Dhaka calendar day.
- Customers never see this. Nothing is polled on the storefront.

## Order delivered and returned times

Code: `lib/admin/order-timestamps.ts`, `app/admin/orders/[number]/page.tsx`.

- The admin order page shows **Delivered** (`delivered_at`) and **Returned** (`returned_at`) in the progress timeline. Packed sits between confirmed and shipped.
- Admin `OrderRead` (list, detail, status update, and the response from placing an order) always includes both: an ISO 8601 UTC timestamp such as `2026-11-09T08:30:00+00:00`, or `null`. The page formats them in Asia/Dhaka as `09 Nov 2026, 2:30 PM`. Null or unreadable is "—".
- Each timestamp is set once, the first time the status becomes delivered or returned, and is not replaced later. Returning an order keeps `delivered_at`. Public order lookup does not include either field. It does include `timeline` (`status` and `at` only). The storefront type does not read `delivered_at` or `returned_at`.

## Admin orders management

Code: `lib/admin/orders-desk.ts`, `lib/admin/customer-report.ts`, `lib/admin/barcode.ts`, `lib/mart-api/orders-desk.ts`, `lib/mart-api/customer-report.ts`, `lib/mart-mock/orders-desk.ts`, `app/admin/orders/`. The storefront does not import these modules. Not live until `GET /api/v1/admin/orders/overview` answers (backend PR #18). `docs/ROADMAP.md` is not in this repo.

- The sidebar group is Orders Management: Overview (`/admin/orders`), Create Order (`/admin/orders/new`), Order List (`/admin/orders/list`), Ready to Pack (`/admin/orders/ready-to-pack`), and Customer Report (`/admin/orders/customer-report`). An old list URL such as `/admin/orders?status=new` or `?lane=transit` redirects to the list (`lane=transit` becomes `scope=transit`). The order page stays `/admin/orders/<uuid>`, including the new-order alert and the dashboard recent-order links.
- Statuses are `new`, `confirmed`, `packed`, `shipped`, `delivered`, `cancelled`, and `returned`. Confirmed is the ready-to-pack queue. Allowed moves: new → confirmed or cancelled; confirmed → packed or cancelled; packed → shipped or cancelled; shipped → delivered or returned; delivered → returned. Cancelled and returned are final. The buttons use `next_statuses` when the API sends that array. Cancel and return are status changes. The browser asks for confirmation first, because stock goes back. Nothing is deleted.
- `origin` is `online` or `offline`. `call_status` is `not_called`, `confirmed`, `no_answer`, or `fake`. The list can filter by it, and the order page can set it. A customer history badge shows total orders, delivered, and returned plus cancelled for that phone. `duplicate_warning` means another order with the same phone was created within 24 hours.
- Offline create (`POST /api/v1/admin/orders/offline`) sends `Idempotency-Key` (the same key is reused until the save succeeds). Payment methods are cash, bKash, Nagad, card, and due. The browser does not send a total. A price left as the catalog price is omitted so the server applies quantity tiers. A blank delivery charge is omitted so the server uses the zone fee. The public quote is used only as a preview when every price is untouched, the discount is 0, and delivery was not typed. Anything else is labelled Estimate. The saved order is the server response. A low-stock refusal shows the server message. This page does not send analytics.
- The list has status tabs with `status_counts`, filters, search, pagination, and a selection for bulk status and bulk print. Ready to pack lists confirmed orders. Print asks for invoice, label, or both, draws a Code 128 barcode and a QR in the page, and uses the browser print dialog (Save as PDF). The invoice is A4 and the label is 4×6. One order is one page. After the dialog, `POST /admin/orders/printed` records the print. Reprint is allowed. Mark packed uses the bulk status route.
- The invoice shows Invoice ID (`INV-` plus the eight characters of the order number), the order number on its own line, the created date and time in Asia/Dhaka, the estimated delivery date (`YYYY-MM-DD` from the print route, shown as `18 Nov 2026`), the customer name, phone, email only when the value is not blank, and `full_address`. Each line shows the product name, `variant_label`, SKU, the 8-character product id, quantity, unit price, and line total. Courier and tracking ID are printed when present. The footer is the order-number barcode plus a QR labelled “আমাদের shop দেখুন”. That QR is the storefront origin from `NEXT_PUBLIC_SITE_URL` (`https://mart.implesia.com` when the variable is unset). The label shows the order-number barcode, a small invoice ID, name, phone, address, the COD amount (`due_amount`) in bold, the item count (sum of quantities), courier and tracking ID, the order date, and a QR to `{origin}/order-status?number={order_number}`. The label does not show email, SKU, product ID, or the item lines.
- While an order is new, items, quantity, price, discount, and delivery can be replaced with `PUT /admin/orders/{id}/items`. Totals and stock come back on the order. Courier name, tracking number, and the note are saved with `PATCH`.
- Until the overview route answers (404, 501, 5xx, or the API cannot be reached), and only while stand-ins are allowed, `lib/mart-mock/orders-desk.ts` fills these screens. Optional `NEXT_PUBLIC_ORDERS_DESK_MOCK=1` forces that mock. It is not set in production. A 401 or 422 is shown and is not replaced by the mock.
- Customer Report (`/admin/orders/customer-report`) looks up one phone with `GET /api/v1/admin/customers/report?phone=`. The phone uses the same Bangladesh mobile rule as offline create (`01[3-9]` plus 8 digits; `+880`, `880`, spaces, dashes, and Bangla digits are accepted and stored as `01XXXXXXXXX`). An invalid number is not requested. A valid search writes `?phone=` so the report can be shared. The page shows total orders, delivered, cancelled plus returned, the API `success_rate` (a percent, or "—" when null), total spent, online versus offline, first and last order (Asia/Dhaka), a status breakdown, and each order linked to `/admin/orders/<id>`.
- Courier history is the report's `courier_check`. Combined success rate and `risk_level` (`low` green, `medium` amber, `high` red, `unknown` grey) are shown as the API sent them. The browser does not recompute the rate or the risk. `enabled: false`, no providers, or every provider `not_configured` shows "Courier API এখনো যুক্ত করা হয়নি". A provider `error` shows `error_message`. `unverified` says the provider did not confirm the result. `stale: true` says the saved check is out of date. **Check again** calls `POST /api/v1/admin/customers/report/courier-check?phone=` and replaces only `courier_check`. Failures use `{ "error": { "code", "message" } }` and stay on the page.
- `CustomerRiskBadge` on the order page and on Create Order (after the phone has been still for 400ms) shows past orders, the success rate, and the courier risk only when `checked_at` is set. It links to the full report. A failed lookup shows nothing and does not disable create or any other control. These admin screens do not send analytics.
- The report uses the orders-desk mock gate. While that stand-in is on, `01712345678` is a fixed preview (mixed statuses, Steadfast ok, Pathao error, Paperfly not configured, stale). Any other phone is built from the local desk orders; a number with none returns an empty summary and `enabled: false`. Check again on a configured mock clears `stale` and sets `checked_at` to now. When the desk is live, a missing report route is shown as an error and is not replaced by the preview. No new environment variable.

## Create errors contract

- `POST /api/v1/admin/products` returns `{"errors": [{"field","message","fix"}]}` (Bengali) with 400/409/500. The form maps each `field` to its input and shows `message` + `fix`. A rejected `cost_price` uses `field: "costPrice"`.
- `PATCH` still returns the default `{"error": {...}}` envelope (422, English); the form shows that message as a general error (see TODO.md). A negative `cost_price` on update is one of those 422s.

## Product media (gallery, video, YouTube)

Code: `app/admin/products/_components/product-content-fields.tsx`, `lib/mart-api/products.ts`, `lib/mart-api/youtube.ts`.

- Gallery "+ Add" menu: Image, Video, YouTube link. At most 12 gallery items.
- Images: JPG, PNG, WEBP or GIF, up to 5 MB. AVIF is refused before upload ("Use a JPG, PNG, WEBP, or GIF image.").
- Videos: MP4 or WEBM, up to 50 MB each (API limit). At most 100 MB of new video per save; above that the save stops with "Too many new videos to upload at once…".
- YouTube: a YouTube link or 11-character id; saved as the id. The thumbnail shown is YouTube's `hqdefault` image.
- Home Showcase: rows and pinned products come from `/api/v1/home/showcase` (published products only). A row with no visible products is hidden; if no row has any, the whole section is hidden. Category auto-rows are used only when the showcase API cannot be read.
- Home Trending: the showcase row with key `gadgets` (`TRENDING_ROW_KEY`) is shown right under the hero as a scrollable tile strip; the remaining rows stay as product-card grids below the promo banner. Admin › Showcase "Add product" lists only published products from any category; the button is disabled only when every published product is already in that row.
- Custom thumbnail (videos and YouTube only): "Add thumbnail" / "Change thumbnail" / "Remove" under the tile, same image rules as photos. New thumbnails go up as `thumbnails` files with `thumbnail_targets` (the item id, or `video:<n>` for a video uploaded in the same save); a removed one is sent as an empty `thumbnail` and the API deletes the file.
- Storefront: a video/YouTube item with a custom thumbnail shows that image with a ▶ button and starts playing when pressed. Without one, YouTube uses `hqdefault` and a video its first frame, as before.
- Freshness: product pages are `force-dynamic` and every API fetch is `no-store`; media URLs are unique per upload. Admin changes appear on the next page load.
- Save: existing gallery items are sent in the JSON payload and new files as multipart parts; the API appends new uploads after existing items, so order can change after save.
- Empty gallery items are dropped on save (`cleanProductContent`): images/videos need a `src`, YouTube items need a `youtubeId`.
- The main image falls back to the first gallery photo, never a video.

## Home video/media section

Code: `app/(client)/_components/home/media-section.tsx`, `app/admin/home/_components/media-editor.tsx`, `lib/home-media-view.ts`, `lib/mart-api/home-media.ts`.

- One section, directly above the testimonials. Shown only when the API returns it (Active, heading set, and usable media for the chosen type); otherwise nothing is rendered.
- Media type: Image (needs alt text), Video (MP4/WEBM up to 50 MB; optional thumbnail used as the poster) or YouTube (watch / youtu.be / shorts / embed link or id, stored as the id; optional thumbnail, else YouTube `hqdefault`). YouTube loads only after ▶ is pressed, from `youtube-nocookie.com`.
- Button: optional (toggle). Needs text and a link that is a site path (`/…`, no `//` or `..`) or `https://`. `http://`, `javascript:` and others are refused in the editor and by the API. A turned-off button is never shown.
- Saving uploads newly picked files first, then saves. The API keeps only the chosen type's files and deletes replaced or dropped ones.
- Freshness: home page is `force-dynamic`, the fetch is `no-store` and the API sends `Cache-Control: no-store`, so a save shows on the next page load.

## SEO

Code: `lib/seo.ts`, `lib/site-seo.ts`, `lib/mart-api/site-settings-public.ts`, `lib/mart-api/site-settings.ts`, `app/admin/site/seo/`, `next.config.ts`, `app/admin/products/_components/product-seo-fields.tsx`.

- Every page builds its metadata with `pageMetadata()`: own canonical, `og:url`, `og:title`, `og:description` and twitter tags on top of `OPEN_GRAPH_DEFAULTS` (site name, `bn_BD`, default share image). The root layout sets no canonical or `og:url`.
- The home page and the default title, description, and title template come from `GET /api/v1/site/settings`, read in the root `generateMetadata` and the home page `generateMetadata`. That puts `<title>`, the meta description, `og:title`, `og:description`, and the Twitter title and description in the first HTML. Nothing in the browser sets the title. A null or blank field, a value over the API length (title 70, description 170, template 80), or a template that does not contain `%s` exactly once (and no other `%`) uses the built-in copy for that field. A timeout (3 seconds), a non-200 response, or a body that is not the settings object uses the built-in title, description, and `%s | Implesia Mart`.
- Built-in title: "Implesia Mart — অরিজিনাল গ্যাজেট ও ইলেকট্রনিক্স, সেরা দামে". Built-in description: gadgets and electronics, nationwide cash on delivery, a quality check before delivery, and paying after the product is in hand. Those delivery and payment lines are the same claims already on the storefront (hero trust line, FAQ, product page).
- Other pages already use the root title template, so a saved `seo_title_template` replaces `%s | Implesia Mart` on their `<title>` tags. Each page still sets its own Open Graph title.
- Admin › Site › SEO is for an editor or above. The form shows a Google-style preview, counters that warn past 60 characters (title) and 160 (description), and Save sends `PATCH` with all three fields (`null` when the field is empty). Clear, then Save, stores null and the storefront uses the built-in copy again. The page is under `/admin`, so it does not load storefront trackers.
- Until `GET /api/v1/admin/site/settings` answers, and only while stand-ins are allowed (`next dev`, or `NEXT_PUBLIC_ENABLE_MOCK=true` at build time), the form uses `lib/mart-mock/site-settings.ts`. Optional `NEXT_PUBLIC_SITE_SETTINGS_MOCK=1` forces that stand-in while stand-ins are allowed. The storefront never reads it. A 401 or 403 is shown and does not use the stand-in. A production build does not.
- Not indexed (robots tag, no canonical): checkout and order-status (`noindex, nofollow`), search (`noindex, follow`), 404 (`noindex`), admin.
- `htmlLimitedBots: /.*/` makes metadata render in `<head>` for every user agent (no streamed metadata in `<body>`).
- Product title = SEO title or product title; description = SEO description or the product description trimmed to ~160 characters; keywords = SEO keywords or the defaults. A trailing "| Implesia Mart" is removed before the site template adds it. The JSON-LD uses the same name and description.
- Admin limits: SEO title max 120 (counter warns above 60 incl. the brand suffix), meta description max 320 (counter vs 160), keywords max 500, slug `^[a-z0-9]+(-[a-z0-9]+)*$`, editable only on an existing product. Canonical product URLs stay `/products/<id>`; a slug (current or old) 308-redirects there.
- Site verification: `GOOGLE_SITE_VERIFICATION` (server-only, read on each request) adds `<meta name="google-site-verification">`. `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` is used only when that is empty. `NEXT_PUBLIC_BING_SITE_VERIFICATION` adds the Bing tag. Empty token = no tag.
- Sitemap: static pages, categories with published products (`/products?category=<slug>`), published products (`/products/<id>`, with images) and blog posts. `lastModified` only from real dates (API `updated_at`, blog publish date); none for static pages. Catalog API down → 5xx + log; category/blog API down → that section is left out + log. `/admin`, `/cart`, `/checkout`, `/order-status` and `/api` are not listed. There is no public cart or account page and no separate order-success URL (success is a state on `/checkout`).
- `robots.txt` disallows `/admin` (includes `/admin/cart`), `/cart`, `/checkout`, `/order-status` and `/api`.
- Product JSON-LD: `Product` with `Offer` (or `AggregateOffer` + one `Offer` per option), `priceValidUntil` = today + 365 days, shipping = highest enabled delivery charge, country BD, return policy 3 days / free / by mail. These are assumptions in `lib/product-structured-data.ts` (`RETURN_POLICY`, `PRICE_VALID_DAYS`); change them there if the shipping-returns policy changes. No ratings until real reviews exist.
- Catalog canonical: `/products` with only `category` and `page` (>1). A page past the last one 307-redirects (from `proxy.ts`) to the last page with the same filters; page counts change, so the redirect is temporary.
- Image alt: an empty gallery/main image description falls back to the product title on the storefront; the admin form says so.
- HSTS (`max-age=31536000`, this host only, no preload) is sent by `proxy.ts` on HTTPS responses.

## Delete and bulk delete

- Single delete uses the shared confirm modal (`app/admin/_components/confirm-delete.tsx`).
- Bulk delete on `/admin/products` (`lib/mart-api/product-bulk-delete.ts`):
  - A checkbox on every row and mobile card; the header checkbox selects all on the current page (indeterminate when some are selected).
  - Selection belongs to the current page and filter; changing either clears it.
  - A bar shows "N টা selected", Clear and "Delete selected" (max 100 per request).
  - "Delete selected" opens the confirm modal; nothing is deleted before confirm.
  - Result message, for example "1 product deleted · 1 skipped (already removed) · 2 could not be deleted". If nothing was deleted the result is shown as an error.
  - After the request the list reloads and the selection clears.
- Deleting a product keeps past orders (order lines keep name and price).

## Storefront analytics

Code: `lib/analytics/`. The storefront calls `track` / `trackPurchase` only. `/admin` does not mount the loader, and `track` ignores any `/admin` path.

- GA4 (`NEXT_PUBLIC_GA4_ID`, shape `G-…`) and Meta Pixel (`NEXT_PUBLIC_META_PIXEL_ID`, digits). An empty or malformed id turns that tracker off: no script, no event, no console message. The ids are read on the server per request and passed into the page. There is no consent banner; a tracker runs only when its id is set.
- Scripts load after hydration (GA4, `afterInteractive`) and at idle (Meta, `lazyOnload`). gtag is configured with `send_page_view: false`. The Meta snippet does not send its own PageView. One `page_view` / `PageView` is sent on each client route change, including the first load.
- Events, GA4 name = Meta name: `view_item` = `ViewContent` (product page), `add_to_cart` = `AddToCart` (after the cart API accepts the line), `begin_checkout` = `InitiateCheckout` (once, when checkout first has lines), `purchase` = `Purchase`. Currency is `BDT`. Payload carries product id, name, price, quantity, and for checkout/purchase the order total (`value`). Purchase also sends the order number as `transaction_id`.
- Every event has an id: GA4 param `event_id`, Meta option `eventID`. Non-purchase ids are random. The purchase id is `analytics_event_id` from the order-create response when that string is non-empty, otherwise `purchase_<order_number>`.
- Purchase is sent only after `placeOrder` succeeds, and only once per order number. The order number is kept in `localStorage` (`implesia.analytics.purchases.v1`), so a refresh, back navigation, or a later visit to that success state does not send it again. When the order has a coupon code, the purchase event also sends GA4 `coupon` and the same field on the Meta Pixel custom data. An order with no coupon omits it. `/admin` does not send events.
- `POST /api/v1/orders` includes `tracking: { fbp, fbc, event_source_url }`. `fbp` and `fbc` are the `_fbp` and `_fbc` cookies. If `_fbc` is missing but this visit had `fbclid` (this URL, or earlier in the same tab), `fbc` is `fb.1.<milliseconds>.<fbclid>`. A missing value is `null`. Older APIs that ignore unknown JSON fields keep working.

## Cart and checkout

- A guest stores only the cart token (`implesia.cart.guest.v1`) in the browser; the API holds lines, prices and delivery rates and identifies the cart by the `X-Cart-Token` header.
- When a customer signs in or registers (or restores a session while holding a guest token), `CustomerAuthProvider` automatically calls `POST /api/customer/cart/merge` with `{ guest_token }`, clears `implesia.cart.guest.v1`, and triggers `CartProvider` to reload the merged account cart. While signed in, `lib/mart-api/cart.ts` routes shop cart requests through `/api/customer/cart` (same-origin BFF with customer cookies) so cart changes persist to the account across devices; signing out switches back to guest cart mode and reloads cleanly.
- Checkout (`/checkout`, `/s/[slug]/checkout`, and `/s/[slug]/lp/[productSlug]`) uses a simplified 3-zone delivery selector (`Inside Dhaka`, `Dhaka Suburban` showing `Savar, Ashulia, Gazipur, Keraniganj, Narayanganj`, and `Outside Dhaka`) and 4 form fields (`Full Name`, `Mobile Number`, `Full Address`, optional `Order Notes` — no Email, District, or Area/Thana inputs). Checkout sends product ids, quantities, `delivery_zone`, and, when applied, `coupon_code`. The API sets price, stock, shipping, the discount, and the total. The browser never sends a discount amount.
- Storefront checkout is the only Turnstile surface. `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is read on the server per request. Empty (local/dev) renders no widget, does not load the Turnstile script, and `POST /api/v1/orders` omits `turnstile_token`. When the key is set, one widget loads lazily (`api.js?render=explicit`, once, script `afterInteractive`) in managed mode with appearance `interaction-only`, theme `light`, and action `checkout`. A slot narrower than 300px uses the compact size so the widget stays inside the card. Place-order waits up to 8 seconds for a token, keeps the form if none arrives, and shows the widget again after an error, expiry, or `turnstile_failed` so a retry can get a fresh token. The token is sent as `turnstile_token`. A failed create or an expired token clears it and calls `turnstile.reset` on that widget. The place-order button shows the API message for a 4xx, including a 400 such as "নিরাপত্তা যাচাই ব্যর্থ হয়েছে, আবার চেষ্টা করুন". The same `Idempotency-Key` is kept for the retry. Admin create-order and offline orders do not mount the widget and do not send the field.
- **Coupon code আছে?** Apply asks for a new quote and shows the server's discount line, free delivery, and the new total. A free-delivery coupon with discount 0 is labelled ফ্রি ডেলিভারি. Remove asks again without the code. An invalid code stays a successful quote and shows the Bangla `message`; it does not change the merchandise total. Once the mobile number is valid, the quote also sends `phone`, and a change to that number re-quotes while a coupon is applied (per-phone limit and first order). `?coupon=CODE` on any storefront page is stored in `sessionStorage` (`implesia.coupon.v1`) and filled in at checkout (cart and buy now). The same code is sent when the order is created. If it is no longer valid then, the create error (Bangla, HTTP 422) stays on the form and the order is not placed. A code is 3–32 letters, numbers, hyphens, or underscores.
- Before a zone is chosen, the checkout total is the server subtotal minus the server discount (delivery is still hidden). After a zone is chosen it is the server `total`. Bangla QR advance and due are the quote's `bangla_qr_options`, which the server builds from that discounted total. A live quote that omits `coupon` while a code was sent does not get a client-side discount; the form says the code could not be checked.
- Admin › Coupons (editor and above can write; a viewer is read-only): code (3–32 letters, numbers, hyphens, or underscores), percent or fixed value, a maximum discount for percent, minimum order (merchandise after the quantity discount, before the coupon and delivery), start and end in Asia/Dhaka, a total use limit, a per-phone limit, first order only, optional product and category limits (a category includes its subcategories), free delivery, and active. Status is active, inactive, expired, or scheduled. Reports › Coupons uses the same preset or from/to window as the other reports, lists uses, discount given, and sales, and exports that table to Excel. Product, category, and channel filters are hidden on that tab.
- An admin order that has `coupon_code` shows the code and `coupon_discount` on the payment summary. An older order with both null is unchanged. Printing an invoice or a packet label is under Orders Management (see below).
- Prices and discounts: a product has a regular price and a base % (the quantity-1 selling price). Quantity tiers give a % off the line total: `total = selling price × quantity`, `final = ceil(total − total × tier % / 100)` (always rounded up to whole taka), `discount = total − final`. A quantity without its own tier uses the nearest lower tier; no tier → no discount. The tier % is capped so base + tier ≤ min(max %, 99.99 %). The API sends a `pricing` block on the product page and on each cart line; `lib/mart-api/pricing.ts` (`priceLine`, `discountedTotal`, integer maths) uses it only to show prices instantly. The cart, quote and order totals always come from the API.
- Display: product page shows `qty × price = total − discount (x% ছাড়) = শেষ দাম final` only when a tier applies; a product without tiers shows just `qty × price = total`. Cart drawer and checkout show `price / পিস`, the base % and, when a tier applies, "পরিমাণে x% ছাড়: −৳discount" (discount = `unit_price × quantity − line_total`). All money is whole taka.
- Max quantity per line: the store-wide limit (Admin › Discounts, default 10) or the product's custom maximum, capped by stock. The API sends the result (`max_per_order`, `variants[].max_quantity`, cart `max_quantity`); selectors stop there, disable + and show "সর্বোচ্চ Nটি নেওয়া যাবে". Hard ceiling 1000 (`QUANTITY_CEILING`).
- Only reachable tiers are shown (tiers above that maximum are hidden).
- Checkout phone: Bangladesh mobile `01[3-9]XXXXXXXX`; `880…` / `+880…`, spaces, dashes and Bengali digits are accepted and sent as `01XXXXXXXXX` (the API normalises the same way).
- Order lookup (`/order-status`) needs the phone and exactly one of the order number or the courier tracking ID. The browser sends that pair and does not send both. `?number=` prefills the order number (an older `?order=` link still prefills it) so the customer only types the phone. A wrong phone, an unknown order number, and an unknown tracking ID all show the same Bangla sentence. The page shows the status timeline, courier and tracking, items (with the variant), totals, and the amount still due. The browser may remember a successful lookup locally. No new analytics event is sent from this page.

## Bangla QR payment

- One Payment QR for the whole store, managed at Admin › Site › Payment QR (upload, replace, remove). The public `GET /api/v1/site/payment` is read with `no-store`; no QR (or a failed call) hides every QR card and the checkout option.
- Product page: QR card with the hint text near the price / Add to Cart; tap opens a lightbox. It is information only; ordering still goes through checkout.
- Checkout methods: cash on delivery (default) and "Bangla QR" (only when the quote returns `bangla_qr_options`). Bangla QR = pay an advance of 25, 50, 75 or 100% now by scanning the QR, and the rest in cash on delivery.
- Advance = `ceil(total × % / 100)` whole taka, due = total − advance. The API computes the options and the stored amounts; the browser only shows them (`advanceSplit` is a display mirror).
- The transaction ID / sender number is required for Bangla QR (trimmed, 4–64 letters, digits, `+`, `-`). Cash on delivery sends no percent and no reference.
- The API rejects Bangla QR when no QR is set, a percent outside 25/50/75/100, or a missing/invalid reference (422, Bengali message shown on the form).
- The payment is not verified automatically: staff check the transaction ID in Admin › Orders › order detail (Payment section) before confirming.

## Sales reports (admin)

Code: `lib/admin/reports.ts`, `lib/mart-api/reports.ts`, `lib/mart-mock/reports.ts`, `app/admin/reports/`. The storefront does not import these modules. The API is the source of truth (backend PR #10, branch `cursor/admin-sales-reports-b0a9`).

- Any signed-in staff member, including a viewer, can open Reports and export. There is no write action on this page.
- The window is a preset or a from/to pair, never both. Presets match the API: This week is Monday through today, This month is the 1st through today, Last month is the whole previous calendar month. Custom dates are inclusive Asia/Dhaka days. A range longer than 366 days, a missing end date, or from after to is refused before the request.
- Sales, profit, products, delivery, and the trend count delivered orders by `delivered_at`. A later return keeps the sale on the delivery day. Profit and margin use only lines that have a cost. They are blank when every line in the window has no cost, or when there were no known-cost lines. Margin is profit divided by that known-cost revenue. Delivery charge is not part of profit.
- The summary cards compare the previous period of the same number of days. The page calls the same endpoints again with that from/to. The percent is "—" when the previous value is 0 or null, or the current value is null.
- Unknown-cost lines are not treated as zero cost. The warning names how many lines lack a cost and links to the product list, or to that product when one product is filtered.
- Stock on hand ignores the date range and the channel. Low stock is on-hand quantity at or below 5, including zero. A blank quantity (made to order) is not low stock. "No sale in 30 days" uses the API's `no_sale_since`.
- Stock movement shows the ledger totals. A sale quantity is negative. Closing is the opening balance plus opening, purchase, sale, return, cancel, and adjustment. Channel is not applied.
- Return rate is returned divided by delivered. It is blank when nothing was delivered. It can be over 100% when more orders were returned in the window than delivered in it.
- The trend grain defaults the way the API does: day up to 31 days, week up to 92, otherwise month. An empty day has profit 0. A day whose only sales have no cost has profit blank.
- The dashboard headline (the same seven figures and the trend chart) uses this API. Order activity, best sellers, recent orders, and areas still come from `GET /api/v1/admin/dashboard`, which remains editor-only. Its delivered count is orders whose `delivered_at` is in the window, including an order that was later returned.
- Customers never see these reports, the cost, or the margin.

## Dropship order routing & admin orders list

Code: `app/dropshipper/settings/page.tsx`, `app/admin/dropshipping/partners/page.tsx`, `app/admin/orders/_components/orders-list.tsx`, `lib/admin/orders-desk.ts`, `lib/mart-api/orders.ts`.

- Partner Shop Settings explains ON vs OFF in plain Bangla and English. When an admin has locked auto-forward OFF (`autoForwardLocked=true`), the checkbox is disabled and the admin's lock reason is displayed clearly.
- Admin › Dropshipping › Partners drawer shows the partner's auto-forward state (`ON` / `OFF` / `Locked OFF by Admin`) and lets `dropshipping:write` staff lock auto-forward OFF (reason required) or unlock it.
- Admin › Orders › Order List includes **Channel** (`Retail` / `Dropship`), **Partner Status** (`Awaiting partner` / `Sent to Implesia` / `Self-fulfilled`), and **Partner Shop** filters, and renders a red **`DO NOT PACK`** badge on every `pending_partner` order.

## Dropshipper private KYC / NID documents (Phase 0B)

Code: `lib/mart-api/dropshipper.ts`, `lib/mart-api/admin-dropshipping.ts`, `app/dropshipper/apply/page.tsx`, `app/dropshipper/apply/_components/dropshipper-apply-form.tsx`, `app/admin/dropshipping/partners/_components/admin-nid-viewer.tsx`.

- Neither `DropshipperProfile` nor `AdminDropshipperPartner` ever stores or displays public `/media/...` NID URLs; they expose only boolean presence flags (`hasNidFront`, `hasNidBack`, `hasLegacyUnmigratedNid`).
- During `/dropshipper/apply`, uploading `nid_front` or `nid_back` returns an opaque `upload_token` (submitted in `POST /api/dropshipper/apply`) plus a temporary signed `preview_url` (never passed through `mediaUrl()`). Rejected applicants returning to `/dropshipper/apply` load fresh owner-only previews via `GET /api/dropshipper/me/nid-urls`.
- Admin KYC drawers (`/admin/dropshipping/partners`) and 360 partner inspector (`/admin/dropshipping/partners/[id]`) render `<AdminNidViewer>`, which fetches short-lived signed URLs on demand (`<= 10 minutes`), displays the expiry time in Asia/Dhaka with a one-click **Refresh links** button, and flags unmigrated legacy records without exposing public URLs.
- The NID step on `/dropshipper/apply` runs a free in-browser soft check (Tesseract.js `eng+ben`) when the applicant picks a front or back photo. It looks for NID wording (English or Bangla) and a 10, 13, or 17 digit number that equals the typed NID. The result is advisory: a miss, a timeout, or an OCR error shows the active-locale warning ("পরিষ্কার NID ছবি দিন" or "Please upload a clear photo of your NID") and a re-upload button, and submit stays available. `passed` is sent only when both checks match; every other completed attempt is `needs_review`. No image means the fields are left off the apply body. The typed NID may be blank; any other value must be 10, 13, or 17 digits. Photos must be JPEG, PNG, or WEBP and at most 5 MB.
- `/admin/dropshipping/partners/[id]` shows that stored result beside the KYC status: green "NID check passed", amber "NID needs review", or neutral "Not checked" when the status is null (rows from before the check). Match details (keywords, number match, confidence, time) expand under the badge. Approving or rejecting a partner does not depend on the badge.

## Partner storefront Turnstile, delivery copy & public dropshipping copy (Phase 0A-2)

Code: `app/s/[slug]/_components/store-turnstile.tsx`, `app/s/[slug]/checkout/`, `app/s/[slug]/lp/[productSlug]/`, `lib/delivery-copy.ts`, `lib/dropshipper-storefront/dropshipping-copy.ts`, `app/(client)/dropshipping/`.

- **Turnstile on partner storefronts:** Both `/s/[slug]/checkout` and `/s/[slug]/lp/[productSlug]` read `NEXT_PUBLIC_TURNSTILE_SITE_KEY` per request (`connection()` + `readTurnstileSiteKey()`), mount `StoreTurnstile`, wait up to 8s for a token, send `turnstile_token` to `POST /api/v1/public/stores/{slug}/orders`, and reset the widget after a failed submit or expiry. When the site key is empty outside production, no widget renders and `turnstile_token` is omitted.
- **Single-source delivery ETA:** `lib/delivery-copy.ts` is the single source for delivery-time estimates matching the FAQ: inside Dhaka `24–48h` (`২৪–৪৮ ঘণ্টা`), outside Dhaka `24–72h` (`২৪–৭২ ঘণ্টা`). Product info, checkout, FAQ, shipping/returns, home FAQ, and partner storefront FAQ all import from this module.
- **Touch vs hover zoom prompt:** `ProductGallery` displays `"Hover to zoom"` only on devices matching `(hover: hover) and (pointer: fine)` and displays `"Tap to zoom"` on touch devices (where tapping the image opens the zoom lightbox).
- **Honest `/dropshipping` copy:** `/dropshipping` uses `pageMetadata()` (no duplicate `"| Implesia Mart"` suffix) and fetches `GET /api/v1/public/dropshipping/settings` dynamically to populate `buildDropshippingCopy(settings)` with live unlock days, minimum withdrawal, registration fee, manual bKash/Nagad/Bank payouts, KYC + admin approval, and shop name on invoice & shipping label.
- **No hardcoded custom-dress fallbacks:** `FALLBACK_ABOUT_DRESSES` is empty `[]`, and bundled SEO/about/sustainability/shipping/FAQ fallbacks describe electronics & gadgets only. Existing CMS/DB rows remain controlled solely through Admin.

## Partner storefronts: publish flow, draft preview & error handling (Step 1)

Code: `lib/mart-api/public-stores.ts`, `lib/mart-api/dropshipper-store.ts`, `lib/dropshipper-storefront/studio-state.ts`, `app/s/[slug]/*`, `app/preview/store/[slug]/page.tsx`, `app/dropshipper/storefront/page.tsx`, `app/dropshipper/_components/dropshipper-shell.tsx`, `app/admin/dropshipping/partners/*`.

- **Single source of truth for storefront URL:** Every link to a partner store uses `store.slug` from the API (`GET /api/dropshipper/store` or admin partner `storeSlug`). Never fall back to `profile.shopSlug`.
- **Server-state badge & explicit publish:** Storefront Studio displays `Live` (with Asia/Dhaka `publishedAt`) or `Draft` strictly from `savedStore.isPublished`, never from local edits. Unsaved edits show a warning banner and `beforeunload` prompt. Going live or unpublishing requires an explicit confirmation dialog calling `POST /api/dropshipper/store/publish` or `/unpublish`.
- **Owner-only draft preview:** While a store is in Draft, all Open / View Store / Live Store buttons display **Preview (draft)** and open `/preview/store/{slug}` (authenticated server-side to `/api/v1/dropshipper/store/preview*`, `robots: noindex, nofollow`, no tracking pixels, 404 to non-owners). Public `/s/{slug}` stays 404 until published.
- **Public loader error separation:** `getPublicStorefrontResult` returns `not_found` only on HTTP `404`. Historical slugs (`301`) redirect permanently to `/s/{targetSlug}` preserving subpaths. Upstream `5xx` and timeouts log to `console.error` (no secrets) and render the retryable bilingual `StoreErrorView` — never "Not Found".
- **Unpublish freshness:** `/s/[slug]` HTML stays ISR for 300 seconds and is purged by the `store:<slug>` tag. On Cloudflare Workers the store, product, and review JSON is read with `cache: "no-store"` and is not kept in the isolate data cache, so a purged page cannot be re-rendered from a published body and cached again. Node keeps the 300s tagged fetch cache. Draft preview, quote, checkout, and tracking stay `no-store` everywhere.
- **Admin diagnostic & partner overview:** `/admin/dropshipping/partners` and `/admin/dropshipping/partners/[id]` display the read-only `StorefrontDiagnosticCard`, `store.slug`, `Draft`/`Live`, Asia/Dhaka `published_at`, and `/s/{store.slug}` link.

## Phase 4A — Dynamic Plans, Launch Free Mode, History & Visible Feature Locks

- **Zero hard-coded prices:** `/dropshipping` and `/dropshipper/billing` render prices, quotas, and feature gates dynamically from the backend plans API. When a billing cycle is marked TBD (`monthly_price === null` or `yearly_price === null`), the UI displays `"শীঘ্রই"` (Bangla) / `"Coming soon"` (English) and disables purchase actions.
- **Launch Mode ("Free for all"):** Controlled from Admin › Dropshipping › Plans (`launch_free_mode`, `launch_notice_days`, `subscription_grace_days`). While ON, public pricing hides paid tiers and displays a Launch Offer banner; turning OFF shows the Asia/Dhaka notice countdown on `/dropshipper/billing` before soft-downgrading to Starter without data loss.
- **Visible locks, never hidden:** Storefront extra templates and ad-spend analytics remain visible on Starter with lock badges, value previews, and `"আপগ্রেড করুন"` CTAs to `/dropshipper/billing`.
- **Auditable partner history & admin grant:** `/admin/dropshipping/partners/[id]` displays Subscription Period History, Account Event Timeline, and an audited Grant/Extend/Change Plan modal (reason required ≥3 chars).
## Consolidated Dropshipping Rules Reference (Phases 0–6)

Single-place reference for all active dropshipping rules (mirroring backend `docs/BUSINESS_LOGIC.md`):

- **Order Routing & Auto Order Transfer:** When `auto_forward_orders` is ON and shared guards pass, storefront orders route to Implesia immediately (`sent_to_implesia`, `auto-forwarded`, single DROPSHIP alert). When OFF or admin-locked OFF (`auto_forward_locked`), orders stay `pending_partner` (marked `DO NOT PACK` in Admin Orders List, 0 Implesia alerts) until the partner clicks Confirm & Send (`partner-confirmed`).
- **Plans, History, Reminders & Hold:** Partners manage Free/Paid plans and view billing history in the portal. Scheduled bilingual expiry reminders warn before expiration; expired paid plans enter `hold` (blocking storefront publish and auto-forward until renewed).
- **Wallet, Payouts & Reports:** Profits unlock after `payout_unlock_days` (and `require_cod_reconciled` when enabled). Manual payouts (bKash/Nagad/Bank) enforce `min_withdrawal_amount`. Partner & admin reports show delivered revenue, wholesale cost, net profit, RTO rate, ad spend ROI, and live stock without exposing retail cost prices.

## Customer Self-Service, Product Feed & Quantity-Tier Display (Phase 6B)

Code: `app/api/customer/orders/[number]/{cancel,reorder,return}/route.ts`, `app/api/customer/returns/{route.ts,upload-photo/route.ts}`, `lib/mart-api/customer.ts`, `lib/mart-api/orders.ts`, `app/(client)/dashboard/orders/page.tsx`, `app/admin/orders/returns/page.tsx`, `app/(client)/products/_lib/tier-display.ts`, `app/(client)/products/_components/product-info.tsx`.

- **Self-Cancel:** Customers can cancel their own `"new"` orders from `/dashboard/orders` with a required reason; backend routes through canonical `order_service.update_order`.
- **Return / Replacement Requests:** Delivered orders within `RETURN_WINDOW_DAYS` (default 3) show a Return / Replacement modal with type selector, reason, and private evidence photo upload (never public URLs). Submitted requests appear in Admin → Orders → **Returns Queue** (`/admin/orders/returns`) and trigger an admin Telegram alert. **No automatic refunds are issued.**
- **Reorder ("আবার কিনুন"):** Adds published, in-stock items from past orders into the cart at current live prices and reports any out-of-stock/unavailable skipped items.
- **Quantity-Discount Display:** Product pages (`product-info.tsx`) display the **best 2 tiers** initially plus an `"আরও"` / `"more"` toggle when more than 2 tiers exist. Display only; pricing calculation logic in `lib/mart-api/pricing.ts` is unchanged.
- **Product XML Feed:** Backend exposes `GET /api/v1/feeds/products.xml` (published, in-stock, clean titles, BDT + `sale_price`, 60s cached) for Meta Commerce Manager and Google Merchant Center.



## Draft preview links, theme publish, and plan card copy (2026-12-13)

- Draft preview (`/preview/store/{slug}` and its subpaths) rewrites internal `/s/{slug}/...` links so they stay on the preview URL with the signed preview token. Live `/s/{slug}` pages keep ISR (`revalidate = 300`) and do not read cookies, headers, or the preview token.
- Store Pages saves visibility into the builder draft. **Publish Theme** calls the same theme publish as the editor. There is no per-page publish.
- Customer plan cards use live plan names. The Business badge is **Best value**. Ad-spend analytics stays locked unless `allow_ad_profit_analytics` is true (Growth and Business). The Business card does not list Priority Support or an Own Courier API. Its white-label line is only “Shop name & logo on invoice and parcel”.

## Phase 0 (MP00) — One-Click CMS Dropshipping Link & Order Delete Guard (2026-12-06)

- **Admin CMS Header & Footer Editors:** Display a `DropshippingMenuQuickAdd` card showing whether `/dropshipping` is already in the saved menu (detected by normalized path regardless of label or language). Clicking **Add Dropshipping link** appends `/dropshipping` idempotently without modifying or reordering saved items, and reveals an inline **Undo** action.
- **Order Delete Impact:** `OrderDeleteImpact` parses `canDelete` and `deleteBlockedReason` from the backend so dropshipping orders cannot be hard-deleted.
