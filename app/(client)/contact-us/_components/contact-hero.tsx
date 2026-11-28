import type { ReactNode } from "react";

import { type ContactHero } from "@/lib/mart-api/contact-hero";

import { Container } from "../../_components/common/container";
import {
  CtaLink,
  EyebrowPill,
  HeroBackdrop,
  HighlightTitle,
} from "../../about-us/_components/about-ui";

/**
 * Brand glow, eyebrow pill, highlighted h1, live open/closed badge;
 * the quick-contact cards overlap the bottom edge when present.
 */
export function ContactHero({
  hero,
  breadcrumb,
  status,
  overlap = false,
}: {
  hero: ContactHero;
  breadcrumb?: ReactNode;
  status?: ReactNode;
  overlap?: boolean;
}) {
  if (!hero.isActive) {
    return breadcrumb ? (
      <Container className="px-4 pt-3 sm:px-6 sm:pt-4 lg:px-8">{breadcrumb}</Container>
    ) : null;
  }
  const primary = hero.primaryCta.label.trim();
  const secondary = hero.secondaryCta.label.trim();

  return (
    <section
      aria-labelledby="contact-hero-title"
      className="relative isolate w-full overflow-hidden bg-[#f5f6f8]"
    >
      <HeroBackdrop />
      <Container
        className={
          overlap
            ? "px-4 pt-3 pb-20 sm:px-6 sm:pt-4 sm:pb-24 lg:px-8 lg:pb-28"
            : "px-4 pt-3 pb-10 sm:px-6 sm:pt-4 sm:pb-12 lg:px-8 lg:pb-14"
        }
      >
        {breadcrumb}
        <div className="mx-auto mt-5 max-w-[44rem] text-center lg:mt-7">
          {hero.eyebrow.trim() ? <EyebrowPill>{hero.eyebrow}</EyebrowPill> : null}
          <h1
            id="contact-hero-title"
            className="mt-3.5 text-[1.85rem] leading-[1.22] font-bold tracking-tight text-neutral-950 sm:text-[2.4rem] lg:text-[3.1rem] lg:leading-[1.15]"
          >
            <HighlightTitle title={hero.title} />
          </h1>
          {hero.subtitle.trim() ? (
            <p className="mx-auto mt-3.5 max-w-[38rem] text-[15px] leading-[1.75] text-neutral-600 sm:text-[17px]">
              {hero.subtitle}
            </p>
          ) : null}
          {primary || secondary ? (
            <div className="mt-6 flex flex-col gap-2.5 min-[420px]:flex-row min-[420px]:flex-wrap min-[420px]:justify-center">
              {primary ? (
                <CtaLink
                  href={hero.primaryCta.href}
                  label={primary}
                  className="shadow-lg shadow-primary/25"
                />
              ) : null}
              {secondary ? (
                <CtaLink
                  href={hero.secondaryCta.href}
                  label={secondary}
                  tone="outline"
                  className="bg-white/90 backdrop-blur-xs"
                />
              ) : null}
            </div>
          ) : null}
          {status ? <div className="mt-5 flex min-h-9 justify-center">{status}</div> : null}
        </div>
      </Container>
    </section>
  );
}
