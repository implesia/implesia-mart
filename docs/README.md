# Implesia Mart documentation

This `docs/` folder is the planning and knowledge home for the frontend repo (`implesia-mart`). The API lives in `implesia-mart-backend`. Business, mission, roadmap, and the 30-day plan are written here so anyone — including a future AI — can pull the repo and understand the project.

বাংলা: প্রজেক্ট পুল করে AI-কে এই ফোল্ডারটা পড়তে দিলেই planning বোঝা যাবে।

## AI start here

Read in this order before changing code or giving advice:

1. **This file** — map of all docs and what is current.
2. [`planning/WORKING_AGREEMENT.md`](planning/WORKING_AGREEMENT.md) — how work is planned, coded, and released; rules you must keep.
3. [`planning/MISSION_VISION.md`](planning/MISSION_VISION.md) and [`planning/BUSINESS_PLAN.md`](planning/BUSINESS_PLAN.md) — what the business is and is not.
4. [`planning/ROADMAP.md`](planning/ROADMAP.md) and [`planning/NEXT_30_DAYS.md`](planning/NEXT_30_DAYS.md) — what is done, in progress, and next.
5. [`ops/RELEASE_LOG.md`](ops/RELEASE_LOG.md) — what is live in production. Do not trust older "not live" notes without checking this file.
6. Then the technical docs below: `PROJECT_OVERVIEW.md`, `BUSINESS_LOGIC.md`, `API.md`, `CHANGELOG.md`, `TODO.md`, `AI_INSTRUCTIONS.md`.

Rules in short: never invent numbers or dates; never print secrets (document variable names only); never push, merge, or deploy without Tushar's approval; migrations are additive only; take a backup before any production deploy or migration. Fatema Agro is a separate business.

## Planning (source of truth for the business)

| File | What it covers |
| --- | --- |
| [planning/MISSION_VISION.md](planning/MISSION_VISION.md) | Mission, vision, category expansion, marketplace goal. Fatema Agro is separate. |
| [planning/BUSINESS_PLAN.md](planning/BUSINESS_PLAN.md) | Team, revenue, growth, and Billi's honest advice. |
| [planning/ROADMAP.md](planning/ROADMAP.md) | Phases and status: done, in progress, next. |
| [planning/NEXT_30_DAYS.md](planning/NEXT_30_DAYS.md) | Targets for 24 Nov–24 Dec 2026, weekly plan, KPIs, and open decisions. |
| [planning/WORKING_AGREEMENT.md](planning/WORKING_AGREEMENT.md) | How Tushar, Billi, MDev Bot, and DevOps Bot work together. |

## Operations

| File | What it covers |
| --- | --- |
| [ops/RELEASE_LOG.md](ops/RELEASE_LOG.md) | Production releases and current infra (Slasha, Cloudflare Workers Builds, backups). Start here for "what is live?". |

## Technical docs (this repo)

| File | What it covers |
| --- | --- |
| [AI_INSTRUCTIONS.md](AI_INSTRUCTIONS.md) | Rules every AI and developer must follow before and after a task. |
| [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) | What the frontend is, stack, folders, how to run it, environment variable *names* only. |
| [BUSINESS_LOGIC.md](BUSINESS_LOGIC.md) | How the UI applies the API's rules. Update when a rule changes. |
| [API.md](API.md) | Which page uses which backend endpoint. |
| [CHANGELOG.md](CHANGELOG.md) | What changed and when (newest first). Every task adds an entry. |
| [TODO.md](TODO.md) | Known gaps and open work. Some older "not live" items may be outdated; check `ops/RELEASE_LOG.md` and `planning/ROADMAP.md`. |
| [HANDOFF.md](HANDOFF.md) | Session handoff from 2026-11-22. **Stale on production status** (it still says migrations `0100`–`0107` are pending; they are not). Use `ops/RELEASE_LOG.md` and `planning/` for current state. |
| [WORK_REPORT_2026-11-21.md](WORK_REPORT_2026-11-21.md) | Work report for 2026-11-21. Historical. |

## Backend repo docs

The API repo is `implesia-mart-backend`. It has its own `docs/` (overview, business logic, API, changelog, TODO, and ops notes). A short pointer file there (`docs/PLANNING_POINTER.md`) sends planning readers back here.

Note: backend `docs/backup-restore.md` still describes an older Render Postgres runbook. Current production backup practice (Slasha, daily local + R2 copies) is recorded in `ops/RELEASE_LOG.md`.

## Repositories and live sites

- Storefront: <https://mart.implesia.com> — repo `implesia/implesia-mart`
- API: <https://mart-api.implesia.com> — repo `implesia/implesia-mart-backend`
- Company: Implesia It Ltd
