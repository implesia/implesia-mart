import type { ReactNode } from "react";

import type { AboutHero as AboutHeroContent } from "@/lib/mart-api/about-hero";

import { Container } from "../../_components/common/container";
import { MaterialIcon } from "../../_components/common/material-icon";
import {
  CtaLink,
  EyebrowPill,
  FramedPhoto,
  HeroBackdrop,
  HighlightTitle,
  sectionImage,
} from "./about-ui";

/** Store promises — same copy as the home "store promises" strip and footer (not CMS). */
const TRUST = [
  { icon: "payments", label: "ক্যাশ অন ডেলিভারি" },
  { icon: "verified", label: "কোয়ালিটি চেকড প্রোডাক্ট" },
  { icon: "local_shipping", label: "সারাদেশে ডেলিভারি" },
];

export function AboutHero({
  hero,
  breadcrumb,
}: {
  hero: AboutHeroContent;
  breadcrumb?: ReactNode;
}) {
  const image = sectionImage(hero.image);
  const primary = hero.primaryLabel.trim();
  const secondary = hero.secondaryLabel.trim();

  return (
    <section
      aria-labelledby="about-hero-title"
      className="relative isolate w-full overflow-hidden bg-[#f5f7f7]"
    >
      <HeroBackdrop />

      <Container className="px-4 pt-3 pb-10 sm:px-6 sm:pt-4 sm:pb-12 lg:px-8 lg:pb-14">
        {breadcrumb}
        <div className="mt-4 grid items-center gap-8 sm:mt-6 md:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] lg:gap-12">
          <div className="max-w-[38rem]">
            {hero.eyebrow.trim() ? <EyebrowPill>{hero.eyebrow}</EyebrowPill> : null}
            <h1
              id="about-hero-title"
              className="mt-3.5 text-[1.85rem] leading-[1.22] font-bold tracking-tight text-neutral-950 sm:text-[2.4rem] lg:text-[3.1rem] lg:leading-[1.14]"
            >
              <HighlightTitle title={hero.title} />
            </h1>
            {hero.subtitle.trim() ? (
              <p className="mt-3.5 max-w-[34rem] text-[15px] leading-[1.7] text-neutral-600 sm:text-base lg:text-lg">
                {hero.subtitle}
              </p>
            ) : null}
            {primary || secondary ? (
              <div className="mt-6 flex flex-col gap-2.5 min-[420px]:flex-row min-[420px]:flex-wrap sm:gap-3">
                {primary ? <CtaLink href={hero.primaryHref} label={primary} /> : null}
                {secondary ? (
                  <CtaLink href={hero.secondaryHref} label={secondary} tone="outline" />
                ) : null}
              </div>
            ) : null}
            <ul className="mt-6 flex flex-wrap gap-2 border-t border-neutral-200/80 pt-5 text-xs font-medium text-neutral-700 sm:text-sm">
              {TRUST.map((item) => (
                <li
                  key={item.label}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 shadow-2xs ring-1 ring-neutral-200/80"
                >
                  <MaterialIcon name={item.icon} className="text-[17px] text-primary-ink" />
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </div>

          {image ? (
            <div className="pb-4 sm:pb-5 md:pb-0">
              <FramedPhoto
                src={image.src}
                alt={image.alt}
                priority
                sizes="(max-width: 768px) 92vw, 42vw"
              >
                <div className="absolute -bottom-4 left-3 flex items-center gap-2.5 rounded-2xl bg-white/95 px-3.5 py-2.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.32)] ring-1 ring-neutral-200/90 backdrop-blur-sm sm:-bottom-5 sm:left-5 sm:gap-3 sm:px-4 sm:py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary-ink sm:size-10">
                    <MaterialIcon name="payments" className="text-[20px] sm:text-[22px]" />
                  </span>
                  <span className="leading-tight">
                    <span className="block text-xs font-bold text-neutral-950 sm:text-sm">
                      ১০০% ক্যাশ অন ডেলিভারি
                    </span>
                    <span className="block text-[11px] text-neutral-600 sm:text-xs">
                      পণ্য হাতে পেয়ে টাকা দিন
                    </span>
                  </span>
                </div>
              </FramedPhoto>
            </div>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
