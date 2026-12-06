# Changelog

New entries newest first. Every task adds an entry: date, what changed, files touched, and anything the backend repo (`implesia-mart-backend`) must change.

- **Phase 10 (Template Phase 3) — Three Free Templates Renderer Upgrades & Builder API Client (2026-12-06). Branch `feat/mp10-free-templates` (chained from `feat/gf-f4-verified-warranty`).**
  - Upgraded `StorefrontSectionRenderer` (`app/s/[slug]/_components/section-renderer.tsx`) to render `slider` hero controls (Flash Deal), `full_bleed` editorial centered hero + Playfair serif headings (Minimal Boutique), `split` hero (Modern Tech), and `density` spacing tokens (`compact` / `comfortable` / `spacious`), while preserving shared `is_verified` and `warranty_summary` slots across all templates.
  - Created typed BFF builder API client `lib/storefront-engine/builder-api.ts` covering templates, demo previews, draft save/discard/publish, apply-template, deterministic `resetBuilderDefaults`, version history/restore, preview tokens, custom pages, link targets, and storefront contact inquiries.
  - Files touched: `app/s/[slug]/_components/section-renderer.tsx`, `lib/storefront-engine/builder-api.ts`, `tests/mp10-free-templates.test.ts`, `docs/CHANGELOG.md`.

- **Phase 9 (F4) — Verified Badge, Product Warranty Terms & Warranty Claims UI (2026-12-06). Branch `feat/gf-f4-verified-warranty` (chained from `feat/gf-f3b-order-tracking`).**
  - Added `"warranty-claims"` to `DROPSHIPPER_BFF_PREFIXES` (`lib/dropshipper/bff-allowlist.ts`) and created `lib/mart-api/warranty.ts` client helpers for storefront, partner, and admin warranty endpoints.
  - Created storefront warranty claim status page `/s/[slug]/warranty-claim` (`page.tsx` + `store-warranty-claim-view.tsx`, `noindex`, Bangla-first, zero Implesia branding, store theme tokens).
  - Created partner Warranty Claims inbox `/dropshipper/warranty-claims/page.tsx` (partner-scoped, add note & forward to Implesia) and admin Warranty Claims queue + supplier-free claim-rate report `/admin/orders/warranty-claims/page.tsx`.
  - Files touched: `lib/dropshipper/bff-allowlist.ts`, `lib/mart-api/warranty.ts`, `app/s/[slug]/warranty-claim/page.tsx`, `app/s/[slug]/warranty-claim/_components/store-warranty-claim-view.tsx`, `app/dropshipper/warranty-claims/page.tsx`, `app/admin/orders/warranty-claims/page.tsx`, `tests/mp09-verified-warranty.test.ts`, `docs/CHANGELOG.md`.

- **Phase 8 (F3B) — Customer Order-Tracking Page on Partner Store Theme (2026-12-06). Branch `feat/gf-f3b-order-tracking` (chained from `feat/mp07-render-pdp`).**
  - Added `lookupPublicStoreOrderTracking` (`lib/mart-api/public-stores.ts`) and `getDropshipOrderTrackingLink` (`lib/mart-api/dropshipper.ts`).
  - Upgraded `/s/[slug]/order-status` (`page.tsx` + `store-order-status-view.tsx`) to support signed `?token=...` auto-lookup and `order_number + phone` lookup inside the store theme with Bangla + English status timeline, Asia/Dhaka timestamps, items & totals, delivery/courier summary, `noindex`, and zero Implesia branding (optional subtle `"Powered by"` controlled by `show_powered_by`).
  - Added **"Send Tracking Link"** modal on partner orders (`app/dropshipper/orders/page.tsx`) with ready-to-copy Bangla message and WhatsApp `wa.me` share link.
  - Files touched: `lib/mart-api/public-stores.ts`, `lib/mart-api/dropshipper.ts`, `app/s/[slug]/order-status/page.tsx`, `app/s/[slug]/order-status/_components/store-order-status-view.tsx`, `app/dropshipper/orders/page.tsx`, `tests/mp08-order-tracking.test.ts`, `docs/CHANGELOG.md`.

- **Phase 7 (Template Phase 2) — Schema-Driven Storefront Renderer, PDP Redesign, Grey-Image & Fake-Review Fixes (2026-12-06). Branch `feat/mp07-render-pdp` (chained from `feat/mp06-engine`).**
  - Created `StorefrontSectionRenderer` + `StoreProductCard` (`app/s/[slug]/_components/section-renderer.tsx`) rendering `/s/[slug]` from `store.published_version` with seamless legacy fallback, growth-feature slots (`is_verified`, `warranty_summary`), and zero fake reviews.
  - Fixed grey product boxes across storefront cards, PDP, related products, and cart drawer via `StoreProductImage` (`app/s/[slug]/_components/store-product-image.tsx`) and relative-path normalization in `lib/mart-api/media-url.ts`.
  - Removed hardcoded fake reviews (`Tanvir`/`Nusrat`/`Rafiqul`) from `shared.tsx`, all 3 legacy templates, and `landing-funnel-view.tsx`; wired real approved reviews from `GET /api/v1/public/stores/{slug}/reviews` (auto-hidden when empty).
  - Redesigned storefront PDP (`store-product-detail.tsx`) with tap-to-zoom gallery, save % badge, variants, quantity, live district delivery quote, highlights, specs table, Overview/Specs/FAQ/Reviews tabs (hiding empty tabs), related products, sticky mobile buy bar, and `"Ask on WhatsApp"`.
  - Added signed expiring draft preview support (`?token=...`) on `/preview/store/[slug]` and single-source-of-truth `buildStoreBaseUrl` (`lib/dropshipper-storefront/base-url.ts`).
  - Files touched: `lib/mart-api/media-url.ts`, `lib/mart-api/public-stores.ts`, `lib/dropshipper-storefront/base-url.ts`, `app/s/[slug]/_components/store-product-image.tsx`, `app/s/[slug]/_components/section-renderer.tsx`, `app/s/[slug]/_components/store-cart-context.tsx`, `app/s/[slug]/_components/templates/*`, `app/s/[slug]/lp/[productSlug]/_components/landing-funnel-view.tsx`, `app/s/[slug]/page.tsx`, `app/s/[slug]/products/[productSlug]/page.tsx`, `app/s/[slug]/products/[productSlug]/_components/store-product-detail.tsx`, `app/preview/store/[slug]/page.tsx`, `tests/mp07-render-pdp.test.ts`, `docs/CHANGELOG.md`.

- **Phase 6 (Template Phase 1) — Shared Storefront Section Engine Types & Registry Skeleton (2026-12-06). Branch `feat/mp06-engine`.**
  - Added shared TypeScript types (`lib/storefront-engine/types.ts`) and 23-section v1 registry skeleton (`lib/storefront-engine/registry.ts`) mirroring backend `SECTION_REGISTRY` and `StyleTokens` (no UI changes yet).
  - Extended `PublicStorefront` (`lib/mart-api/public-stores.ts`) with optional `published_version?: PublicStoreVersion | null`.
  - Files touched: `lib/storefront-engine/types.ts`, `lib/storefront-engine/registry.ts`, `lib/mart-api/public-stores.ts`, `tests/mp06-storefront-engine.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`.
  - Backend (`implesia-mart-backend`): `feat/mp06-engine` (migration `0139_storefront_section_engine.py`, `store_templates`/`store_versions`/`store_pages`, `/api/v1/dropshipper/store/builder/*`, and `scripts/backfill_storefront_versions.py`).

- **Fix dropshipper BFF allowlist for notification preferences and onboarding (2026-12-03).**
  - `GET`/`PATCH /api/dropshipper/notification-preferences` and `GET`/`POST /api/dropshipper/onboarding`, `/onboarding/dismiss`, `/onboarding/mark-shared` were rejected with 404 by `app/api/dropshipper/[...path]/route.ts` because those prefixes were missing from the allowlist. The partner notifications page and the dashboard checklist never reached the Mart API.
  - The allowlist now lives in `lib/dropshipper/bff-allowlist.ts` and includes `notification-preferences` and `onboarding`. Unknown prefixes and path traversal still return null (404).
  - Files touched: `lib/dropshipper/bff-allowlist.ts`, `app/api/dropshipper/[...path]/route.ts`, `tests/dropshipper-bff-allowlist.test.ts`, `docs/CHANGELOG.md`, `docs/API.md`, `docs/BUSINESS_LOGIC.md`, `docs/TODO.md`.
  - Backend (`implesia-mart-backend`): no new endpoint. These calls already expect `GET`/`PATCH /api/v1/dropshipper/notification-preferences` and `GET`/`POST /api/v1/dropshipper/onboarding`, `/onboarding/dismiss`, `/onboarding/mark-shared`.

