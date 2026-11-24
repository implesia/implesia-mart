# Daily Handoff & Cross-Device Sync — 2026-11-22

> **Status update (2026-11-24):** This handoff was written on 2026-11-22. Production is no longer waiting on migrations `0100`–`0107`. As of 24 Nov 2026 the production API is on `main` `87b65c2` at Alembic `0109`, and the storefront is on `main` `f9373d06` (Cloudflare version `bdc65f69`). For current planning and release facts, start at `docs/README.md`, then `docs/planning/` and `docs/ops/RELEASE_LOG.md`.

> **Purpose:** Single source of truth for resuming work seamlessly between **Home Laptop** and **Office PC** via Git without copying local AI chat databases.
> **Language Preference (Tushar):** Communicate with Tushar in **Bengali (বাংলা)** in chat sessions. Storefront & Customer Dashboard UI text is in **English**.
> **Core Scale Mandate (ALWAYS KEEP IN MIND):**
> - Target scale: **10,000+ active visitors/users** and **1,000+ sellers/dropshippers**.
> - Every schema, query, API, caching layer, and real-time feature is engineered for high concurrency (proper DB indexes, zero N+1 queries, Redis caching & Pub/Sub, leader-tab WebSocket sharing, strict RBAC isolation).

---

## 1. Completed Work — 2026-11-22 (Phases 11–21, Local Verified, Pending Production Deploy)

### Real-Time WebSocket & Live Communication UI (Phases 20 & 21 — Consuming Backend Phases 18 & 19 / Migration `0108`)
- **Secure BFF Ticket Routes (`app/api/auth/ws-ticket/route.ts`, `app/api/customer/ws-ticket/route.ts`):**
  - Same-origin POST routes using HttpOnly cookies (with refresh rotation) returning `{ ticket, expiresIn, scope, channels, wsUrl }` without exposing JWTs to browser JS.
- **Shared Leader-Tab WebSocket Client (`lib/realtime/ws-client.ts`, `lib/realtime/use-realtime.ts`):**
  - Isolated `"admin"` and `"customer"` scopes with `localStorage` lease + `BroadcastChannel` leader-tab election (at most 1 WebSocket per scope across 10+ tabs), 25s heartbeat ping, exponential backoff with jitter (`1s → 30s`), fresh single-use ticket on reconnect, automatic conversation re-subscription, and `connected` / `reconnecting` / `fallback_polling` states.
- **Instant Notifications Upgrade:**
  - Admin Order Alerts (`order-alerts-provider.tsx`) subscribes to `order.new` for instant chime/toast/browser notification/badge, relaxing HTTP polling to 5 minutes when connected and falling back to 25s/3m when disconnected.
  - Customer Notification Bell (`customer-notification-bell.tsx`) subscribes to `notification.created` and `notification.unread` for instant badge, dropdown, and Web Audio chime (5-minute sync when connected, 60s fallback).
- **Customer Live Support Experience:**
  - Customer BFF routes under `app/api/customer/conversations/**` and typed client `lib/mart-api/communication.ts`.
  - `/dashboard/messages`: 2-pane responsive live support inbox + `"Start New Support Chat"` modal (optional recent Order selector), cursor `"Load older messages"`, typing indicator, image attachments, status badges, and live sidebar unread badge.
  - Floating storefront `SupportChatWidget` (`app/(client)/_components/common/support-chat-widget.tsx`, hidden on `/admin`, `/checkout`, and `/dashboard/messages`) with guest sign-in/WhatsApp/Contact card and logged-in mini live chat drawer.
- **Admin Communication Center (`/admin/communication`):**
  - 3-pane SaaS Inbox (`conversation-list-pane.tsx`, `message-thread-pane.tsx`, `context-pane.tsx`) protected by dynamic RBAC (`useAdminPermissions("communication")`), sidebar `CommunicationBadge`, Open/Unassigned/Unread KPI pills, seller-ready channel tabs, **Public Reply vs Internal Staff Note** (amber + lock icon) mode switcher, image uploads, `Enter`/`Shift+Enter` composer, and collapsible customer/order/staff context pane.
  - `/admin/rbac/roles` automatically surfaces the new `Communication & Live Chat` module in the live permission matrix.
- **Frontend Verification:** `npm test` (399 passed, 0 failed), `npm run lint` (0 errors), `npm run typecheck` (0 errors), `npm run build` (Next.js 16.2.4 production build passed).

### Prior 2026-11-22 & 2026-11-21 Baseline (Phases 6–17 & A–G)
- Security & session hardening, Enterprise Dynamic RBAC (`0106`, `0107`, `/admin/rbac/users`, `/admin/rbac/roles`), Admin Review Management, Global Admin Table `#` + checkboxes, Customer Notifications sound/detail/read-unread, A4 Customer Invoice with inline SVG QR code.
- Customer Auth & 9-page Dashboard (`0102`–`0104`), SaaS Accounting, 7-page Reports Suite + `.xlsx` exports, `/admin/products/[id]/view`, and Superadmin `ImpactDeleteModal` (`0105`).

---

## 2. Production Rollout Checklist (Pending Explicit Approval)
1. **VPS `72.60.199.155` Backup:** Full `pg_dump` backup before any migration.
2. **Backend Deploy:** `git pull origin main` → `alembic upgrade head` (through **`0108`**) → `docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build` (includes internal Redis 7 + `WEB_CONCURRENCY=3`, `DB_POOL_SIZE=10`, `DB_MAX_OVERFLOW=10` = 60 max DB connections < 100 PG limit).
3. **Proxy Verification:** Confirm Caddy `reverse_proxy 127.0.0.1:8000` + Cloudflare **WebSockets = ON** for `wss://mart-api.implesia.com/api/v1/ws`.
4. **Frontend Deploy:** `npm run deploy:vinext` (Cloudflare Workers).
5. **Live Smoke Test:** WS handshake, instant admin & customer notifications, live Customer↔Admin chat + internal note privacy, dynamic RBAC roles, reports, and invoice QR.

---

## 3. Home Laptop Resume Commands (Branch `feat/phases-18-21-realtime-communication`)
```bash
git -C implesia-mart fetch origin
git -C implesia-mart checkout -B feat/phases-18-21-realtime-communication origin/feat/phases-18-21-realtime-communication
cd implesia-mart && npm install && npm test
```
See full daily details in `docs/WORK_REPORT_2026-11-22.md`.

## 4. Next Milestone Backlog
- **SaaS Dropshipping / Seller Portal (Milestone 2/3):** Seller registration & KYC application → Admin approval → Seller Portal (product catalog sync, orders, commissions, payouts, and seller live chat channels already backed by Migration `0108`).
- **SSL Wireless Automated SMS:** Connect production credentials when account is active.
