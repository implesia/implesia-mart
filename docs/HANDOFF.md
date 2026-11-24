# Daily Handoff & Cross-Device Sync — 2026-11-22

> **Status update (2026-11-24):** This handoff was written on 2026-11-22. Production is no longer waiting on migrations `0100`–`0107`. As of 24 Nov 2026 the production API is on `main` `87b65c2` at Alembic `0109`, and the storefront is on `main` `f9373d06` (Cloudflare version `bdc65f69`). For current planning and release facts, start at `docs/README.md`, then `docs/planning/` and `docs/ops/RELEASE_LOG.md`.

> **Purpose:** Single source of truth for resuming work seamlessly between **Home Laptop** and **Office PC** via Git without copying local AI chat databases.
> **Language Preference (Tushar):** Communicate with Tushar in **Bengali (বাংলা)** in chat sessions. Storefront & Customer Dashboard UI text is in **English**.
> **Core Scale Mandate (ALWAYS KEEP IN MIND):**
> - Target scale: **10,000+ active visitors/users** and **1,000+ sellers/dropshippers**.
> - Every future schema, query, API, caching layer, and real-time feature must be engineered for high concurrency (proper DB indexes, zero N+1 queries, Redis caching & Pub/Sub, stateless horizontal scaling, strict RBAC isolation).

---

## 1. Completed Work — 2026-11-22 Session (Phases 11–17)

All of the following were implemented across `implesia-mart` (Frontend) and `implesia-mart-backend` (Backend):

### Security, Session Stability & Enterprise Dynamic RBAC (Phases 11, 16, 17 — Migrations `0106` & `0107`)
- **Fixed Critical Admin Login Hole (Point 12):** Blocked `customer` / non-staff accounts from logging into `/api/v1/auth/login`, `/api/v1/auth/refresh`, and frontend `lib/auth/bff.ts` (never sets admin cookies for non-staff roles).
- **Fixed Admin Auto-Logout Bug (Point 4):** Added a rotation grace window in `refresh_token_service.py` to prevent concurrent polling/multi-tab/Cloudflare isolate refresh races from triggering false reuse-detection family revocation; added proactive leader-tab session refresh and safe 5xx handling in `bff.ts`.
- **Dynamic Role Permissions (Phase 16 — Migration `0106_dynamic_role_permissions.py`):**
  - Added `role_permissions` table + `app/services/permission_service.py` + `require_module_access()` server-side enforcement across all `/api/v1/admin/*` endpoints.
  - Exposed live `permissions` map in `/api/v1/auth/me` and `/api/auth/session`; enforced live UI visibility/guards in Admin Sidebar and pages.
- **Dynamic Custom Roles (Phase 17 — Migration `0107_dynamic_roles.py`):**
  - Added `roles` table (`app/models/role.py`), migrated `users.role` to `String(50)` FK -> `roles.slug`, seeded protected system roles (`superadmin`, `editor`, `viewer`, `customer`).
  - Added full Custom Staff Role CRUD + Safe Delete with user reassignment (`GET/POST /api/v1/users/roles`, `PATCH/DELETE /api/v1/users/roles/{slug}`, `delete-impact`).
  - Built `/admin/rbac/users` (all users & staff directory, role assignment, active toggle, create staff) and `/admin/rbac/roles` (Create/Edit/Delete custom roles + interactive live Module Permission Matrix).

### Admin Inventory, Tables & Review Management (Phases 12 & 13)
- **Purchases Page:** Added Supplier View, Edit, and Safe Delete actions.
- **New Purchase Page:** Product search now displays product thumbnail images alongside name/SKU/stock/cost.
- **Global Admin Table Standardization:** Built reusable `table-selection.tsx` and added pagination-aware serial numbers (`#`) and selection checkboxes across all Admin tables (Products, Orders, Suppliers, Purchases, Stock History, Badges, Coupons, Inquiries, Carts, Reports, Reviews, RBAC Users).
- **Admin Review Management Module:** Added `/api/v1/admin/reviews/*` (`overview`, list, `by-product`, `PATCH`, `DELETE`) and collapsible Admin Sidebar section (`/admin/reviews`, `/admin/reviews/list`, `/admin/reviews/products`, `/admin/reviews/products/[productId]`).

### Customer Notifications & Invoice Redesign (Phases 14 & 15)
- **Customer Notification Overhaul:**
  - Added Web Audio API chime sound with cross-tab deduplication + mute toggle in `customer-notification-bell.tsx`.
  - Created dedicated Notification Details page (`/dashboard/notifications/[id]`); clicking a notification in navbar dropdown or list routes to its detail page.
  - Removed customer delete access (30-day auto-purge + Admin-only delete via `admin_notifications.py`).
  - Added Read/Unread toggle (`PATCH .../unread` / `is_read`) and clear visual distinction between Unread vs Read cards.
- **Industry-Standard Customer Invoice:** Redesigned A4 printable invoice (`dashboard/orders/_components/customer-invoice.tsx`) with Implesia Mart logo, itemized breakdown, payment status badge, and scannable **bottom-right QR code** (pure inline SVG, zero external dependency).

---