- **Phase 3B — Admin Scheduler & Plan Expiry UI, Partner Order-Hold Banner & Storefront Checkout Hold (2026-12-02).**
  - Added `/admin/dropshipping/scheduler` (`app/admin/dropshipping/scheduler/page.tsx`) and linked it under Dropshipping in `app/admin/_config/nav.ts`: configure post-grace expiry policy (`downgrade_to_free` vs `hold_new_orders`), grace days, reminder days CSV, pending-partner remind & auto-cancel hours, Launch Free Mode, enable/disable & schedule each background job (Asia/Dhaka), trigger manual **Run Now**, and inspect recent job run history.
  - Extended `lib/mart-api/admin-dropshipping.ts` (`getAdminSchedulerJobs`, `updateAdminSchedulerJob`, `triggerAdminSchedulerJob`, plus Phase 3B settings fields), `lib/mart-api/dropshipper-hybrid.ts` (`order_hold_active` on `EffectivePlan` & `DropshipperSubscription`), and `lib/mart-api/public-stores.ts` (`orders_on_hold` on `PublicStorefront`).
  - Updated `DropshipperShell` (`app/dropshipper/_components/dropshipper-shell.tsx`) with a prominent order-hold banner and Renew CTA when `subscription.order_hold_active` is true (clarifying in-flight orders & withdrawals continue normally).
  - Updated `StoreCheckoutView` (`app/s/[slug]/checkout/_components/store-checkout-view.tsx`) to display a polite bilingual hold banner with shop phone contact and disable checkout submit when `store.orders_on_hold` is true.
  - Added `partner_orders_on_hold` in `en` + `bn` (`lib/i18n/messages.ts`), all new Phase 3B UI phrases (`lib/i18n/phrases.ts`), and unit tests (`tests/p3b-scheduler-expiry.test.ts`).
  - Files touched: `lib/mart-api/admin-dropshipping.ts`, `lib/mart-api/dropshipper-hybrid.ts`, `lib/mart-api/public-stores.ts`, `app/admin/dropshipping/scheduler/page.tsx`, `app/admin/_config/nav.ts`, `app/dropshipper/_components/dropshipper-shell.tsx`, `app/s/[slug]/checkout/_components/store-checkout-view.tsx`, `lib/i18n/messages.ts`, `lib/i18n/phrases.ts`, `tests/p3b-scheduler-expiry.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): migration `0128_scheduler_expiry_hold.py`, Redis-locked in-process scheduler, unified bilingual expiry reminders, `downgrade_to_free` / `hold_new_orders` policy, awaiting-partner 24h reminder + 48h auto-cancel, nightly 21:00 Asia/Dhaka Telegram summary, and `/api/v1/admin/scheduler/jobs` endpoints.

- **Phase 3A — Admin Dropshipping Sidebar Badges & Partner Notification Preferences UI (2026-12-02).**
  - Added `DropshippingBadgesProvider` and `DropshippingBadge` (`app/admin/_components/dropshipping-badges-provider.tsx`) consuming `GET /api/v1/admin/dropshipping/badges` (`lib/mart-api/admin-dropshipping.ts`), refreshed every 60s and immediately on realtime `dropshipping.alert` events. Wired pending queue badges onto Dropshipping, Partners & KYC, Plans & Subscriptions, Payout Requests, and Wallet Top-Ups in `app/admin/_config/nav.ts` and `app/admin/_components/admin-shell.tsx`.
  - Added Partner Notification Preferences page (`/dropshipper/notifications`, `app/dropshipper/notifications/page.tsx`) backed by `GET`/`PATCH /api/dropshipper/notification-preferences` (`lib/mart-api/dropshipper.ts`) with per-category In-App & Web Push toggles and locked-ON badges for Money/Payouts and Account/Security alerts; added sidebar link in `app/dropshipper/_config/nav.ts`.
  - Added EN + BN translations in `lib/i18n/messages.ts` and `lib/i18n/phrases.ts`, plus unit tests in `tests/p3a-notifications.test.ts`.
  - Files touched: `lib/mart-api/admin-dropshipping.ts`, `lib/mart-api/dropshipper.ts`, `app/admin/_components/dropshipping-badges-provider.tsx`, `app/admin/_config/nav.ts`, `app/admin/_components/admin-shell.tsx`, `app/dropshipper/notifications/page.tsx`, `app/dropshipper/_config/nav.ts`, `lib/i18n/messages.ts`, `lib/i18n/phrases.ts`, `tests/p3a-notifications.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/API.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): migration `0127_dropship_notification_prefs.py`, `GET /api/v1/admin/dropshipping/badges`, `GET`/`PATCH /api/v1/dropshipper/notification-preferences`, `rt:staff:dropshipping` realtime alerts, and optional `TELEGRAM_DROPSHIP_CHAT_IDS`.

- **Phase 4A — Subscription History, Dynamic Plans, Launch Free Mode & Visible Locks (2026-12-02).**
  - Updated `lib/mart-api/dropshipper-hybrid.ts` and `lib/mart-api/admin-dropshipping.ts`: added new plan fields (`name_bn`, `description_bn`, `monthly_price_tbd`, `yearly_price_tbd`, `max_templates`, `allow_ad_profit_analytics`, `allow_priority_support`, `is_public`, `highlight_badge`), Launch Mode & Grace settings (`subscriptionGraceDays`, `launchFreeMode`, `launchNoticeDays`, `launchFreeEndsAt`), partner & admin history APIs (`getMyBillingHistory`, `getAdminPartnerHistory`), and admin plan grant API (`grantAdminPartnerSubscription`).
  - Updated `/dropshipping` pricing (`app/(client)/dropshipping/_components/pricing-section.tsx`) and `/dropshipper/billing` (`app/dropshipper/billing/page.tsx`): dynamic plans only (zero hard-coded prices), Launch Offer banner & countdown notice in Asia/Dhaka, `"শীঘ্রই"` / `"Coming soon"` for TBD prices (purchase blocked), Bangla plan names/descriptions, and partner Subscription Period History table.
  - Added visible lock badges + value previews + `"আপগ্রেড করুন"` CTAs linking to `/dropshipper/billing` on gated partner surfaces: storefront template picker (`app/dropshipper/storefront/_components/templates-theme-tabs.tsx`) and ad-spend analytics (`app/dropshipper/analytics/page.tsx`).
  - Updated `/admin/dropshipping/plans` (`app/admin/dropshipping/plans/page.tsx`): added Launch Mode ("Free for all") toggle + Notice Days + Grace Days controls and full plan editor fields (Bangla name, highlight badge, public toggle, max templates, TBD price toggles, ad-profit analytics, priority support).
  - Updated `/admin/dropshipping/partners/[id]` (`app/admin/dropshipping/partners/[id]/page.tsx`): added Subscription Period History table, Account Event Timeline table, and audited **Grant / Extend / Change Plan** modal (reason required).
  - Added `en` + `bn` translations & error codes (`plan_price_tbd`, `plan_feature_locked`) in `lib/i18n/messages.ts` and `lib/i18n/phrases.ts`, plus unit tests in `tests/p4a-plans-history.test.ts`.
  - Files touched: `lib/mart-api/dropshipper-hybrid.ts`, `lib/mart-api/admin-dropshipping.ts`, `app/(client)/dropshipping/_components/pricing-section.tsx`, `app/dropshipper/billing/page.tsx`, `app/dropshipper/storefront/_components/templates-theme-tabs.tsx`, `app/dropshipper/analytics/page.tsx`, `app/admin/dropshipping/plans/page.tsx`, `app/admin/dropshipping/partners/[id]/page.tsx`, `lib/i18n/messages.ts`, `lib/i18n/phrases.ts`, `tests/p4a-plans-history.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): migration `0128_plans_history_launch_mode.py`, `dropshipper_subscription_periods`, `dropshipper_account_events`, `scripts/backfill_dropship_history.py`, Launch Mode & backend feature gates, history & admin grant endpoints.

- **Admin Dropshipper Management Console (`feat/admin-dropshipper-console`, 2026-12-02).**
  - Reorganized admin sidebar under `"Dropshipper"` (`app/admin/_config/nav.ts`) with nested sections (Overview, Partners, Subscriptions, Dropship Orders, Money & Wallets, Dropship Reports, Activity Log, Dropship Settings) while keeping every existing URL working.
  - Added typed console API client + `.xlsx` export helper (`lib/mart-api/admin-dropshipper-console.ts`).
  - Upgraded `/admin/dropshipping` Overview with full console KPIs (partners by status, pending queues, orders awaiting partner, today's dropship orders/revenue, RTO %, wallet liabilities, subscriptions expiring in 7d, partners on hold) and `.xlsx` export.
  - Added `/admin/dropshipping/subscriptions` (KPIs, MRR estimate, monthly revenue, sortable/filterable expiring 7/14/30d directory, `.xlsx` export).
  - Upgraded `/admin/dropshipping/partners/[id]` into an 8-tab deep-linkable console (`Summary`, `Orders`, `Subscription`, `Wallet & Payouts`, `KYC & Profile`, `Store`, `Activity`, `Notes`) with date-range metrics/rates, Grant Plan form, audited internal notes, and all existing admin actions.
  - Added `/admin/dropshipping/activity`, `/admin/dropshipping/wallet-adjustments`, `/admin/dropshipping/reports/performance`, and `/admin/dropshipping/reports/inventory-demand`, each with server-side pagination, filters, and `.xlsx` export.
  - Added EN + BN phrases in `lib/i18n/phrases.ts` and unit tests in `tests/admin-dropshipper-console.test.ts`.
  - Files touched: `lib/mart-api/admin-dropshipper-console.ts`, `app/admin/_config/nav.ts`, `app/admin/dropshipping/page.tsx`, `app/admin/dropshipping/subscriptions/page.tsx`, `app/admin/dropshipping/partners/[id]/page.tsx`, `app/admin/dropshipping/activity/page.tsx`, `app/admin/dropshipping/wallet-adjustments/page.tsx`, `app/admin/dropshipping/reports/performance/page.tsx`, `app/admin/dropshipping/reports/inventory-demand/page.tsx`, `lib/i18n/phrases.ts`, `tests/admin-dropshipper-console.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): migration `0128_admin_dropshipper_console.py` and `/api/v1/admin/dropshipping/console/*` endpoints.

