"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import type { FaqPublic } from "@/lib/mart-api/faq";
import { cn } from "@/lib/utils";

import { Container } from "../common/container";
import { MaterialIcon } from "../common/material-icon";

const CATEGORY_ICONS: Record<string, string> = {
  "অর্ডার ট্র্যাকিং": "package_2",
  "পেমেন্ট ও ক্যাশ অন ডেলিভারি": "payments",
  "রিটার্ন ও রিপ্লেসমেন্ট": "assignment_return",
  "কাস্টমার সাপোর্ট": "support_agent",
  "প্রোডাক্ট কোয়ালিটি": "verified",
  "ডেলিভারি সময়": "schedule",
};

function iconForCategory(category: string): string {
  const trimmed = category.trim();
  if (!trimmed) return "help_outline";
  if (CATEGORY_ICONS[trimmed]) return CATEGORY_ICONS[trimmed];
  const lower = trimmed.toLowerCase();
  if (lower.includes("deliver") || lower.includes("ship")) return "local_shipping";
  if (lower.includes("pay") || lower.includes("cod") || lower.includes("bkash")) return "payments";
  if (lower.includes("return") || lower.includes("refund") || lower.includes("exchange")) {
    return "assignment_return";
  }
  if (lower.includes("order") || lower.includes("track")) return "package_2";
  if (lower.includes("support") || lower.includes("contact")) return "support_agent";
  if (lower.includes("quality") || lower.includes("authentic") || lower.includes("warranty")) {
    return "verified";
  }
  return "help_outline";
}

