# Next 30 days — 24 Nov to 24 Dec 2026

Window: **24 Nov 2026 – 24 Dec 2026** (Asia/Dhaka). This is a proposed week-by-week plan from the 24 Nov 2026 planning session. It is not a locked schedule. Items Tushar has not decided are marked TBD.

বাংলা: এই এক মাসে dropshipping v1 এবং অটোমেশনগুলো এগিয়ে নেওয়াই মূল লক্ষ্য।

## Goals for the window

- Keep the 24 Nov 2026 production release stable (checkout with Turnstile, reports, no data loss).
- Finish the **realtime chat** production release (approved; result pending at the time this was written).
- Start, and as far as possible finish, the **five automations**.
- Advance **Orders Management** so packing and calling are faster for a two-person team.
- Launch a **simple dropshipping v1**, not the full marketplace.
- Tushar completes his own live-site items: Search Console sitemap, Meta domain verification, Facebook auto-reply, and the missing variant cost price.

## Measurable KPIs

| KPI | Target in this window | Notes |
| --- | --- | --- |
| Orders / day | **TBD (Tushar to decide)** | The business goal is 50–100 pcs/day. That is not confirmed as the 30-day target. Track the daily number from admin reports. |
| Automations live | 5 | Telegram daily summary + packing list; email + WhatsApp `wa.me`; Facebook/Google product feeds; order status page upgrade; Steadfast courier API. |
| Dropshipping v1 launched | Yes, by 24 Dec 2026 if the pricing model is decided in time | Blocked on the pricing decision below. |
| Search Console sitemap | Submitted and checked | Tushar's item. |
| Meta domain verification | Completed | Tushar's item. |
| Facebook auto-reply | On | Tushar's item. |
| Missing variant cost price | Filled | One variant was missing a cost price; fill it so profit reports stay honest. |

## Weekly breakdown (proposed)

### Week 1 — 24–30 Nov 2026

- Confirm the 24 Nov 2026 release is healthy (checkout, Turnstile, row counts, reports).
- Finish the realtime chat release (backup, migrate `0110` only after the backup, verify, then record the result in `docs/ops/RELEASE_LOG.md`). If it fails, stop and wait for Tushar; do not roll back or restore without his OK.
- Tushar: Search Console sitemap, Meta domain verify, fill the missing variant cost price, Facebook auto-reply.
- Decision: whether to close stale backend PRs #9, #10, and #19.
- Start the five automation prompts in Antigravity (Tushar runs them; Billi already offered to supply the prompts).
- Decision needed early: dropshipping pricing model (see below), so v1 can start in week 3–4.

### Week 2 — 1–7 Dec 2026

- Continue and, if possible, ship the first automations (Telegram daily summary + packing list is a good first live win for packing).
- Orders Management: A4 invoice and 4×6 / A6 label, call status, duplicate warning, Ready to Pack / Packed.
- Keep watching production after the chat release.

### Week 3 — 8–14 Dec 2026

- Finish remaining automations (feeds, order status page, Steadfast API, email + WhatsApp).
- Offline order entry synced to reports.
- If the pricing model is decided, start dropshipping v1 (simple path only).

### Week 4 — 15–24 Dec 2026

- Launch dropshipping v1 if the model and build are ready.
- Catch up anything slipped from weeks 1–3.
- Review the month: orders/day, which automations are actually live, and whether v1 launched. Adjust January work from facts, not hope.

## Pending decisions (Tushar)

1. **Dropshipping pricing model.** Billi recommends: Implesia sets a minimum price; the dropshipper keeps any markup. Subscription price, commission rate, and join/payout rules are also **TBD (Tushar to decide)**.
2. **Close stale backend PRs #9, #10, and #19?** The work is already on `main`. Closing needs Tushar's OK.
3. **Orders/day target for this 30-day window.** The 50–100 pcs/day figure is the longer business goal.
4. **Whether to run a 300–500 Tk/day ad test** (Billi's advice; there is no ads budget today).
5. **When to start later categories** (AC, TV, washing machine, blender, then clothing/surgical). Not required in this 30-day window.

## Out of scope for these 30 days

- Full marketplace (seller stores, subscriptions, commission engine) — planned in 6–12 months, not this month.
- Fatema Agro work — separate business.
- Merging realtime chat or these docs to `main` from this planning branch. Chat has its own DevOps release. These planning docs go to `testing` first.
