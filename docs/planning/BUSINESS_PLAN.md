# Business plan — Implesia Mart

Facts below come from Tushar's planning with Billi on 24 Nov 2026. Unknowns are marked TBD. Do not invent numbers.

বাংলা: টিম ছোট, বাজেট সীমিত। আগে সিম্পল dropshipping, পরে পুরো marketplace।

## Team

Two people:

- **Tushar** — website, Facebook marketing, customer calls, and orders.
- **Tushar's mama** — sourcing, packing, and delivery.

There is no larger ops or marketing team. New tools should save this team time, not add process they cannot run.

## Revenue model

Planned marketplace revenue (once sellers and dropshippers are live):

1. **Subscription** — sellers / dropshippers pay to use the platform. Price and plan tiers are **TBD (Tushar to decide)**.
2. **Commission on profit** — Implesia takes a share of profit, not an undefined cut of revenue. The exact rate is **TBD (Tushar to decide)**.

Until the marketplace exists, Implesia Mart sells its own catalog (kettle, room heater, electric stove, water heater) and fulfils orders with the two-person team.

## Growth and budget

- There is **no paid ads budget** today. The stated approach is organic growth (Facebook, calls, the website).
- Stated volume goal: **50–100 pieces a day**. This is the business goal, not a confirmed target for 24 Nov–24 Dec 2026. The numeric 30-day orders/day target is **TBD (Tushar to decide)** — see [`NEXT_30_DAYS.md`](NEXT_30_DAYS.md).

## Billi's advice (honest pushback)

Billi is not a yes-man. These recommendations were given on 24 Nov 2026. They are advice; not every item is a decided policy yet.

1. **Organic-only is unrealistic** for a 50–100 pcs/day goal with a two-person team and no ad budget. Organic work should continue, but it is unlikely to reach that volume on its own.
2. **Suggest a small paid test:** about **300–500 Tk per day** on Facebook/Meta, measured against cost per order, not vanity reach. Whether to start this, and when, is **TBD (Tushar to decide)**.
3. **Ship a simple dropshipping v1 within the next month** (inside the 24 Nov–24 Dec 2026 window if that plan holds). Do not wait for the full marketplace.
4. **Full marketplace** (seller stores, subscriptions, commission on profit) is a **6–12 month** build, not a next-month launch.
5. **Do not hard-delete orders.** Use cancel or soft delete so history, reports, and stock stay honest. Admin already has a superadmin impact-delete path in code; the recommended business rule going forward is cancel / soft delete, not hard delete of real orders.

## Dropshipping v1 (recommended shape)

Recommended pricing model, pending Tushar's decision:

- Implesia sets a **minimum price**.
- The dropshipper may sell above that minimum and **keeps the markup**.
- Implesia fulfils the order (mama sources, packs, and delivers, as today).

The exact minimum-price rules, how a dropshipper joins, and payout mechanics are **TBD (Tushar to decide)**. See [`NEXT_30_DAYS.md`](NEXT_30_DAYS.md).

## Related products and tools already in the business

These support growth; they are not a marketing budget:

- Facebook / Meta Pixel and Conversion API (dataset `1149497531150111`), with purchase dedup via `event_id` = `purchase_<order_number>`.
- Google Analytics 4 (`G-SPW4M1XN18`).
- Telegram order notifications (Implesia Orders chat).
- Cloudflare Turnstile on public checkout (public site key `0x4AAAAAAGQPLDjA0g1uJ5u7`). The secret is not documented here.

Tushar still has a few of his own items to finish: Search Console sitemap, Meta domain verification, Facebook auto-reply, and filling a missing variant cost price. Those are listed in [`NEXT_30_DAYS.md`](NEXT_30_DAYS.md).
