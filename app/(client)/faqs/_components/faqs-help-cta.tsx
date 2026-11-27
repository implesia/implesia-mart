"use client";

import Link from "next/link";

import type { FaqHelp } from "@/lib/mart-api/faq-help";
import { isExternalHref } from "@/lib/mart-mock/about-sections";
import { internationalDigits } from "@/lib/site-contact";
import { cn } from "@/lib/utils";

import { WhatsAppIcon } from "../../_components/common/brand-icons";

export function FaqsHelpCta({
  help,
  className,
}: {
  help: FaqHelp | null;
  className?: string;
}) {
  if (!help?.isActive || !help.title.trim()) return null;
  const primary = help.primaryLabel.trim();
  const secondary = help.secondaryLabel.trim();
  const phoneDigits = internationalDigits(help.phone);
  const phoneHref = phoneDigits ? `+${phoneDigits}` : help.phone.replace(/[\s-]/g, "");

  return (
    <div className={cn("mt-8", className)}>
      <div
        className={cn(
          "relative isolate overflow-hidden rounded-3xl px-5 py-7 shadow-[0_22px_52px_-26px_rgba(4,24,22,0.65)] ring-1 ring-white/10 sm:px-7 sm:py-8",
          "bg-[linear-gradient(125deg,#072422_0%,#061018_52%,#05070c_100%)]",
        )}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(36rem_16rem_at_15%_0%,rgba(43,192,181,0.28),transparent_60%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] [background-image:radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px]"
        />
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-md">
            {help.title.trim() ? (
              <h3 className="mb-1.5 text-lg font-semibold text-white sm:text-xl">{help.title}</h3>
            ) : null}
            {help.subtitle.trim() ? (
              <p className="text-sm leading-relaxed text-white/70">{help.subtitle}</p>
            ) : null}
            {help.email.trim() || help.phone.trim() ? (
              <div className="mt-3 flex flex-col gap-1 text-xs text-white/55 sm:text-sm">
                {help.email.trim() ? (
                  <a href={`mailto:${help.email.trim()}`} className="inline-flex min-h-6 items-center hover:text-white">
                    {help.email}
                  </a>
                ) : null}
                {help.phone.trim() ? (
                  <a href={`tel:${phoneHref}`} className="inline-flex min-h-6 items-center hover:text-white">
                    {help.phone}
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
          {primary || secondary ? (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[200px]">
              {primary ? (
                <HelpButton label={primary} href={help.primaryHref} filled />
              ) : null}
              {secondary ? (
                <HelpButton
                  label={secondary}
                  href={help.secondaryHref}
                  icon={/wa\.me|whatsapp/i.test(help.secondaryHref)}
                />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function HelpButton({
  label,
  href,
  filled,
  icon,
}: {
  label: string;
  href: string;
  filled?: boolean;
  icon?: boolean;
}) {
  const className = filled
    ? "inline-flex h-10 w-full items-center justify-center rounded-full bg-primary text-sm font-semibold text-on-primary transition-colors hover:bg-primary/80"
    : "inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-white/20 text-sm font-semibold text-white transition-colors hover:bg-white/10";
  const content = (
    <>
      {icon ? <WhatsAppIcon className="size-4" /> : null}
      {label}
    </>
  );
  if (!href.trim()) return <span className={className}>{content}</span>;
  if (isExternalHref(href) || href.startsWith("tel:") || href.startsWith("mailto:")) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {content}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {content}
    </Link>
  );
}