## 2. Prior Completed Baseline — 2026-11-21 (Already on `main`)
- **Customer Platform (Phases 6–10, Migrations `0102`–`0104`):** Customer auth, 9-page English Customer Dashboard, avatar upload, auto guest-to-account cart merge, order tracking, purchased products history, 30-day notifications, verified purchaser product reviews.
- **SaaS Admin Accounting & Reports (Phases A–G, Migration `0105`):** `products.supplier_id`, `product_variants.cost_price`, returned orders excluded from realized sales/profit, walk-in offline order immediate delivery + due collection, 7-page SaaS Reports Suite + `.xlsx` exports, `/admin/products/[id]/view`, and superadmin `ImpactDeleteModal`.

---

## 3. Tomorrow's Plan & TODO (Office PC Workstream)

### A. Real-Time Notification & Communication Architecture (WebSocket + Redis Pub/Sub)
- **Why Upgrade from Current Polling:**
  - Current system uses HTTP Polling (Admin: 25s/3m, Customer: 60s). Fine for <500 users, but at **10,000+ users & 1,000+ sellers**, HTTP polling wastes bandwidth/DB connections and cannot power live chat.
- **Target Architecture (Scalable for 10k+ Users & 1k+ Sellers):**
  - **Transport:** **WebSocket** (`wss://mart-api.implesia.com/ws/...`) powered by FastAPI ASGI + **Redis Pub/Sub** (critical so multiple Gunicorn/Uvicorn workers broadcast events across all connected clients seamlessly).
  - **Persistence & Reliability:** PostgreSQL remains the source of truth (`customer_notifications`, `conversations`, `messages`). WebSocket delivers instant push when online; offline users fetch missed events/messages on reconnect + optional Web Push / Telegram / SMS fallback.
  - **Connection Hygiene:** JWT auth handshake, heartbeat ping/pong, exponential backoff reconnect, per-user connection limits, and Redis-backed presence (online/offline/typing).

### B. Direct Communication / Chat System (TODO — Build Next)
- **3 Conversation Channels:**
  1. **Customer ↔ Seller** (direct product/order messaging with dropshipper/vendor).
  2. **Seller ↔ Admin** (operational support, approval queries, payout/order issues).
  3. **Customer ↔ Implesia Mart Support / Admin** (direct customer helpline chat).
- **RBAC & Oversight Integration:**
  - Register a dedicated `communication` module in `MODULE_DEFINITIONS` so Superadmin can grant access to **any role** (e.g., `Communication Manager`, `CMS Management`, `Support Agent`) via `/admin/rbac/roles`.
  - **Admin Oversight:** Superadmin and permitted roles can view/monitor Customer↔Seller & Support threads and jump in to reply directly when needed.
- **Database Schema Plan (for tomorrow):**
  - `conversations` (`id`, `type`: `customer_support | seller_support | customer_seller`, `customer_id`, `seller_id`, `order_id?`, `product_id?`, `assigned_staff_id?`, `status`: `open | resolved | closed`, `last_message_at`, `created_at`, indexes on participants + `last_message_at`).
  - `messages` (`id`, `conversation_id`, `sender_id`, `sender_role`, `body`, `attachment_url?`, `is_internal_note`, `created_at`, composite index on `(conversation_id, created_at)`).
  - `conversation_read_states` (`conversation_id`, `user_id`, `last_read_at` — fast unread counts without scanning all messages).

### C. SaaS Dropshipping Engine (Upcoming Major Milestone)
- Anyone can register and apply as a **Dropshipper / Seller** (application form with business/KYC/payout info).
- Admin reviews application -> Approves / Rejects -> Approved seller gets access to Seller/Dropshipper Portal to list/sell Implesia Mart products, track commissions, payouts, and chat with customers/admin.

### D. DevOps & Production Deployment (Pending Rollout)
- Live production (`mart-api.implesia.com` VPS `72.60.199.155` & `mart.implesia.com` Cloudflare Workers) is still behind (`0100`–`0107` not yet applied to production).
- **Safe Rollout Order:**
  1. Backup production PostgreSQL (`pg_dump` on VPS).
  2. Pull `main` on VPS -> run `alembic upgrade head` (through `0107`) -> `docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build`.
  3. Deploy frontend `npm run deploy:vinext`.
  4. Verify live smoke tests (Auth, RBAC, Reviews, Notifications, Invoice QR, Reports).
  5. Note for WebSocket on VPS: ensure Caddy/Cloudflare proxy allows WebSocket upgrades (`Upgrade` / `Connection` headers) on `/ws/*`.

---

## 4. Quick Resume Checklist on Office PC Tomorrow
1. Pull latest `main` in both repos:
   ```bash
   git -C implesia-mart pull origin main
   git -C implesia-mart-backend pull origin main
   ```
2. Apply migrations up to `0107` on Office PC local DB:
   ```bash
   cd implesia-mart-backend && alembic upgrade head
   ```
3. In Antigravity on Office PC, say:
   > *"আমার সাথে বাংলায় কথা বলবে। `docs/HANDOFF.md` পড়ো—আজকে আমরা WebSocket Notification ও Communication System (Customer-Seller-Admin Chat) নিয়ে কাজ করব।"*
