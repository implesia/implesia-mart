"use client";

import { type BlogHero } from "@/lib/mart-api/blog-hero";
import { cn } from "@/lib/utils";

import { Container } from "../../_components/common/container";

export function BlogsHero({
  hero,
  count = 0,
  className,
}: {
  hero: BlogHero | null;
  count?: number;
  className?: string;
}) {
  // The page still needs one h1 when the hero is switched off or has no title.
  if (!hero?.isActive || !hero.title.trim()) return <h1 className="sr-only">Blog</h1>;
  const postCount = count;

  return (
    <section className={cn("w-full bg-[#f5f6f8] pt-2 pb-4 sm:pb-6", className)}>
      <Container className="w-full px-4 sm:px-6 lg:px-8">
        <div
          className={cn(
            "relative isolate w-full overflow-hidden rounded-3xl px-5 py-7 shadow-[0_24px_56px_-28px_rgba(4,24,22,0.6)] ring-1 ring-white/10 sm:px-8 sm:py-9 lg:px-10 lg:py-10",
            "bg-[linear-gradient(125deg,#072422_0%,#061018_52%,#05070c_100%)]",
          )}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(38rem_18rem_at_15%_0%,rgba(43,192,181,0.28),transparent_60%)]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] [background-image:radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px]"
          />

          <div className="relative z-10 grid grid-cols-1 gap-5 sm:grid-cols-[1fr_auto] sm:items-end sm:gap-8">
            <div className="max-w-xl">
              {hero.eyebrow.trim() ? (
                <p className="mb-2.5 inline-flex items-center rounded-full bg-primary/15 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#7de0cf] uppercase ring-1 ring-primary/25 sm:text-xs">
                  {hero.eyebrow}
                </p>
              ) : null}
              {hero.title.trim() ? (
                <h1 className="mb-2.5 text-[1.45rem] leading-[1.2] font-bold tracking-tight text-white sm:text-3xl lg:text-[2.25rem]">
                  {hero.title}
                </h1>
              ) : null}
              {hero.subtitle.trim() ? (
                <p className="text-sm leading-relaxed text-white/75 sm:text-[15px]">
                  {hero.subtitle}
                </p>
              ) : null}
            </div>

            <div className="inline-flex w-fit items-baseline gap-2.5 rounded-2xl bg-white/[0.06] px-4 py-3 ring-1 ring-white/12 backdrop-blur-xs">
              <p className="text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
                {postCount}
              </p>
              {hero.countLabel.trim() ? (
                <p className="text-xs font-medium text-white/70 sm:text-sm">{hero.countLabel}</p>
              ) : null}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
