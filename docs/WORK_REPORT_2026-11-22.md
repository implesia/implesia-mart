# Work Report — 2026-11-22 (Phases 18–21: Real-Time WebSocket, Redis Pub/Sub & Direct Communication Engine)

**Git Branch (Both Repos):** `feat/phases-18-21-realtime-communication`
**Alembic Single Head:** `0108` (`alembic/versions/0108_communication_system.py`)

---

## 1. Completed Work Today (2026-11-22)

### Pre-flight Local Office PC Sync
- Repaired stale `.venv/bin/*` shebangs in `implesia-mart-backend` and verified Python 3.12, `alembic`, `pytest`, `ruff`, and `mypy`.
- Started local Docker PostgreSQL (`localhost:5434`) & Redis 7 (`localhost:6381`) and upgraded local DB cleanly through `0107` and `0108 (head)`.

### Backend (`implesia-mart-backend`) — Phases 18 & 19 + DevOps Hardening
1. **Phase 18 — Monolith Concurrency Hardening & Real-Time WebSocket + Redis Pub/Sub Foundation:**
   - Configurable PostgreSQL pool (`DB_POOL_SIZE=10`, `DB_MAX_OVERFLOW=10`, `DB_POOL_TIMEOUT=15`, `DB_POOL_RECYCLE=1800`, `pool_pre_ping=True`).
   - Bounded async Redis client (`app/services/redis_client.py`) & single worker Pub/Sub subscriber loop (`app/services/realtime_hub.py`) with transparent in-process fallback, 30s single-use `GETDEL` WS auth tickets, 60s TTL presence keys, and sliding-window WS rate limiting (`20 events / 10s`).
   - Hardened `WS /api/v1/ws?ticket=...` + `POST /api/v1/auth/ws-ticket` + `POST /api/v1/customer/ws-ticket`: **zero DB session held inside the WS loop**, max 5 concurrent sockets/user (`4008`), 4 KB frame cap (`1009`), 60s idle timeout (`4000`), `ping`/`pong`, ephemeral `typing`, and `subscribe_conversation`.
   - Real-time `order.new` and `notification.created` / `notification.unread` event push in `order_service.py` and `notification_service.py`.
2. **Phase 19 — High-Scale, Seller-Ready Direct Communication Engine:**
   - Additive migration `0108_communication_system.py` (`conversations`, `messages`, `conversation_read_states`, composite DESC indexes, `communication` RBAC defaults).
   - Dynamic RBAC module `communication` (`superadmin=full`, `editor=read_write`, `viewer=read_only`, grantable to custom roles).
   - Customer & Admin communication REST endpoints (`customer_communication.py`, `admin_communication.py`) with strict participant isolation, internal note privacy (REST, preview, unread counts, and WS frames), O(1) cursor pagination, zero-N+1 aggregated unread counts, `20 msgs / 10s` send rate limit, `/media/chat/` image uploads, and 5-minute throttled offline `CustomerNotification`.
3. **Production DevOps Audit (`docker-compose.prod.yml`):**
   - Added internal `redis:7-alpine` service + `WEB_CONCURRENCY=3` × `(10 + 10) = 60 < 100` PG `max_connections` pool math + Caddy v2 & Cloudflare WebSocket upgrade documentation.
4. **Backend Verification:** `ruff check .` (pass), `mypy app` (0 issues in 414 files), `alembic heads` = `0108 (head)`, `pytest` Phase 18–19 suite (**17 passed**).

### Frontend (`implesia-mart`) — Phases 20 & 21
1. **Phase 20 — Shared Leader-Tab WebSocket Client & Instant Notification Upgrade:**
   - Same-origin BFF ticket routes: `POST /api/auth/ws-ticket` & `POST /api/customer/ws-ticket` (HttpOnly cookies, refresh rotation, never exposes JWTs to browser JS).
   - Isolated `"admin"` and `"customer"` leader-tab WebSocket client (`lib/realtime/ws-client.ts`, `lib/realtime/use-realtime.ts`) using `localStorage` lease + `BroadcastChannel` so at most 1 WebSocket opens per scope across 10+ tabs, with 25s heartbeat ping, exponential backoff with jitter (`1s → 30s`), fresh re-ticket on reconnect, and `connected` / `reconnecting` / `fallback_polling` state.
   - Instant `order.new` alerts in Admin (`order-alerts-provider.tsx`: 5-min reconciliation when connected / 25s–3m fallback) and instant `notification.created` / `notification.unread` in Customer Notification Bell (`customer-notification-bell.tsx`: 5-min sync when connected / 60s fallback).
2. **Phase 21 — Full Live Communication UI:**
   - Customer BFF proxy routes (`app/api/customer/conversations/**`) + typed clients (`lib/mart-api/communication.ts`, `lib/mart-api/admin-communication.ts`).
   - Customer Dashboard 2-pane live chat at `/dashboard/messages` (`Start New Support Chat` modal with optional Order selector, real-time WS stream, cursor `Load older messages`, typing indicator, image attachments, status badges), live unread badge on `"Support Chat"` sidebar link, and floating storefront `SupportChatWidget` (hidden on `/admin`, `/checkout`, and `/dashboard/messages`).
   - Admin 3-pane SaaS Communication Center at `/admin/communication` protected by dynamic RBAC (`useAdminPermissions("communication")`), live sidebar `CommunicationBadge`, KPI pills, seller-ready channel tabs, **Public Reply vs Internal Staff Note** (amber + lock) mode switcher, image uploader, and collapsible customer/order/staff context pane. Automatically included in `/admin/rbac/roles`.
3. **Frontend Verification:**
   - `npm test`: **399 passed, 0 failed** (including `tests/realtime-ws-client.test.ts` & `tests/communication-ui.test.ts`).
   - `npm run lint`: **0 errors**.
   - `npm run typecheck`: **0 errors**.
   - `npm run build`: **Next.js 16.2.4 production build passed**.

---

## 2. How to Pull & Resume on Home Laptop

Run these commands on your Home Laptop to pull today's exact branch in both repos:

```bash
# 1. Backend
cd /path/to/implesia-mart-backend
git fetch origin
git checkout -B feat/phases-18-21-realtime-communication origin/feat/phases-18-21-realtime-communication
# Start local Postgres & Redis, then run migration 0108:
alembic upgrade head
alembic current   # expected: 0108 (head)

# 2. Frontend
cd /path/to/implesia-mart
git fetch origin
git checkout -B feat/phases-18-21-realtime-communication origin/feat/phases-18-21-realtime-communication
npm install
npm test
```

---

## 3. Remaining / Next Steps
- [ ] Review & merge `feat/phases-18-21-realtime-communication` into `main` in both repos when ready.
- [ ] Execute production rollout on VPS `72.60.199.155` (`pg_dump` backup → `alembic upgrade head` through `0108` → rebuild API + Redis 7 → deploy Cloudflare Workers frontend → live smoke test).
- [ ] Start **Milestone 2/3: SaaS Dropshipping / Seller Portal** (seller onboarding, portal, catalog sync, commissions, payouts, and activating `seller_support` / `customer_seller` chat channels).
