"use client";

import Link from "next/link";
import { useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { cn } from "@/lib/utils";

import {
  HOME_CMS,
  PAGE_CMS,
  SITE_CMS,
  type CmsPage,
  type CmsSection,
} from "../_config/cms";
import { adminButtonClass, AdminPageHeader } from "./admin-ui";
import { useI18n } from "@/lib/i18n/provider";

const PAGE_GROUPS: { title: string; pages: CmsPage[] }[] = [
  { title: "Pages", pages: [HOME_CMS, ...PAGE_CMS] },
  { title: "Site", pages: SITE_CMS },
];

const ALL_PAGES = PAGE_GROUPS.flatMap((group) => group.pages);

function countLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

function matches(query: string, parts: string[]) {
  if (!query) return true;
  return parts.join(" ").toLowerCase().includes(query);
}

function pageMatches(page: CmsPage, query: string) {
  return matches(query, [
    page.label,
    page.description,
    ...page.sections.flatMap((section) => [section.label, section.description]),
  ]);
}

function sectionMatches(section: CmsSection, query: string) {
  return matches(query, [section.label, section.description]);
}

export function CmsHub({ page }: { page: CmsPage }) {
  const { tx } = useI18n();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const sectionTotal = ALL_PAGES.reduce((sum, item) => sum + item.sections.length, 0);
  const visibleSections = page.sections.filter((section) => sectionMatches(section, needle));
  const otherMatchingPages = needle
    ? ALL_PAGES.filter((item) => item.id !== page.id && pageMatches(item, needle))
    : [];

  return (
    <div className="min-w-0 space-y-4">
      <AdminPageHeader
        title={tx("Content Management")}
        description={tx("Manage website pages, sections, and storefront layout from one place.")}
        action={
          <a
            href={page.publicPath}
            target="_blank"
            rel="noreferrer"
            className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
          >
            {tx("View on site")}
            <MaterialIcon name="open_in_new" className="text-[17px]" />
          </a>
        }
      />

      {/* Search + Quick Stats Row */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative block w-full sm:max-w-md">
          <MaterialIcon
            name="search"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[19px] text-neutral-400"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={tx("Search pages or sections…")}
            aria-label={tx("Search pages or sections")}
            className="h-10 w-full rounded-xl border border-neutral-200 bg-white pr-9 pl-10 text-sm text-neutral-950 shadow-2xs outline-none placeholder:text-neutral-400 focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          {query ? (
            <button
              type="button"
              aria-label={tx("Clear search")}
              onClick={() => setQuery("")}
              className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <MaterialIcon name="close" className="text-[15px]" />
            </button>
          ) : null}
        </label>

        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-medium text-neutral-600 ring-1 ring-neutral-200/80">
            <MaterialIcon name="layers" className="text-[14px] text-primary" />
            {countLabel(ALL_PAGES.length, tx("page"), tx("pages"))}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-medium text-neutral-600 ring-1 ring-neutral-200/80">
            <MaterialIcon name="view_agenda" className="text-[14px] text-primary" />
            {countLabel(sectionTotal, tx("section"), tx("sections"))}
          </span>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
        {/* Mobile/Tablet Horizontal Page Chips + Desktop Sticky Sidebar */}
        <nav aria-label={tx("Website pages")} className="min-w-0 lg:sticky lg:top-20">
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:hidden">
            {ALL_PAGES.filter((item) => pageMatches(item, needle)).map((item) => (
              <PageChip key={item.id} item={item} active={item.id === page.id} />
            ))}
          </div>
          {needle && !ALL_PAGES.some((item) => pageMatches(item, needle)) ? (
            <p className="text-xs text-neutral-500 lg:hidden">{tx("No pages match this search.")}</p>
          ) : null}

          <div className="hidden space-y-4 rounded-2xl bg-white p-3 shadow-xs ring-1 ring-neutral-200/90 lg:block">
            {PAGE_GROUPS.map((group) => {
              const pages = group.pages.filter((item) => pageMatches(item, needle));
              if (pages.length === 0) return null;
              return (
                <div key={group.title}>
                  <p className="px-2.5 pb-1.5 text-[11px] font-semibold tracking-wider text-neutral-400 uppercase">
                    {tx(group.title)}
                  </p>
                  <ul className="space-y-0.5">
                    {pages.map((item) => (
                      <li key={item.id}>
                        <PageLink item={item} active={item.id === page.id} />
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            {needle && !ALL_PAGES.some((item) => pageMatches(item, needle)) ? (
              <p className="px-2.5 py-2 text-xs text-neutral-500">{tx("No pages match this search.")}</p>
            ) : null}
          </div>
        </nav>

        {/* Active Page Sections */}
        <section
          className="min-w-0 overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-neutral-200/90"
          aria-labelledby="cms-page-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-4 py-4 sm:px-5">
            <div className="flex min-w-0 items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <MaterialIcon name={page.icon} className="text-[22px]" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="cms-page-heading" className="text-base font-semibold text-neutral-950 sm:text-lg">
                    {tx(page.label)}
                  </h2>
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold text-neutral-600 tabular-nums">
                    {countLabel(page.sections.length, tx("section"), tx("sections"))}
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-neutral-500 sm:text-sm">
                  {tx(page.description)}
                </p>
              </div>
            </div>
            <span className="hidden text-[11px] font-medium text-neutral-400 sm:inline">
              {tx("Listed in storefront order")}
            </span>
          </div>

          {visibleSections.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-neutral-100 text-neutral-400">
                <MaterialIcon name="search_off" className="text-[22px]" />
              </span>
              <p className="mt-2.5 text-sm font-semibold text-neutral-900">
                {needle
                  ? `No sections on ${page.label} match “${query}”`
                  : tx("No sections configured for this page")}
              </p>
              {otherMatchingPages.length > 0 ? (
                <div className="mt-3">
                  <p className="text-xs text-neutral-500">{tx("Found matches on other pages:")}</p>
                  <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                    {otherMatchingPages.map((other) => (
                      <Link
                        key={other.id}
                        href={other.href}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 text-xs font-semibold text-neutral-800 hover:border-primary hover:text-primary"
                      >
                        <MaterialIcon name={other.icon} className="text-[15px] text-primary" />
                        {tx(other.label)}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
              {needle ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className={cn(adminButtonClass.secondary, "mt-4 h-8 px-3 text-xs")}
                >
                  {tx("Clear search")}
                </button>
              ) : null}
            </div>
          ) : (
            <ol className="grid grid-cols-1 gap-2.5 p-3.5 sm:grid-cols-2 sm:p-5">
              {visibleSections.map((section) => {
                const position = page.sections.findIndex((item) => item.id === section.id) + 1;
                return (
                  <li key={section.id}>
                    <Link
                      href={`${page.href}/${section.id}`}
                      className="group flex h-full items-start gap-3 rounded-xl border border-neutral-200/85 bg-white p-3.5 transition-all hover:border-primary/40 hover:bg-primary/[0.02] hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:p-4"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-admin-subtle text-neutral-700 transition-colors group-hover:bg-primary/10 group-hover:text-primary">
                        <MaterialIcon name={section.icon} className="text-[21px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-neutral-950 group-hover:text-primary">
                            {tx(section.label)}
                          </span>
                          <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-neutral-500">
                            {String(position).padStart(2, "0")}
                          </span>
                        </span>
                        <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-neutral-500">
                          {tx(section.description)}
                        </span>
                        <span className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                          {tx("Manage section")}
                          <MaterialIcon
                            name="arrow_forward"
                            className="text-[14px] transition-transform group-hover:translate-x-0.5"
                          />
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}

function PageLink({ item, active }: { item: CmsPage; active: boolean }) {
  const { tx } = useI18n();
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        active
          ? "bg-primary/10 font-semibold text-primary"
          : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-950",
      )}
    >
      <MaterialIcon
        name={item.icon}
        className={cn("text-[19px]", active ? "text-primary" : "text-neutral-400")}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{tx(item.label)}</span>
      </span>
      <span
        className={cn(
          "rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
          active ? "bg-white/80 text-primary" : "text-neutral-400",
        )}
      >
        {item.sections.length}
      </span>
    </Link>
  );
}

function PageChip({ item, active }: { item: CmsPage; active: boolean }) {
  const { tx } = useI18n();
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        active
          ? "bg-neutral-950 text-white shadow-2xs"
          : "bg-white text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-50",
      )}
    >
      <MaterialIcon name={item.icon} className="text-[15px]" />
      <span>{tx(item.label)}</span>
      <span className={cn("text-[11px] tabular-nums", active ? "text-white/70" : "text-neutral-400")}>
        {item.sections.length}
      </span>
    </Link>
  );
}

export function CmsNotFound({ title, href, back }: { title: string; href: string; back: string }) {
  const { tx } = useI18n();
  return (
    <div className="rounded-2xl bg-white px-5 py-10 text-center ring-1 ring-neutral-200/90">
      <p className="text-sm font-semibold text-neutral-950">{tx(title)}</p>
      <Link href={href} className="mt-3 inline-flex text-sm font-medium text-primary">
        {tx(back)}
      </Link>
    </div>
  );
}