- **Dropship Inventory Reports, Held Stock & Validated Catalog Excel Import/Undo (`feat/dropship-inventory-reports`, 2026-12-02).**
  - Added typed API client `lib/mart-api/admin-dropship-inventory.ts` (demand vs stock, per-partner products, held awaiting-partner orders, `.xlsx` downloads, and catalog Excel template/preview/confirm/undo).
  - Added `/admin/dropshipping/inventory` (`app/admin/dropshipping/inventory/page.tsx`) and linked it under Dropshipping in `app/admin/_config/nav.ts`:
    - **Demand vs Stock**: filters (date range, category, dropship-only, lead days, search), partner listing count, awaiting/sent/delivered/returned split, stock/held/available, 7d/30d days of cover, LOW badge, suggested reorder qty, `.xlsx` export.
    - **Partner Products**: date range + search + units, customer revenue, wholesale, partner profit, RTO + `.xlsx` export.
    - **Stock Held (Awaiting Partner)**: live total held units + clickable order/partner links + `.xlsx` export.
    - **Catalog Excel Import**: blank `.xlsx` template, upload & validation preview (valid/invalid counts, per-row errors, before→after), confirm import, and recent batches with one-click **Undo**.
  - Added `out_of_stock` error copy in `lib/i18n/messages.ts`, new phrases in `lib/i18n/phrases.ts`, and unit tests in `tests/dropship-inventory-reports.test.ts`.
  - Files touched: `lib/mart-api/admin-dropship-inventory.ts`, `app/admin/dropshipping/inventory/page.tsx`, `app/admin/_config/nav.ts`, `lib/i18n/messages.ts`, `lib/i18n/phrases.ts`, `tests/dropship-inventory-reports.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): migration `0128_dropship_inventory_reports.py`, `/api/v1/admin/dropshipping/inventory/*` endpoints, strict out-of-stock guard on storefront checkout, and optional partner low-stock alert setting.

- **Phase 4B — Dropshipper Portal UX for First-Time Bangladeshi Resellers (`feat/p4b-portal-ux`, 2026-12-02).**
  - Simplified dropshipper sidebar (`app/dropshipper/_config/nav.ts`, `app/dropshipper/_components/dropshipper-shell.tsx`) into two groups: non-collapsible **Core** (`মূল`: Dashboard, Wholesale Catalog, All Orders, Wallet & Payouts, Help) + collapsible **More Tools** (`আরও টুলস`: Storefront, My Store Products, External Products, Pages, SEO, Tracking, Analytics, Incomplete Carts, Subscription & Billing, Shop Settings). Every existing page stays reachable.
  - Added `<OnboardingChecklistCard>` (`app/dropshipper/_components/onboarding-checklist-card.tsx`) on `/dropshipper` showing 7-step progress (email, verified payout account, first product, set prices, store live, share store link, first order), dismiss CTA, and optional admin-set Help Video link.
  - Enhanced `/dropshipper/catalog` (`app/dropshipper/catalog/page.tsx`) with single **Add to my store**, multi-select **Add Selected to Store** (`POST /api/dropshipper/catalog/bulk-add`), suggested profit preview, and `<CatalogShareKitModal>` (image download + Bangla Facebook caption + WhatsApp text with `৳` price & store link).
  - Enhanced `/dropshipper/orders` (`app/dropshipper/orders/page.tsx`) with a visible **Auto Order Transfer ON/OFF** banner (linking to `/dropshipper/settings`), clearer status badges (`Awaiting your confirmation`, `Sent to Implesia`, `Packed`, `Shipped`, `Delivered`, `Returned`, `Cancelled`), and checkboxes + **Bulk Confirm & Send** (`POST /api/dropshipper/orders/bulk-confirm`).
  - Enhanced `/dropshipper/billing` (`app/dropshipper/billing/page.tsx`) with `<BillingHistoryCard>` (`GET /api/dropshipper/billing/history`, unified payment/renewal history matching admin) and an **Account On Hold** banner with reason when suspended.
  - Enhanced `/dropshipper/wallet` (`app/dropshipper/wallet/page.tsx`) with `<WalletTimelineAndPayoutCard>` showing the live visual profit unlock timeline (`Delivered -> Pending N days -> Available -> Withdraw`) and read-only Verified Payout Account with **Request Change** modal (`GET/POST /api/dropshipper/wallet/payout-account-change`).
  - Added typed BFF client `lib/mart-api/dropshipper-portal-ux.ts`, EN + BN dictionary entries in `lib/i18n/phrases.ts`, and unit tests in `tests/p4b-portal-ux.test.ts`.
  - Files touched: `lib/mart-api/dropshipper-portal-ux.ts`, `app/dropshipper/_config/nav.ts`, `app/dropshipper/_components/dropshipper-shell.tsx`, `app/dropshipper/_components/onboarding-checklist-card.tsx`, `app/dropshipper/_components/wallet-timeline-and-payout-card.tsx`, `app/dropshipper/_components/billing-history-card.tsx`, `app/dropshipper/_components/catalog-share-kit-modal.tsx`, `app/dropshipper/page.tsx`, `app/dropshipper/catalog/page.tsx`, `app/dropshipper/orders/page.tsx`, `app/dropshipper/billing/page.tsx`, `app/dropshipper/wallet/page.tsx`, `lib/i18n/phrases.ts`, `tests/p4b-portal-ux.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): `feat/p4b-portal-ux` (migration `0128_p4b_portal_ux.py`, `/api/v1/dropshipper/onboarding*`, `/catalog/bulk-add`, `/orders/bulk-confirm`, `/billing/history`, `/wallet/payout-account-change`).

- **Phase 5A — Bangla-First Public Dropshipping Landing Page, Safe Catalog Preview & SEO (`feat/p5a-landing`, 2026-12-02).**
  - Upgraded `/dropshipping` (`app/(client)/dropshipping/page.tsx`, `app/(client)/dropshipping/_components/dropshipping-landing-client.tsx`) into a mobile-first, Bangla-first landing page with a one-click `বাংলা / EN` switch reusing Phase 1 `useI18n()`.
  - Added all 12 honest sections: Hero ("ফ্রি শুরু করুন" + "কীভাবে কাজ করে"), Who It Is For, 6 Honest Steps (account -> NID/email/payout apply -> admin-configurable review time -> add products & go live -> sell -> withdraw), Implesia vs Partner responsibilities, Auto Order Transfer ON/OFF explanation, Interactive Earnings Calculator backed by `GET /api/v1/public/dropshipping/catalog-preview` (or admin example, noting customer pays delivery and RTO has a courier charge), Free/Paid Feature Grid, Live Plans supporting Launch Mode and TBD prices (`is_price_tbd`), Live Payout Timeline (`T+N`), Trust block (real Implesia info, COD, Steadfast, live phone/WhatsApp, real catalog/partner counts only — zero fake testimonials), FAQ accordion, and Final CTA.
  - Added SEO: per-language `generateMetadata` (`?lang=en` vs default `bn`), `hreflang` alternates (`bn-BD`, `en`, `x-default`), `FAQPage` JSON-LD, dedicated `app/(client)/dropshipping/opengraph-image.tsx`, and `/dropshipping` in `app/sitemap.ts`.
  - Extended `lib/mart-api/dropshipper-hybrid.ts` with `getPublicDropshippingCatalogPreview` and new settings/plan fields, added pure helpers in `lib/dropshipper-storefront/p5a-landing-content.ts`, and unit tests in `tests/p5a-landing.test.ts`.
  - Files touched: `lib/mart-api/dropshipper-hybrid.ts`, `lib/dropshipper-storefront/p5a-landing-content.ts`, `app/(client)/dropshipping/page.tsx`, `app/(client)/dropshipping/_components/dropshipping-landing-client.tsx`, `app/(client)/dropshipping/opengraph-image.tsx`, `app/sitemap.ts`, `tests/p5a-landing.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): `feat/p5a-landing` (migration `0128_p5a_landing.py`, `GET /api/v1/public/dropshipping/catalog-preview`, extended `GET /api/v1/public/dropshipping/settings`, and `dropshipper_plans.is_price_tbd`).

- **Phase 5B — Storefront Dropshipping Navigation, Home Dual Strip, Dual-Path Signup & 3-Step Apply Wizard (`feat/p5b-nav-signup`, 2026-12-02).**
  - Added non-duplicating built-in `"ড্রপশিপিং"` navigation injection (`lib/dropshipper-storefront/nav-injection.ts`) wired into `listPublicHeader` (`lib/mart-api/header.ts`, covers desktop header + mobile menu) and `listPublicFooter` (`lib/mart-api/footer.ts`, `"আমাদের সাথে ব্যবসা করুন"` → `"ড্রপশিপিং"`). Never duplicates if CMS already has `/dropshipping` and never mutates saved CMS data.
  - Added `<HomeDualStrip />` (`app/(client)/_components/home/home-dual-strip.tsx`) mounted below `<HeroSection />` on `/` (`app/(client)/page.tsx`) when `dropshipping_settings.show_home_dual_strip` is true (`"কিনুন: COD, সারাদেশে ডেলিভারি"` / `"বিক্রি করুন: ৳০ পুঁজিতে ড্রপশিপিং"`).
  - Updated `/register` (`app/(client)/register/page.tsx`) with two selectable paths (`"আমি কিনতে চাই"` / `"আমি ড্রপশিপার হতে চাই"` — requires email & continues to `/dropshipper/apply` after signup) and `/login` (`app/(client)/login/page.tsx`) with a context banner when `next=/dropshipper/apply`.
  - Upgraded `/dropshipper/apply` (`app/dropshipper/apply/page.tsx`) into a 3-step wizard with progress bar, NID privacy & purpose explanation, localStorage draft auto-save (never storing NID photos/tokens), and pending screen showing admin-configured review time + clear next steps.
  - Added unit tests in `tests/p5b-nav-signup.test.ts`.
  - Files touched: `lib/dropshipper-storefront/nav-injection.ts`, `lib/mart-api/header.ts`, `lib/mart-api/footer.ts`, `lib/mart-api/dropshipper.ts`, `lib/mart-api/dropshipper-hybrid.ts`, `app/(client)/_components/home/home-dual-strip.tsx`, `app/(client)/page.tsx`, `app/(client)/register/page.tsx`, `app/(client)/login/page.tsx`, `app/dropshipper/apply/page.tsx`, `tests/p5b-nav-signup.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): `feat/p5b-nav-signup` (migration `0128_p5b_nav_signup.py`, `dropshipping_settings.show_home_dual_strip`, `approval_review_time_bn/en`).

- **Phase 6A — Admin Dropshipping Automation: Bulk Pricing Rules + Undo, Payout Batches (.xlsx), Eligibility & Risk UI (`feat/p6a-admin-automation`, 2026-12-02).**
  - Added `/admin/dropshipping/pricing` (`app/admin/dropshipping/pricing/page.tsx`): bulk pricing rules (`Cost + X%` or `Retail - Y%`, optional `Min Sell %`, rounding `৳1/5/10/50/100`, bulk enable/disable) for categories or selected products, diff preview with missing-cost warnings, and recent batches with one-click Undo.
  - Added `<PayoutBatchToolbar>` (`app/admin/dropshipping/payouts/_components/payout-batch-toolbar.tsx`) mounted in `/admin/dropshipping/payouts`: one-click pending `.xlsx` export (bKash/Nagad/Rocket/Bank columns) + Bulk Mark Paid modal supporting both manual per-row TrxIDs and `.xlsx` upload with row-by-row validation preview before confirm.
  - Enhanced `/admin/dropshipping/partners` (`app/admin/dropshipping/partners/page.tsx`) with `RTO %`, `Cancel %`, and advisory `Auto-Transfer Eligible` pill (never auto-enables auto-forward).
  - Enhanced Admin Order Desk (`app/admin/orders/_components/orders-list.tsx`, `lib/mart-api/orders.ts`) with amber `Call to Confirm` flag on the first N orders of new partners.
  - Enhanced `/admin/dropshipping/settings` (`app/admin/dropshipping/settings/page.tsx`) with Eligibility, Auto-Suspend (default OFF + Dry-Run Risk Check button), New-Partner Call-to-Confirm controls, link to Bulk Pricing Rules, and bilingual EN/BN helper text (`DROPSHIPPING_SETTING_HELPERS`) for every dropshipping setting.
  - Added typed client `lib/mart-api/admin-dropship-automation.ts` and unit test `tests/p6a-admin-automation.test.ts`.
  - Files touched: `lib/mart-api/admin-dropship-automation.ts`, `lib/mart-api/admin-dropshipping.ts`, `lib/mart-api/orders.ts`, `app/admin/dropshipping/pricing/page.tsx`, `app/admin/dropshipping/payouts/_components/payout-batch-toolbar.tsx`, `app/admin/dropshipping/payouts/page.tsx`, `app/admin/dropshipping/partners/page.tsx`, `app/admin/dropshipping/settings/page.tsx`, `app/admin/orders/_components/orders-list.tsx`, `tests/p6a-admin-automation.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): `feat/p6a-admin-automation` (migration `0128_p6a_admin_automation.py`, 9 automation endpoints under `/api/v1/admin/dropshipping`, partner `cancel_rate`/`auto_forward_eligible`, and order `call_to_confirm_flag`).

- **Phase 6B — Customer Self-Service UI, Admin Returns Queue, Best-2-Tiers Display & Consolidated Docs (2026-12-02).**
  - Added customer BFF proxy routes: `POST /api/customer/orders/[number]/cancel`, `POST /api/customer/orders/[number]/reorder`, `POST /api/customer/orders/[number]/return`, `GET /api/customer/returns`, and `POST /api/customer/returns/upload-photo`.
  - Added typed API helpers in `lib/mart-api/customer.ts` and admin return queue helpers in `lib/mart-api/orders.ts`.
  - Updated `/dashboard/orders` (`app/(client)/dashboard/orders/page.tsx`) with **Self-Cancel** modal (`"new"` orders, reason required), **Return / Replacement** modal (`"delivered"` orders, private photo uploads, status badge, no automatic refunds), and **"আবার কিনুন"** (Buy Again) button syncing live-priced items into the cart.
  - Added Admin **Returns Queue** page (`/admin/orders/returns`) and sidebar navigation entry in `app/admin/_config/nav.ts` (approve/reject/complete with admin note, signed photo thumbnails, no automatic refunds).
  - Updated quantity-discount display on product pages (`app/(client)/products/_lib/tier-display.ts`, `app/(client)/products/_components/product-info.tsx`) to show the **best 2 tiers** + `"আরও"` / `"more"` toggle (display only; pricing logic untouched).
  - Added EN + BN phrases in `lib/i18n/phrases.ts`, unit tests in `tests/p6b-customer-feed.test.ts`, and consolidated dropshipping rules in `docs/BUSINESS_LOGIC.md`.
  - Files touched: `app/api/customer/orders/[number]/cancel/route.ts`, `app/api/customer/orders/[number]/reorder/route.ts`, `app/api/customer/orders/[number]/return/route.ts`, `app/api/customer/returns/route.ts`, `app/api/customer/returns/upload-photo/route.ts`, `lib/mart-api/customer.ts`, `lib/mart-api/orders.ts`, `app/(client)/dashboard/orders/page.tsx`, `app/admin/orders/returns/page.tsx`, `app/admin/_config/nav.ts`, `app/(client)/products/_lib/tier-display.ts`, `app/(client)/products/_components/product-info.tsx`, `lib/i18n/phrases.ts`, `tests/p6b-customer-feed.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): migration `0128_p6b_customer_feed.py`, self-cancel/return/reorder endpoints, private return photo storage, admin returns queue, and `GET /api/v1/feeds/products.xml`.

- **Phase 2 — Email Password Reset, Email Verification & Required Partner Email UI (2026-12-02).**
  - Added customer BFF proxy routes: `POST /api/customer/forgot-password`, `GET /api/customer/reset-password/validate`, `POST /api/customer/reset-password` (clears customer cookies on success), `POST /api/customer/email/send-verification`, and `POST /api/customer/verify-email`.
  - Added typed API helpers (`forgotCustomerPassword`, `validateResetPasswordToken`, `resetCustomerPassword`, `sendCustomerEmailVerification`, `verifyCustomerEmail`) in `lib/mart-api/customer.ts` and mapped `emailVerifiedAt` in `lib/auth/customer-bff.ts`.
  - Added public pages: `/forgot-password` (Turnstile + generic confirmation + WhatsApp/phone support guidance for users without email), `/reset-password` (token validation + new password form), and `/verify-email` (one-time verification link).
  - Updated `/login` with `"পাসওয়ার্ড ভুলে গেছেন?"` link; `/register` with recommended email guidance; `/dashboard` with email-missing / email-unverified security banner; `/dashboard/profile` with Verified/Unverified badge + send-verification button; `/dropshipper/apply` with required Account Email input (`lib/mart-api/dropshipper.ts`).
  - Added `en` + `bn` translations in `lib/i18n/messages.ts` and `lib/i18n/phrases.ts`, plus unit tests in `tests/p2-email-password-reset.test.ts`.
  - Files touched: `lib/auth/customer-bff.ts`, `lib/mart-api/customer.ts`, `lib/mart-api/dropshipper.ts`, `app/api/customer/forgot-password/route.ts`, `app/api/customer/reset-password/validate/route.ts`, `app/api/customer/reset-password/route.ts`, `app/api/customer/email/send-verification/route.ts`, `app/api/customer/verify-email/route.ts`, `app/(client)/forgot-password/page.tsx`, `app/(client)/reset-password/page.tsx`, `app/(client)/verify-email/page.tsx`, `app/(client)/login/page.tsx`, `app/(client)/register/page.tsx`, `app/(client)/dashboard/page.tsx`, `app/(client)/dashboard/profile/page.tsx`, `app/dropshipper/apply/page.tsx`, `lib/i18n/messages.ts`, `lib/i18n/phrases.ts`, `tests/p2-email-password-reset.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/API.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): migration `0127_email_auth_tokens.py`, async SMTP email service (`app/services/email_service.py`, Gmail ~500/day limit), `/api/v1/customer/auth/forgot-password`, `/reset-password/validate`, `/reset-password`, `/verify-email`, `/customer/email/send-verification`, and required email on `POST /api/v1/dropshipper/apply`.

- **Integrate storefront publish, checkout copy, private KYC, and dropship order routing into testing (2026-12-02).**
  - Merged `fix/storefront-publish-404`, `feat/p0a-checkout-copy`, `feat/p0b-private-kyc`, and `feat/dropship-order-routing` with merge commits. Conflicting docs, i18n dictionaries, and API clients keep every entry and feature from both sides. `setAdminPartnerAutoForwardLock` returns `mapAdminDropshipperPartner` so the lock response keeps KYC flags and storefront fields.
  - Frontend docs now use the backend migration numbers: storefront publish `0124`, private KYC `0125`, dropship order routing `0126`.
  - Files touched: `docs/CHANGELOG.md`, `docs/API.md`, `docs/BUSINESS_LOGIC.md`, `docs/TODO.md`, `docs/HANDOFF.md`, `lib/i18n/messages.ts`, `lib/i18n/phrases.ts`, `lib/mart-api/dropshipper.ts`, `app/s/[slug]/faqs/page.tsx`, `app/s/[slug]/lp/[productSlug]/page.tsx`.
  - Backend (`implesia-mart-backend`): the paired testing merge must ship migrations `0124`, `0125`, and `0126` together with this storefront.

- **Dropship Order Routing UI, Admin Auto-Forward Lock & Orders List Filters (2026-12-01).**
  - Updated `/dropshipper/settings` (`app/dropshipper/settings/page.tsx`) and `lib/mart-api/dropshipper.ts`: displays locked state with admin reason when `auto_forward_locked` is true (checkbox disabled), explains ON vs OFF routing in plain Bangla and English, and translates backend routing error codes (`auto_forward_locked`, `wallet_limit_exceeded`, `active_order_limit_reached`, `insufficient_stock`).
  - Updated `/admin/dropshipping/partners` (`app/admin/dropshipping/partners/page.tsx`) and `lib/mart-api/admin-dropshipping.ts`: added Auto-Forward Order Routing status card in the partner drawer with **Lock Auto-Forward OFF** (reason required) and **Unlock Auto-Forward** controls (`POST /api/v1/admin/dropshipping/partners/{id}/auto-forward-lock`).
  - Updated Admin Orders List (`app/admin/orders/_components/orders-list.tsx`, `lib/admin/orders-desk.ts`, `lib/mart-api/orders.ts`): added **Channel** (`retail`/`dropship`), **Partner Status** (`pending_partner`/`sent_to_implesia`/`self_fulfilled`), and **Partner Shop** filters; rendered partner status badges (`Awaiting partner` / `Sent to Implesia` / `Self-fulfilled`) and a prominent **`DO NOT PACK`** marker for `pending_partner` orders.
  - Added EN + BN translations in `lib/i18n/messages.ts` and `lib/i18n/phrases.ts`, plus unit tests in `tests/dropship-order-routing.test.ts`.
  - Files touched: `lib/admin/orders-desk.ts`, `lib/mart-api/orders.ts`, `lib/mart-api/dropshipper.ts`, `lib/mart-api/admin-dropshipping.ts`, `app/dropshipper/settings/page.tsx`, `app/admin/dropshipping/partners/page.tsx`, `app/admin/orders/_components/orders-list.tsx`, `lib/i18n/messages.ts`, `lib/i18n/phrases.ts`, `tests/dropship-order-routing.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/API.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): migration `0126_dropship_order_routing.py`, shared forwarding guard + single-alert claim, `POST /api/v1/admin/dropshipping/partners/{id}/auto-forward-lock`, `POST /api/v1/admin/orders/{id}/forward-to-implesia`, and `channel`/`shop`/`partner_status` query filters on `GET /api/v1/admin/orders`.

- **Phase 0B — Private NID / KYC views & token uploads (2026-12-01).**
  - Updated `lib/mart-api/dropshipper.ts` and `lib/mart-api/admin-dropshipping.ts`: removed public `nidFrontUrl`/`nidBackUrl` fields from `DropshipperProfile` and `AdminDropshipperPartner` in favor of boolean flags (`hasNidFront`, `hasNidBack`, `hasLegacyUnmigratedNid`); updated `applyDropshipper` to send opaque `nid_front_token`/`nid_back_token`; updated `uploadDropshipperMedia` to keep signed `previewUrl` untouched for NIDs; added `getMyNidSignedUrls()` (`GET /api/dropshipper/me/nid-urls`) and `getAdminPartnerNidUrls(profileId)` (`GET /api/v1/admin/dropshipping/partners/{id}/nid-urls`); preserved `error.code` on `DropshipperApiError`.
  - Updated `/dropshipper/apply` (`app/dropshipper/apply/page.tsx`) to upload NIDs via private tokens, load owner signed previews on rejected re-apply, restrict NID pickers to `image/jpeg,image/png,image/webp`, and localize all backend KYC error codes via `errorText(err.code, err.message)`.
  - Added reusable `AdminNidViewer` (`app/admin/dropshipping/partners/_components/admin-nid-viewer.tsx`) used in both `/admin/dropshipping/partners` drawer and `/admin/dropshipping/partners/[id]` 360 page: loads short-lived signed links on demand, displays Asia/Dhaka expiry time + **Refresh links** button, loading/error/retry states, and a clear banner if `hasLegacyUnmigratedNid` is true.
  - Added EN and BN translations for all new KYC error codes (`kyc_storage_not_configured`, `nid_upload_not_allowed`, `invalid_kyc_file_type`, `kyc_file_too_large`, `invalid_kyc_token`, `kyc_link_expired`) in `lib/i18n/messages.ts` and new UI copy in `lib/i18n/phrases.ts`.
  - Added unit tests in `tests/p0b-private-kyc.test.ts`.
  - Files touched: `lib/mart-api/dropshipper.ts`, `lib/mart-api/admin-dropshipping.ts`, `app/dropshipper/apply/page.tsx`, `app/dropshipper/settings/page.tsx`, `app/admin/dropshipping/partners/_components/admin-nid-viewer.tsx`, `app/admin/dropshipping/partners/page.tsx`, `app/admin/dropshipping/partners/[id]/page.tsx`, `lib/i18n/messages.ts`, `lib/i18n/phrases.ts`, `tests/p0b-private-kyc.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/API.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): migration `0125` (`nid_front_key`/`nid_back_key`), private R2 storage (`S3_PRIVATE_BUCKET`), `POST /api/v1/dropshipper/profile/upload` tokens, `GET /api/v1/dropshipper/me/nid-urls`, `GET /api/v1/admin/dropshipping/partners/{profile_id}/nid-urls`, and `scripts/migrate_public_nid_to_private.py`.

- **Phase 0A-2: Partner storefront Turnstile, delivery-time source of truth & honest copy (2026-12-01).**
  - **Turnstile on partner storefronts:** Added reusable `StoreTurnstile` (`app/s/[slug]/_components/store-turnstile.tsx`) wired into both `/s/[slug]/checkout` (`StoreCheckoutView`) and `/s/[slug]/lp/[productSlug]` (`LandingFunnelView`). Reads `NEXT_PUBLIC_TURNSTILE_SITE_KEY` per request via `connection()` + `readTurnstileSiteKey()`, waits up to 8s for a token, sends `turnstile_token` via `turnstileRequestFields`, and resets the widget on failure/expiry. Retail checkout is unchanged.
  - **Honest `/dropshipping` copy & title fix:** Fixed duplicate `"| Implesia Mart"` in `/dropshipping` page `<title>` by using `pageMetadata(...)` without a hardcoded brand suffix. Added `getPublicDropshippingSettings()` (`GET /api/v1/public/dropshipping/settings`) and `buildDropshippingCopy(settings)` so `/dropshipping` and `DropshippingPricingSection` reflect live unlock days, minimum withdrawal, registration fee, manual bKash/Nagad/Bank payouts, shop name on invoice & shipping label, and KYC + admin approval, removing false claims ("instant/automatic payouts", "sign up in 2 minutes", "fashion/apparel", "your brand on every parcel").
  - **Touch zoom & delivery-time single source of truth:** `ProductGallery` now renders `"Tap to zoom"` on touch devices (`@media(hover:hover) and (pointer:fine)` shows `"Hover to zoom"`) and opens the zoom lightbox on tap. Added `lib/delivery-copy.ts` (Dhaka 24–48h, outside Dhaka 24–72h) and aligned `product-info.tsx`, `/s/[slug]/faqs`, `faqs.ts`, `checkout.ts`, `shipping-returns.ts`, and `home.ts` to it.
  - **Template leftovers removed in code:** Cleared hardcoded custom-dress fallbacks (`FALLBACK_ABOUT_DRESSES = []`, `about-hero`, `about-cta`, `sustainability` fallbacks, `lib/seo.ts`, `opengraph-image.tsx`, `blogs` metadata, `faqs.ts`, `shipping-returns.ts`) and removed the hardcoded placeholder-WhatsApp custom-gown card in `product-specifications.tsx` / `product-faq-accordion.tsx` (now using live site contact). No DB or CMS records were modified.
  - Files touched: `app/s/[slug]/_components/store-turnstile.tsx`, `app/s/[slug]/checkout/page.tsx`, `app/s/[slug]/checkout/_components/store-checkout-view.tsx`, `app/s/[slug]/lp/[productSlug]/page.tsx`, `app/s/[slug]/lp/[productSlug]/_components/landing-funnel-view.tsx`, `app/s/[slug]/faqs/page.tsx`, `lib/mart-api/public-stores.ts`, `lib/mart-api/dropshipper-hybrid.ts`, `lib/dropshipper-storefront/funnel.ts`, `lib/dropshipper-storefront/dropshipping-copy.ts`, `lib/delivery-copy.ts`, `app/(client)/dropshipping/page.tsx`, `app/(client)/dropshipping/_components/pricing-section.tsx`, `app/(client)/products/_components/product-gallery.tsx`, `app/(client)/products/_components/product-info.tsx`, `app/(client)/products/_components/product-specifications.tsx`, `app/(client)/products/_components/product-faq-accordion.tsx`, `app/(client)/_data/checkout/checkout.ts`, `app/(client)/_data/faqs/faqs.ts`, `app/(client)/_data/shipping/shipping-returns.ts`, `app/(client)/_data/home/home.ts`, `app/(client)/_data/sustainability/sustainability.ts`, `app/(client)/about-us/page.tsx`, `app/(client)/sustainability/page.tsx`, `app/(client)/blogs/(list)/page.tsx`, `lib/mart-api/about-dresses.ts`, `lib/mart-api/about-hero.ts`, `lib/mart-api/about-cta.ts`, `lib/mart-api/sustainability-*.ts`, `lib/seo.ts`, `app/opengraph-image.tsx`, `tests/p0a-checkout-copy.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/API.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): Turnstile verification on `POST /api/v1/public/stores/{slug}/orders`, white-label notification/SMS isolation, and `GET /api/v1/public/dropshipping/settings`.

- **Partner storefront publish flow, owner draft preview, 301 redirect, error handling & admin diagnostic (2026-12-01).**
  - Storefront Studio (`app/dropshipper/storefront/page.tsx`): replaced the misleading local Draft/Published checkbox with explicit **Go live** / **Unpublish** actions backed by a confirmation dialog and `POST /api/dropshipper/store/publish` & `/unpublish`. The status badge strictly displays the saved server state (`Live` + Asia/Dhaka `publishedAt` or `Draft`), shows an unsaved-changes banner + `beforeunload` warning, lists bilingual readiness blockers, shows an explanation when the partner account is suspended or unapproved, and displays inline slug validation (with 301 redirect notice) in `brand-sections-tabs.tsx`.
  - Owner-only draft preview: added `/preview/store/[slug]` (`app/preview/store/[slug]/page.tsx`, authenticated via `proxyCustomerRequest` to `/api/v1/dropshipper/store/preview*`, `robots: noindex, nofollow`, zero tracking pixels, 404 for guests/non-owners). While draft, Studio, portal topbar (`dropshipper-shell.tsx`), and partner overview (`app/dropshipper/page.tsx`) show **Preview (draft)** linking to `/preview/store/{slug}`.
  - Single source of truth for store URL: removed all `profile.shopSlug` fallbacks from `dropshipper-shell.tsx`, `app/dropshipper/page.tsx`, `app/dropshipper/products/page.tsx`, and `app/admin/dropshipping/partners/[id]/page.tsx`.
  - Public storefront error & redirect handling (`lib/mart-api/public-stores.ts`, `app/s/[slug]/*`): `getPublicStorefrontResult` returns a discriminated `ok | redirect | not_found | error` result; only real `404` calls `notFound()`, `301` redirects permanently preserving subpath, and `5xx` / timeout logs and renders a retryable bilingual `StoreErrorView` (never "Not Found").
  - Admin partner pages (`app/admin/dropshipping/partners/page.tsx`, `[id]/page.tsx`, `storefront-diagnostic-card.tsx`): added read-only **Storefront Visibility Diagnostic** panel (slug lookup & per-partner check) and **Storefront** column showing `store.slug`, `Draft`/`Live`, Asia/Dhaka `published_at`, and `/s/{store.slug}` link.
  - Added bilingual `en` + `bn` dictionary keys and error codes in `lib/i18n/messages.ts` and `lib/i18n/phrases.ts`, plus unit tests in `tests/public-storefront.test.ts`.
  - Files touched: `lib/mart-api/public-stores.ts`, `lib/mart-api/dropshipper.ts`, `lib/mart-api/dropshipper-store.ts`, `lib/mart-api/admin-dropshipping.ts`, `lib/dropshipper-storefront/studio-state.ts`, `lib/i18n/messages.ts`, `lib/i18n/phrases.ts`, `app/s/[slug]/layout.tsx`, `app/s/[slug]/page.tsx`, `app/s/[slug]/_components/store-error-view.tsx`, `app/s/[slug]/about/page.tsx`, `app/s/[slug]/faqs/page.tsx`, `app/s/[slug]/policies/page.tsx`, `app/s/[slug]/products/[productSlug]/page.tsx`, `app/s/[slug]/lp/[productSlug]/page.tsx`, `app/preview/store/[slug]/page.tsx`, `app/dropshipper/_components/dropshipper-shell.tsx`, `app/dropshipper/page.tsx`, `app/dropshipper/products/page.tsx`, `app/dropshipper/storefront/page.tsx`, `app/dropshipper/storefront/_components/brand-sections-tabs.tsx`, `app/admin/dropshipping/partners/page.tsx`, `app/admin/dropshipping/partners/[id]/page.tsx`, `app/admin/dropshipping/partners/_components/storefront-diagnostic-card.tsx`, `tests/public-storefront.test.ts`, `docs/*`.
  - Backend (`implesia-mart-backend`): requires branch `fix/storefront-publish-404` (migration `0124`, `POST /dropshipper/store/publish`, `POST /unpublish`, `GET /readiness`, `GET /preview*`, `301` old-slug redirect, `GET /admin/dropshipping/store-diagnostic`, storefront fields on admin partners).

- **Page copy in the dictionaries (2026-11-30).**
  - Admin editors, the admin dashboard, the customer dashboard, the dropshipper portal (including apply), and the remaining auth-page sentences now go through `tx()` and `lib/i18n/phrases.ts`. CMS section names and counted filter tabs are included. English mode keeps the original sentence. Bangla mode uses the short translation. COD, bKash, Nagad, Steadfast, and OTP stay as written. Amounts keep ৳ and Western digits.
  - Saved CMS field values, product names, and other text typed by a person stay as stored. A new sentence in these surfaces is a new entry in both `phraseEn` and `phraseBn`. See `docs/HANDOFF.md`.
  - Files touched: `lib/i18n/phrases.ts`, `lib/i18n/translate.ts`, `lib/i18n/provider.tsx`, `tests/i18n.test.ts`, admin, dashboard, dropshipper, and auth pages, `docs/CHANGELOG.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): no change.

- **Bilingual shells (2026-11-30).**
  - Bangla and English dictionaries in `lib/i18n`. Customer dashboard, dropshipper portal, and admin chrome (nav, top bar, language switch) plus the customer login, register, and admin login pages read those dictionaries. A missing key falls back to English and warns in development.
  - Defaults: portal Bangla (`im_lang_portal`), admin English (`im_lang_admin`), auth pages follow the last choice (`im_lang`, default Bangla). The বাংলা | EN switch stays on the current page and writes the cookie. After login the saved preference is applied.
  - Page bodies inside dashboard and admin editors are unchanged. New copy in these surfaces goes through `lib/i18n/messages.ts` only. See `docs/HANDOFF.md`.
  - Files touched: `lib/i18n/*`, `app/api/customer/preferences/route.ts`, `app/(client)/layout.tsx`, `app/(client)/login/page.tsx`, `app/(client)/register/page.tsx`, `app/(client)/dashboard/layout.tsx`, `app/(client)/dashboard/_components/dashboard-nav.ts`, `app/(client)/dashboard/_components/dashboard-shell.tsx`, `app/(client)/_providers/customer-auth-provider.tsx`, `app/dropshipper/layout.tsx`, `app/dropshipper/_components/dropshipper-shell.tsx`, `app/admin/layout.tsx`, `app/admin/login/page.tsx`, `app/admin/_components/admin-shell.tsx`, `app/admin/_components/admin-i18n.tsx`, `lib/auth/bff.ts`, `lib/mart-api/customer.ts`, `lib/mart-api/products.ts`, `tests/i18n.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/API.md`, `docs/TODO.md`, `docs/HANDOFF.md`.
  - Backend (`implesia-mart-backend`): migration `0123` and `GET`/`PATCH` `/api/v1/customer/preferences` plus `/api/v1/auth/preferences`.

- **Planning and knowledge docs (2026-11-24).**
  - Added the business and planning home under `docs/planning/` (mission and vision, business plan, roadmap, next 30 days, working agreement), `docs/ops/RELEASE_LOG.md` for the 24 Nov 2026 production release (including the checkout Turnstile token-wait fix already on `main`), and `docs/README.md` as the index and "AI start here" guide. Short current-state banners added on `docs/HANDOFF.md`, `docs/TODO.md`, and `docs/AI_INSTRUCTIONS.md`. The checkout Turnstile rule in `docs/BUSINESS_LOGIC.md` now includes the 8-second token wait from PRs #32/#33.
  - Files touched: `docs/README.md`, `docs/planning/MISSION_VISION.md`, `docs/planning/BUSINESS_PLAN.md`, `docs/planning/ROADMAP.md`, `docs/planning/NEXT_30_DAYS.md`, `docs/planning/WORKING_AGREEMENT.md`, `docs/ops/RELEASE_LOG.md`, `docs/CHANGELOG.md`, `docs/AI_INSTRUCTIONS.md`, `docs/HANDOFF.md`, `docs/TODO.md`, `docs/BUSINESS_LOGIC.md`.
  - Backend (`implesia-mart-backend`): add `docs/PLANNING_POINTER.md` pointing here, and a matching changelog entry. No API or schema change.

- **Checkout Turnstile site key (2026-11-24).**
  - Public `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set in `wrangler.jsonc` `vars`, next to the other `NEXT_PUBLIC_*` tracking variables. Checkout already reads it per request (`readTurnstileSiteKey` after `connection()`), the same dynamic lookup as the GA4 and Meta ids, so it is not frozen at build time. No secret added.
  - Files touched: `wrangler.jsonc`, `docs/CHANGELOG.md`, `docs/TODO.md`.

- **Admin customer report (2026-11-24).**
  - New Orders Management page `/admin/orders/customer-report`. A Bangladesh mobile search keeps `?phone=` in the URL. The page shows summary cards (total, delivered, cancelled or returned, success rate, total spent, online vs offline, first and last order), a status breakdown, an orders table linking to `/admin/orders/<id>`, and a Courier history card (combined success rate, green/amber/red/grey risk, per-provider rows). `enabled: false`, no providers, or every provider `not_configured` shows "Courier API এখনো যুক্ত করা হয়নি". Provider `error` and `unverified`, and a `stale` check, are shown. **Check again** posts the courier-check route and shows a loading state.
  - `CustomerRiskBadge` on the order page and on Create Order (400ms after a valid phone). It shows past orders, the success rate, and the courier risk only when `checked_at` is set, and links to the full report. A failed lookup does not block creating an order.
  - Typed client `lib/mart-api/customer-report.ts`. A live error, including a route that is not deployed, stays on the page. The orders-desk mock gate (`NEXT_PUBLIC_ORDERS_DESK_MOCK=1`, or the overview stand-in while mocks are allowed) fills the report. Preview phone `01712345678`. No new environment variable. No analytics.
  - Files touched: `app/admin/_config/nav.ts`, `app/admin/orders/customer-report/page.tsx`, `app/admin/orders/_components/customer-report-view.tsx`, `app/admin/orders/_components/customer-risk-badge.tsx`, `app/admin/orders/_components/create-order.tsx`, `app/admin/orders/_components/order-detail.tsx`, `lib/admin/customer-report.ts`, `lib/mart-api/customer-report.ts`, `lib/mart-api/orders-desk.ts`, `lib/mart-mock/orders-desk.ts`, `tests/customer-report.test.ts`, `tests/orders-desk.test.ts`, `docs/CHANGELOG.md`, `docs/BUSINESS_LOGIC.md`, `docs/API.md`, `docs/TODO.md`.
[... lines 19-711 omitted (693 lines, 107781 bytes; the full text is 780 lines, 113359 bytes). Full text: /cursor/stores/user/grok-bot/agents/dc3a2208-2e2c-444e-9774-ce096787153f/assets/01M8HYG3648MCX508AMWZ9P8AP.txt. To see more, Read that file with offset 19 and limit 693, or Read /cursor/stores/user/grok-bot/agents/dc3a2208-2e2c-444e-9774-ce096787153f/assets/01M8HYG3648MCX508AMWZ9P8AP.txt#find=<text> to find where a string appears; grep -n on it with Shell also works; fetch only the part you need, in the same step as your next tool call if you can. ...]
- **Unified Simplified Home CMS Editors, Mobile Hero Fix & Products Polish (2026-11-26).**
  - **Home CMS Editors (`/admin/home/hero`, `/admin/home/categories`, `/admin/home/showcase`, `/admin/home/featured`, `/admin/home/reviews`, `/admin/home/faq`, `/admin/home/newsletter`):** Removed redundant giant preview image grids and always-open boilerplate forms across all 7 editors (`banner-settings-editor.tsx`, `hero/page.tsx`, `categories-editor.tsx`, `showcase-editor.tsx`, `featured-editor.tsx`, `reviews-editor.tsx`, `faq-editor.tsx`, `newsletter-editor.tsx`) in favor of unified compact cards with crisp `40×40 px` thumbnails, 1-click template/visibility switches, collapsible section heading/settings panels, inline search/filter bars, optional compact List/Grid toggles, and searchable multi-select product pickers on Showcase and Featured.
  - **Mobile Hero Image-Only Fix (`app/(client)/_components/home/hero-section.tsx`, `app/admin/home/hero/[id]/page.tsx`):** Updated `image_only` banners to `aspect-[5/2]` on mobile/tablet (`lg:h-[24rem]` desktop) with `object-contain` + soft blurred ambient backdrop and sleeker mobile carousel controls so promotional banner artwork never crops on phones.
  - **Products Table & Gallery Dropdown (`app/admin/products/page.tsx`, `product-content-fields.tsx`, `product-form.tsx`):** Removed text pill next to the Published toggle switch while keeping the `Published` column header; rendered Gallery `+ Add` dropdown via a viewport-clamped `createPortal` (`fixed z-50`) and removed `overflow-hidden` clipping on section cards.
  - Files touched: `app/(client)/_components/home/hero-section.tsx`, `app/admin/home/_components/banner-settings-editor.tsx`, `app/admin/home/hero/page.tsx`, `app/admin/home/hero/[id]/page.tsx`, `app/admin/home/_components/categories-editor.tsx`, `app/admin/home/_components/showcase-editor.tsx`, `app/admin/home/_components/featured-editor.tsx`, `app/admin/home/_components/reviews-editor.tsx`, `app/admin/home/_components/faq-editor.tsx`, `app/admin/home/_components/newsletter-editor.tsx`, `app/admin/products/page.tsx`, `app/admin/products/_components/product-content-fields.tsx`, `app/admin/products/_components/product-form.tsx`, `docs/CHANGELOG.md`.

- **Admin Product Duplication on `/admin/products` (2026-11-26).**
  - Added `duplicateMartProduct(id)` in `lib/mart-api/products.ts` calling `POST /api/v1/admin/products/{id}/duplicate`.
  - Added a **Duplicate** (`content_copy`) action button to every desktop table row and mobile card on `/admin/products`, refreshing the list and showing a toast plus a dismissible banner with a 1-click **"Edit duplicate"** link to `/admin/products/{newId}`.
  - Added a **Duplicate** button to `/admin/products/[id]/view` header that creates a Draft copy and opens it directly in the editor.
  - Files touched: `lib/mart-api/products.ts`, `app/admin/products/page.tsx`, `app/admin/products/[id]/view/page.tsx`, `docs/CHANGELOG.md`.
  - Backend (`implesia-mart-backend`): consumes `POST /api/v1/admin/products/{id}/duplicate`.

- **Home Hero Multi-Template Selector (`classic` & `image_only`) (2026-11-26).**
  - **Storefront Hero (`app/(client)/_components/home/hero-section.tsx`, `lib/mart-api/hero-settings.ts`, `lib/mart-api/hero.ts`):**
    - Added `HeroBannerTemplate` (`"classic" | "image_only"`) and `HERO_BANNER_TEMPLATES` metadata. Kept the existing `"classic"` split hero layout 100% unchanged and added `"image_only"` (`ImageOnlyHeroSlide`): pure edge-to-edge full-bleed banner artwork (`object-cover`) with **zero text inside the banner**, optional safe click-through `<Link>` using the slide's link URL (accessible `aria-label`), subtle bottom scrim for high-contrast carousel dots/arrows, responsive mobile/desktop heights aligned with `CategoryRail`, and LCP `priority` on slide 0.
[... lines 21-753 omitted (733 lines, 116865 bytes; the full text is 822 lines, 122821 bytes). Full text: /cursor/stores/user/grok-bot/agents/dc3a2208-2e2c-444e-9774-ce096787153f/assets/01M8HYG3J6MC11WXDPDPH0ZKJX.txt. To see more, Read that file with offset 21 and limit 733, or Read /cursor/stores/user/grok-bot/agents/dc3a2208-2e2c-444e-9774-ce096787153f/assets/01M8HYG3J6MC11WXDPDPH0ZKJX.txt#find=<text> to find where a string appears; grep -n on it with Shell also works; fetch only the part you need, in the same step as your next tool call if you can. ...]
- blog page done (`9aa7d81`)
- done (`fcc8235`)
- privacy and policy done (`dde67d9`)
- shipping and returns page done (`6f8286b`)
- faq page done (`f19567b`)
- products page fully responsive (`1d6bd40`)
- details page done (`35ec113`)
- tab modified (`1f34c79`)
- products page done (`98824da`)
- products page done (`1f2b83c`)
- card image fully view (`3b51f34`)
- more products added (`8238a2f`)

## 2026-07-20

- about us more section added (`4d3bc0c`)
- navbar and footer sectoin done (`2c1bb4e`)
- contact us page done (`fe1f976`)
- contact us page done (`31443c9`)

## 2026-07-19

- more page modified (`2371061`)
- about us page done (`726ea4f`)
- home page done (`d11e87c`)
- faq section modified (`bfdb464`)
- more section modified (`bb63b27`)
- more section modified (`f913ff9`)
- added out of stack (`31a7dc4`)
- hero sectin modified (`37a4dda`)
- redme.md file done (`af82efd`)
- order system done (`dc7fbae`)
- add to cart done (`30b2dd9`)
- order page modified (`def12a9`)
- details page done (`3262bf2`)
- products added (`5af59d3`)
- hero section done (`ab44d4e`)
- hero sectoin products added (`4e04f44`)
- products added (`8e2c82d`)

## 2026-05-10

- updated footer (`e5dcf62`)
- modify faq and newsLetter sections (`4c49757`)
- modify the testimonial section and convert it to a marquee (`0fa3633`)
- modify organic haritage section (`0740b17`)
- updated flash sale section (`fe90522`)
- updated best selling product section (`18495d8`)

## 2026-05-08

- updated heroSection (`1b9aea2`)

## 2026-05-05

- faqs page done (`ee0039f`)
- shipping and returens page done (`3ee8de1`)
- privacy and policy page done (`eba39a0`)
- contact us page done (`435899d`)
- about us page done (`5fa5cfa`)
- deails page done (`5920a22`)
- products page done (`76f3214`)
- theme provider added (`dc1ec0a`)
- primary color change (`192b46a`)
- header modified (`182c298`)
- header modified (`805bacd`)
- project setup (`5c27e82`)
- Initial commit from Create Next App (`f7ff5bd`)
