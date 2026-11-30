"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { cn } from "@/lib/utils";

import { adminButtonClass, AdminPageHeader } from "../../../_components/admin-ui";
import { findCmsPage } from "../../../_config/cms";
import { useI18n } from "@/lib/i18n/provider";

export function AboutCmsHeader({
  title,
  description,
  sectionId,
  extra,
}: {
  title: string;
  description?: string;
  sectionId: string;
  extra?: ReactNode;
}) {
  const { tx } = useI18n();
  const page = findCmsPage("about");

  return (
    <div>
      <nav
        aria-label={tx("Breadcrumb")}
        className="mb-3 flex flex-wrap items-center gap-1 text-sm text-neutral-500"
      >
        <Link href="/admin/pages/about" className="font-medium hover:text-neutral-950">
          {tx("About")}
        </Link>
        <MaterialIcon name="chevron_right" className="text-[16px] text-neutral-300" />
        <span className="font-medium text-neutral-950">{title}</span>
      </nav>
      {page ? (
        <div
          className="-mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label={tx("About sections")}
        >
          {page.sections.map((section) => {
            const active = section.id === sectionId;
            return (
              <Link
                key={section.id}
                href={`${page.href}/${section.id}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center rounded-full px-3 text-xs font-medium transition-colors sm:h-9 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                  active
                    ? "bg-neutral-950 text-white shadow-2xs"
                    : "bg-white text-neutral-600 ring-1 ring-neutral-200 hover:bg-neutral-50 hover:text-neutral-950",
                )}
              >
                {tx(section.label)}
              </Link>
            );
          })}
        </div>
      ) : null}
      <AdminPageHeader
        title={title}
        description={description}
        action={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <a
              href="/about-us"
              target="_blank"
              rel="noreferrer"
              className={cn(adminButtonClass.secondary, "flex-1 justify-center sm:flex-none")}
            >
              {tx("View on site")}
              <MaterialIcon name="open_in_new" className="text-[17px]" />
            </a>
            {extra}
          </div>
        }
      />
    </div>
  );
}

