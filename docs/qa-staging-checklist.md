# Implesia Mart — Staging Manual Verification Checklist (QA Phase 8)

Target environment: `https://implesia-mart-staging.implesiaitltd.workers.dev/`  
Test shop: **QA Test Shop** (`qa-test-shop`, owner `staging-qa-dropshipper@implesia.com`)  
Pre-requisite: Tushar has taken a staging DB backup, merged Phases 1–8 PRs into `testing`, applied migrations `0148`–`0152`, and deployed `testing` to staging.

> **Never** use real customer data or real payment transfers on staging. Use synthetic test values only.

---

## 1. New User Journey (Onboarding)
1. **Discover → Start Free (Logged Out):** Open `/dropshipping` in an incognito window and click **Start Free**.
   - **Expected:** Navigates to `/register?intent=dropshipper&next=%2Fdropshipper%2Fapply` (NOT `/login`).
2. **Register honours `next`:** Complete registration with a fresh test account (`@example.com`, `01700000xxx`).
   - **Expected:** Redirects automatically to `/dropshipper/apply`.
3. **Apply 3-step flow:** Fill Step 1 and Step 2; press Enter inside an input on Step 2.
   - **Expected:** Advances to Step 3 (Review & Confirm) without prematurely submitting; shows clear Starter-by-default upgrade note; submitting creates a pending application without overwriting `users.email` if a different `contact_email` is entered.
4. **Header pending state:** Return to `/` while application is pending.
   - **Expected:** Header shows **Application pending** (not **Become a Dropshipper**).
5. **Admin Approve → Header refresh:** Approve the test dropshipper in Admin (`/admin/dropshipping/partners`), then focus/reload the partner browser tab.
   - **Expected:** Header updates to **Dropshipper Dashboard** without requiring manual logout/login.

## 2. Visual Polish (Icons & Copy)
6. **Material Symbols on slow network:** Throttle network to Slow 3G in DevTools and load `/`, `/dropshipping`, `/dropshipper`, and `/admin/orders`.
   - **Expected:** No raw ligature text (e.g., `location_on`, `delete_outline`, `star_outline`) flashes or stays clipped; all icons render crisply.
7. **Ampersands (`&`):** Inspect pricing cards, checkout, and admin order screens.
   - **Expected:** No literal `&amp;` anywhere in visible UI text.
8. **Copyright `{year}`:** Check main site footer, `/s/qa-test-shop` footer, and Admin/Partner footer editors.
   - **Expected:** Current year (`2026`) renders everywhere; no literal `{year}` text leaks to visitors; editor preview renders the resolved year.

## 3. Storefront Builder (Customize, Draft Preview, Pages)
9. **Customize Save Draft:** Open `/dropshipper/storefront/customize`, reorder/edit a section, click **Save Draft**.
   - **Expected:** Returns HTTP 200 (no 405 Method Not Allowed); toast confirms draft saved; live `/s/qa-test-shop` remains unchanged until published.
10. **Template Badges:** Check Templates tab in Storefront & Customize.
    - **Expected:** Published template shows **Live** badge; draft-only template shows **In draft** badge with explanatory tooltip.
11. **Draft Preview Links:** Click **Preview Draft**, navigate to `/about`, `/products`, `/contact`, and a product page inside preview.
    - **Expected:** Every internal link stays under `/preview/store/qa-test-shop/...` with the preview token preserved; page HTML includes `noindex`; removing/tampering the token blocks draft access.
12. **Store Pages:** Open `/dropshipper/storefront/pages`, toggle a built-in page, observe draft notice, and click **Publish Theme**.
    - **Expected:** Draft notice explains pages publish with the theme; **Publish Theme** publishes cleanly.

## 4. Error Messages (Bilingual & Inline)
13. **Add External Product inline errors:** Open `/dropshipper/products/new` and submit empty/invalid values (price `0`, negative stock, `.txt` image).
    - **Expected:** Field-level inline errors appear under each invalid input (not a generic "Request failed").
14. **Logo upload error:** In `/dropshipper/settings`, attempt to upload a `.txt` file as Shop Logo.
    - **Expected:** Error says **Logo must be a JPEG, PNG, or WEBP file** (NOT "NID image").
15. **Negative profit & low-profit warning:** In `/dropshipper/orders/new`, set selling price = wholesale (profit < 0), then profit = ৳10, then profit = ৳0.
    - **Expected:**
      - Profit < 0 → blocked with 422 `negative_profit`, showing fee breakdown and minimum selling price; no order created.
      - Profit ৳0–৳19 → accepted with yellow soft warning (`low_profit_warning`) in BN/EN without blocking submit.