export function FaqSection({ section }: { section: FaqPublic }) {
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(section.items[0]?.id ?? null);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of section.items) {
      const cat = item.category.trim();
      if (!cat) continue;
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, [section.items]);

  const filteredItems = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return section.items.filter((item) => {
      if (activeCategory !== "all" && item.category.trim() !== activeCategory) return false;
      if (!needle) return true;
      return `${item.question} ${item.answer} ${item.category}`.toLowerCase().includes(needle);
    });
  }, [section.items, activeCategory, search]);

  if (section.items.length === 0) return null;

  const showSearch = section.items.length >= 4;
  const showCategories = categories.length >= 2;

  return (
    <section
      className="relative overflow-hidden bg-gradient-to-b from-[#f6f8f8] via-[#f9fbfb] to-white py-8 sm:py-11 dark:from-[#0c1413] dark:via-[#0e1716] dark:to-background"
      aria-labelledby="home-faq-heading"
    >
      {/* Subtle decorative radial accent */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[36rem] -translate-x-1/2 rounded-full bg-primary/[0.06] blur-3xl dark:bg-primary/[0.09]"
      />

      <Container className="relative px-4 sm:px-6 lg:px-8">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,330px)_minmax(0,1fr)] lg:gap-9">
          {/* Left Sticky Header + Instant Search + Support CTA Card */}
          <div className="space-y-4 lg:sticky lg:top-24">
            <div>
              {section.kicker ? (
                <span className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-primary uppercase ring-1 ring-primary/15">
                  <MaterialIcon name="auto_awesome" className="text-[13px]" />
                  {section.kicker}
                </span>
              ) : null}
              <h2
                id="home-faq-heading"
                className="text-2xl font-bold tracking-tight text-neutral-950 sm:text-3xl dark:text-white"
              >
                {section.title}
              </h2>
              {section.subtitle ? (
                <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-white/65">
                  {section.subtitle}
                </p>
              ) : null}
            </div>

            {showSearch ? (
              <label className="relative block">
                <MaterialIcon
                  name="search"
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[18px] text-neutral-400"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search questions…"
                  aria-label="Search frequently asked questions"
                  className="h-10 w-full rounded-xl border border-neutral-200/90 bg-white pr-9 pl-10 text-sm text-neutral-900 shadow-2xs outline-none transition-all placeholder:text-neutral-400 focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-white/10 dark:bg-[#131c1b] dark:text-white dark:placeholder:text-white/40"
                />
                {search ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearch("")}
                    className="absolute top-1/2 right-2.5 grid size-6 -translate-y-1/2 place-items-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <MaterialIcon name="close" className="text-[15px]" />
                  </button>
                ) : null}
              </label>
            ) : null}

            {/* Compact Help & More Link Card */}
            <div className="rounded-2xl border border-neutral-200/80 bg-white/90 p-4 shadow-2xs backdrop-blur-xs dark:border-white/10 dark:bg-[#131c1b]">
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <MaterialIcon name="support_agent" className="text-[20px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-neutral-950 dark:text-white">
                    Still have questions?
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-neutral-500 dark:text-white/60">
                    Explore our full help center or reach our support team directly.
                  </p>
                </div>
              </div>
              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <Link
                  href={section.moreHref || "/faqs"}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary-ink px-3.5 text-xs font-semibold text-white shadow-2xs transition-all hover:opacity-95"
                >
                  <span>{section.moreLabel || "View all FAQs"}</span>
                  <MaterialIcon name="arrow_forward" className="text-[16px]" />
                </Link>
                <Link
                  href="/contact-us"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 text-xs font-semibold text-neutral-700 transition-colors hover:border-neutral-300 hover:bg-neutral-50 dark:border-white/15 dark:bg-white/5 dark:text-white/85 dark:hover:bg-white/10"
                >
                  <MaterialIcon name="chat" className="text-[15px]" />
                  <span>Contact</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Dynamic Category Chips + Elevated Accordion Cards */}
          <div className="min-w-0 space-y-3.5">
            {showCategories ? (
              <div
                className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                role="tablist"
                aria-label="Filter questions by topic"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === "all"}
                  onClick={() => setActiveCategory("all")}
                  className={cn(
                    "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-all",
                    activeCategory === "all"
                      ? "bg-primary-ink text-white shadow-xs"
                      : "border border-neutral-200/90 bg-white text-neutral-600 hover:border-neutral-300 hover:text-neutral-950 dark:border-white/10 dark:bg-[#131c1b] dark:text-white/70 dark:hover:text-white",
                  )}
                >
                  <span>All topics</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[10px] tabular-nums",
                      activeCategory === "all"
                        ? "bg-white/20 text-white"
                        : "bg-neutral-100 text-neutral-500 dark:bg-white/10 dark:text-white/60",
                    )}
                  >
                    {section.items.length}
                  </span>
                </button>
                {categories.map((cat) => {
                  const active = activeCategory === cat.name;
                  return (
                    <button
                      key={cat.name}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveCategory(cat.name)}
                      className={cn(
                        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all",
                        active
                          ? "bg-primary-ink text-white shadow-xs"
                          : "border border-neutral-200/90 bg-white text-neutral-600 hover:border-neutral-300 hover:text-neutral-950 dark:border-white/10 dark:bg-[#131c1b] dark:text-white/70 dark:hover:text-white",
                      )}
                    >
                      <MaterialIcon
                        name={iconForCategory(cat.name)}
                        className={cn("text-[14px]", active ? "text-white" : "text-primary")}
                      />
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {filteredItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-neutral-300 bg-white px-5 py-10 text-center dark:border-white/15 dark:bg-[#131c1b]">
                <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-neutral-100 text-neutral-400 dark:bg-white/10">
                  <MaterialIcon name="search_off" className="text-[22px]" />
                </span>
                <p className="mt-2.5 text-sm font-semibold text-neutral-900 dark:text-white">
                  No matching questions found
                </p>
                <p className="mt-1 text-xs text-neutral-500 dark:text-white/60">
                  Try another keyword or switch back to all topics.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setActiveCategory("all");
                  }}
                  className="mt-3.5 inline-flex h-8 items-center rounded-full bg-neutral-900 px-3.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredItems.map((block, index) => {
                  const isOpen = openId === block.id;
                  const icon = iconForCategory(block.category);
                  const panelId = `home-faq-panel-${block.id}`;
                  const triggerId = `home-faq-trigger-${block.id}`;

                  return (
                    <div
                      key={block.id}
                      className={cn(
                        "group overflow-hidden rounded-2xl border transition-all duration-200",
                        isOpen
                          ? "border-primary/35 bg-white shadow-sm ring-1 ring-primary/15 dark:border-primary/40 dark:bg-[#131c1b]"
                          : "border-neutral-200/85 bg-white/90 hover:border-neutral-300 hover:bg-white dark:border-white/10 dark:bg-[#131c1b]/80 dark:hover:border-white/20",
                      )}
                    >
                      <h3>
                        <button
                          id={triggerId}
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={panelId}
                          onClick={() => setOpenId(isOpen ? null : block.id)}
                          className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors sm:gap-3.5 sm:px-5 sm:py-4"
                        >
                          <span
                            className={cn(
                              "grid size-9 shrink-0 place-items-center rounded-xl transition-colors",
                              isOpen
                                ? "bg-primary text-white shadow-2xs"
                                : "bg-primary/10 text-primary group-hover:bg-primary/15",
                            )}
                          >
                            <MaterialIcon name={icon} className="text-[18px]" />
                          </span>

                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="text-[14px] font-semibold leading-snug text-neutral-950 sm:text-[15px] dark:text-white">
                                {block.question}
                              </span>
                            </span>
                            {block.category ? (
                              <span className="mt-1 inline-block text-[11px] font-medium text-neutral-400 dark:text-white/45">
                                {String(index + 1).padStart(2, "0")} · {block.category}
                              </span>
                            ) : null}
                          </span>

                          <span
                            aria-hidden
                            className={cn(
                              "grid size-7 shrink-0 place-items-center rounded-full border transition-all duration-200",
                              isOpen
                                ? "rotate-180 border-primary/20 bg-primary/10 text-primary"
                                : "border-neutral-200 bg-neutral-50 text-neutral-500 group-hover:border-neutral-300 dark:border-white/15 dark:bg-white/5 dark:text-white/60",
                            )}
                          >
                            <MaterialIcon name="expand_more" className="text-[18px]" />
                          </span>
                        </button>
                      </h3>

                      <div
                        id={panelId}
                        role="region"
                        aria-labelledby={triggerId}
                        className={cn(
                          "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
                          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                        )}
                      >
                        <div className="overflow-hidden">
                          <div className="border-t border-neutral-100 px-4 pt-3 pb-4 text-sm leading-relaxed text-neutral-600 sm:px-5 sm:pl-[4.25rem] sm:pb-4.5 dark:border-white/10 dark:text-white/75">
                            {block.answer}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
