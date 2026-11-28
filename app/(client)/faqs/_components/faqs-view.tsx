"use client";

import { useMemo, useState } from "react";

import { Input } from "@/components/ui/input";
import type { FaqCallout } from "@/lib/mart-api/faq-callout";
import type { FaqCategories } from "@/lib/mart-api/faq-categories";
import type { FaqHelp } from "@/lib/mart-api/faq-help";
import type { FaqHero } from "@/lib/mart-api/faq-hero";
import type { FaqItem } from "@/lib/mart-api/faq-items";
import type { FaqListing } from "@/lib/mart-api/faq-listing";
import { cn } from "@/lib/utils";

import { Container } from "../../_components/common/container";
import { JsonLd } from "../../_components/common/json-ld";
import { MaterialIcon } from "../../_components/common/material-icon";
import { FaqsCategories } from "./faqs-categories";
import { FaqsHelpCta } from "./faqs-help-cta";
import { FaqsEmpty, FaqsList } from "./faqs-list";

export function FaqsView({
  hero,
  categories,
  listing,
  callout,
  items,
  help,
}: {
  hero: FaqHero | null;
  categories: FaqCategories | null;
  listing: FaqListing | null;
  callout: FaqCallout | null;
  items: FaqItem[];
  help: FaqHelp | null;
}) {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const normalizedQuery = query.trim().toLowerCase();
  const showCategories = Boolean(categories?.isActive);
  const categoryItems = categories?.isActive
    ? categories.items.filter((item) => item.label.trim() && item.isActive !== false)
    : [];
  const allLabel = categories?.isActive ? categories.allLabel.trim() : "";
  const selected =
    showCategories &&
    (activeCategory === "all" || categoryItems.some((item) => item.id === activeCategory))
      ? activeCategory
      : "all";
  const questions = items.filter((item) => item.isActive !== false && item.question.trim());

  const filtered = useMemo(() => {
    return questions.filter((item) => {
      const inCategory = selected === "all" || item.categoryId === selected;
      if (!inCategory) return false;
      if (!normalizedQuery) return true;
      return (
        item.question.toLowerCase().includes(normalizedQuery) ||
        item.answer.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [questions, selected, normalizedQuery]);

  // "All" without a search: show the questions under their category headings.
  const groups =
    showCategories && selected === "all" && !normalizedQuery
      ? categoryItems
          .map((category) => ({
            category,
            items: filtered.filter((item) => item.categoryId === category.id),
          }))
          .filter((group) => group.items.length > 0)
      : [];
  const grouped = groups.length > 0;
  const ungrouped = grouped
    ? filtered.filter((item) => !categoryItems.some((category) => category.id === item.categoryId))
    : [];

  const categoryTitle =
    selected === "all"
      ? allLabel
      : (categoryItems.find((item) => item.id === selected)?.label ?? allLabel);
  const trending = hero?.isActive
    ? hero.trending.filter((item) => item.label.trim() && item.isActive !== false)
    : [];

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <>
      <JsonLd data={faqJsonLd} />
      {hero?.isActive ? (
        <section className="w-full bg-[#f5f6f8] pt-2 pb-4 sm:pb-6">
          <Container className="w-full px-4 sm:px-6 lg:px-8">
            <div
              className={cn(
                "relative isolate w-full overflow-hidden rounded-3xl px-5 py-8 text-center shadow-[0_24px_56px_-28px_rgba(4,24,22,0.6)] ring-1 ring-white/10 sm:px-8 sm:py-10 lg:py-12",
                "bg-[linear-gradient(125deg,#072422_0%,#061018_52%,#05070c_100%)]",
              )}
            >
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(40rem_18rem_at_50%_0%,rgba(43,192,181,0.28),transparent_65%)]"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] [background-image:radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px]"
              />
              <div className="relative z-10 mx-auto max-w-xl">
                {hero.eyebrow.trim() ? (
                  <p className="mb-2.5 inline-flex items-center rounded-full bg-primary/15 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#7de0cf] uppercase ring-1 ring-primary/25 sm:text-xs">
                    {hero.eyebrow}
                  </p>
                ) : null}
                {hero.title.trim() ? (
                  <h1 className="mb-3 text-[1.45rem] leading-[1.2] font-bold tracking-tight text-white sm:text-3xl lg:text-[2.25rem]">
                    {hero.title}
                  </h1>
                ) : null}
                {hero.subtitle.trim() ? (
                  <p className="mb-5 text-sm leading-relaxed text-white/75 sm:mb-6 sm:text-[15px]">
                    {hero.subtitle}
                  </p>
                ) : null}
                <div role="search" className="relative mx-auto max-w-xl">
                  <MaterialIcon
                    name="search"
                    className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[20px] text-neutral-400"
                  />
                  <Input
                    type="search"
                    enterKeyHint="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={hero.placeholder}
                    className="h-12 rounded-full border-0 bg-white pr-12 pl-11 text-base [&::-webkit-search-cancel-button]:hidden text-neutral-950 shadow-lg shadow-black/20 placeholder:text-neutral-400 focus-visible:ring-2 focus-visible:ring-primary/50"
                    aria-label={hero.searchLabel.trim() || "Search"}
                  />
                  {query.trim() ? (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-neutral-500 hover:bg-[#f5f6f8] focus-visible:outline-2 focus-visible:outline-primary"
                      aria-label={hero.clearLabel.trim() || "Clear search"}
                    >
                      <MaterialIcon name="close" className="text-[18px]" />
                    </button>
                  ) : null}
                </div>
                {trending.length > 0 ? (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {hero.trendingLabel.trim() ? (
                      <span className="text-[11px] font-medium text-white/60">{hero.trendingLabel}:</span>
                    ) : null}
                    {trending.map((tag) => (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => {
                          setActiveCategory("all");
                          setQuery(tag.label);
                        }}
                        aria-pressed={query.trim() === tag.label}
                        className={cn(
                          "min-h-8 rounded-full border px-3 py-1 text-xs font-medium text-white/90 transition-colors hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                          query.trim() === tag.label
                            ? "border-primary bg-primary/25 text-white"
                            : "border-white/20 bg-white/[0.05]",
                        )}
                      >
                        {tag.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </Container>
        </section>
      ) : null}

      <section className="w-full bg-[#f5f6f8] py-6 sm:py-8">
        <Container className="w-full px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
            <FaqsCategories
              categories={categories}
              activeCategory={selected}
              onChange={(id) => {
                setActiveCategory(id);
                setQuery("");
              }}
              className="lg:col-span-3"
            />
            <div className={cn("min-w-0", showCategories ? "lg:col-span-9" : "lg:col-span-12")}>
              {listing?.isActive ? (
                <div className="mb-4 sm:mb-5">
                  {categoryTitle ? (
                    <h2 className="text-lg font-semibold tracking-tight text-neutral-950 sm:text-xl">
                      {categoryTitle}
                    </h2>
                  ) : null}
                  <p className="mt-1 text-sm text-neutral-600" aria-live="polite">
                    {`${filtered.length}${listing.countSuffix}`}
                    {normalizedQuery ? ` · “${query.trim()}”` : null}
                  </p>
                </div>
              ) : null}

              {callout?.isActive ? (
                <div className="mb-5 flex gap-3 rounded-2xl border-l-4 border-primary bg-gradient-to-r from-[#eefaf7] to-white p-4 shadow-2xs ring-1 ring-primary/15 sm:mb-6">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary-ink">
                    <MaterialIcon name="info" filled className="text-[19px]" />
                  </span>
                  <div className="min-w-0">
                    {callout.eyebrow.trim() ? (
                      <p className="mb-1 text-xs font-bold text-primary-ink">{callout.eyebrow}</p>
                    ) : null}
                    {callout.body.trim() ? (
                      <p className="text-sm leading-relaxed text-neutral-700">{callout.body}</p>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {grouped ? (
                <div className="flex flex-col gap-8">
                  {groups.map((group, index) => (
                    <section key={group.category.id} aria-labelledby={`faq-group-${group.category.id}`}>
                      <h2
                        id={`faq-group-${group.category.id}`}
                        className="mb-3 flex items-center gap-2 text-base font-semibold text-neutral-950 sm:text-lg"
                      >
                        <span
                          aria-hidden
                          className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary-ink"
                        >
                          <MaterialIcon name={group.category.icon || "help_outline"} className="text-[18px]" />
                        </span>
                        {group.category.label}
                        <span className="text-sm font-normal text-neutral-500">
                          ({group.items.length.toLocaleString("bn-BD")})
                        </span>
                      </h2>
                      <FaqsList items={group.items} listing={listing} openFirst={index === 0} />
                    </section>
                  ))}
                  {ungrouped.length ? <FaqsList items={ungrouped} listing={listing} openFirst={false} /> : null}
                </div>
              ) : filtered.length ? (
                <FaqsList items={filtered} listing={listing} />
              ) : (
                <FaqsEmpty listing={listing} />
              )}
              <FaqsHelpCta help={help} />
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