16. **Bilingual API error match:** Trigger a plan-limit error and a domain error in **EN** mode, then switch dashboard to **বাংলা** and trigger again.
    - **Expected:** Error banner text matches the active language (English in EN, Bangla in বাংলা).

## 5. Plan Limits — Starter, Growth, Business
17. **Starter limits & locks:** On a Starter shop:
    - Try adding a 6th external product → **Expected:** 403 `plan_limit` with Upgrade CTA naming **Growth** / **Business** (never "Pro").
    - Check Incomplete Orders menu & `/dropshipper/notifications` → **Expected:** Sidebar shows lock + **Growth** badge (no count); `incomplete_checkouts` alert toggle is disabled with explanation.
    - Check `/dropshipper/page.tsx` New Seller badge → **Expected:** Info tooltip explains New Seller trust tier (active Implesia orders) separately from subscription plan.
18. **Growth features:** On a Growth shop:
    - Abandon checkout on `/s/qa-test-shop/checkout` with an 11-digit phone and ৳570 item → open `/dropshipper/orders/incomplete` → click **Convert to Order**.
    - **Expected:** `/dropshipper/orders/new` pre-fills customer details AND cart items/quantities/prices (৳570); submitting marks the incomplete record `Converted` and links `order_id`.
    - Verify GTM / Meta CAPI fields save and Growth templates apply cleanly.
19. **Business features:** On a Business shop:
    - Add a custom domain without DNS configured → click **Check Now**.
      - **Expected:** Status shows **DNS not found — add these records** with expected CNAME/TXT records (NOT "Securing (SSL)").
    - Create a custom page (`/p/eid-offers`) in Store Pages and apply Mega Store / Brand Showcase templates.
      - **Expected:** Succeeds without plan-lock errors.

## 6. Billing, Wallet & Payouts
20. **Billing current plan & early renewal:** Open `/dropshipper/billing` on an active paid plan.
    - **Expected:** Current plan shows **Current plan · ends on \<Dhaka date\>** and **Renew early** (not generic "Pay"); lower tiers show **Downgrade** info. Clicking **Renew early** (rapid double-click) creates **1** ledger debit and extends `period_end` by +30 days from existing end date.
21. **Duplicate TrxID protection:** Submit a top-up with TrxID `QATEST001`, then submit another top-up with `qatest 001`, then a manual plan payment with `QATEST001`.
    - **Expected:** First accepted; second and third return 409 `duplicate_trx_id` with bilingual message in UI.
22. **Concurrent admin approve:** Open the pending top-up in two admin tabs and click **Approve** simultaneously.
    - **Expected:** Wallet balance increases **once**; second request is idempotent.
23. **Payout double-submit:** On `/dropshipper/wallet`, click **Request Payout** rapidly.
    - **Expected:** Button disables while pending; identical `Idempotency-Key` creates at most **1** payout request.

## 7. Catalog Quality & Storefront i18n
24. **Catalog add:** Open `/dropshipper/catalog` and add 2 distinct products.
    - **Expected:** Default selling price leaves positive margin (displayed before adding); each product retains its own description and opens its own product URL cleanly.
25. **Storefront BN/EN + shopper switch:**
    - Open `/s/qa-test-shop` in default **বাংলা** → walk Home → Product → Cart Drawer → Checkout → Order Status.
      - **Expected:** All UI labels are natural Bangla (`অর্ডার নম্বর`, `ডেলিভারি চার্জ`, `মোট প্রদেয়`); no mixed English labels.
    - Click **EN** in the storefront header → repeat Home → Cart → Checkout → Order Status → reload page.
      - **Expected:** All UI labels switch to English and persist after reload.
    - In `/dropshipper/settings`, change **Storefront Default Language** to `English`, save, and open `/s/qa-test-shop` in incognito → opens in English. Restore to `বাংলা`.
26. **Dashboard BN/EN consistency:** Switch dashboard between **EN** and **বাংলা** on **Domain**, **Customize**, and **Pages**.
    - **Expected:** 100% English in EN mode and 100% Bangla in বাংলা mode.

## 8. Mobile Responsiveness, Support Chat & Admin Sign-Out
27. **Narrow mobile widths (320 / 360 / 390 px):** Inspect main site header, `/dropshipper` header, and `/s/qa-test-shop` header in DevTools device emulator.
    - **Expected:** Labels truncate cleanly; no text wrapping collisions or horizontal overflow.
28. **Support Chat:** Visit `/dropshipper/messages`.
    - **Expected:** Subtitle shows human text ("Direct line to the Implesia Mart team" / Bangla), not raw `dropshipper_support`; visiting does not auto-create empty conversations.
29. **Admin Sign-Out:** Sign out from `/admin`.
    - **Expected:** Both admin and customer storefront session cookies are cleared cleanly.
