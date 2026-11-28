import type { ReactNode } from "react";

import type { SustainabilityHero as Hero } from "@/lib/mart-api/sustainability-hero";
import { cn } from "@/lib/utils";

import { Container } from "../../_components/common/container";
import { MaterialIcon } from "../../_components/common/material-icon";
import {
  CtaLink,
  EyebrowPill,
  FramedPhoto,
  HeroBackdrop,
  HighlightTitle,
  sectionImage,
} from "../../about-us/_components/about-ui";

/**
 * Brand glow, eyebrow pill, highlighted h1 and a framed photo.
 * With no CMS photo it switches to a centred text-only layout.
 */
export function SustainabilityHero({
  hero,
  breadcrumb,
}: {
  hero: Hero;
  breadcrumb?: ReactNode;
}) {
  const image = sectionImage(hero.image);
  const primary = hero.primaryLabel.trim();
  const secondary = hero.secondaryLabel.trim();
  const centered = !image;

  return (
    <section
      aria-labelledby="sustain-hero-title"
      className="relative isolate w-full overflow-hidden bg-[#f5f6f8]"
    >
      <HeroBackdrop />
      <Container className="px-4 pt-3 pb-10 sm:px-6 sm:pt-4 sm:pb-12 lg:px-8 lg:pb-14">
        {breadcrumb}
        <div
          className={cn(
            "mt-4 grid items-center gap-8 sm:mt-5 lg:mt-6 lg:gap-12",
            !centered && "md:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]",
          )}
        >
          <div className={cn(centered ? "mx-auto max-w-[44rem] text-center" : "max-w-[38rem]")}>
            {hero.eyebrow.trim() ? <EyebrowPill>{hero.eyebrow}</EyebrowPill> : null}
            <h1
              id="sustain-hero-title"
              className="mt-3.5 text-[1.85rem] leading-[1.22] font-bold tracking-tight text-neutral-950 sm:text-[2.4rem] lg:text-[3.1rem] lg:leading-[1.15]"
            >
              <HighlightTitle title={hero.title} />
            </h1>
            {hero.subtitle.trim() ? (
              <p
                className={cn(
                  "mt-3.5 text-[15px] leading-[1.75] text-neutral-600 sm:text-[17px]",
                  centered ? "mx-auto max-w-[38rem]" : "max-w-[34rem]",
                )}
              >
                {hero.subtitle}
              </p>
            ) : null}
            {primary || secondary ? (
              <div
                className={cn(
                  "mt-6 flex flex-col gap-2.5 min-[420px]:flex-row min-[420px]:flex-wrap",
                  centered && "min-[420px]:justify-center",
                )}
              >
                {primary ? (
                  <CtaLink
                    href={hero.primaryHref}
                    label={primary}
                    className="shadow-lg shadow-primary/25"
                  />
                ) : null}
                {secondary ? (
                  <CtaLink
                    href={hero.secondaryHref}
                    label={secondary}
                    tone="outline"
                    className="bg-white/90 backdrop-blur-xs"
                  />
                ) : null}
              </div>
            ) : null}
          </div>

          {image ? (
            <FramedPhoto
              src={image.src}
              alt={image.alt}
              priority
              sizes="(max-width: 768px) 92vw, 42vw"
            >
              <div className="absolute right-3 -bottom-4 left-3 flex items-center gap-3 rounded-2xl bg-white/95 px-3.5 py-2.5 shadow-[0_14px_32px_-12px_rgba(15,23,42,0.32)] ring-1 ring-neutral-200/80 backdrop-blur-md sm:right-auto sm:left-5 sm:px-4 sm:py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/15 to-teal-500/15 text-primary-ink ring-1 ring-primary/20 sm:size-10">
                  <MaterialIcon name="eco" className="text-[20px] sm:text-[22px]" />
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-xs font-bold text-neutral-950 sm:text-sm">
                    কম রিটার্ন, কম বর্জ্য
                  </span>
                  <span className="block truncate text-[11px] text-neutral-600 sm:text-xs">
                    যাচাই করে পাঠানো প্রোডাক্ট
                  </span>
                </span>
              </div>
            </FramedPhoto>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
