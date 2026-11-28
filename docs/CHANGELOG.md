# Changelog

Newest first. Every task adds an entry: date, what changed, files touched, and anything the backend repo (`implesia-mart-backend`) must change.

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
