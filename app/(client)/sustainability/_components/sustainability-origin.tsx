import type { SustainabilityOrigin } from "@/lib/mart-api/sustainability-origin";
import { cn } from "@/lib/utils";

import { MaterialIcon } from "../../_components/common/material-icon";
import {
  AboutSection,
  FramedPhoto,
  Kicker,
  sectionImage,
} from "../../about-us/_components/about-ui";

/** Point of view: framed photo + text with an elevated pull quote; text-only when no photo. */
export function SustainabilityOrigin({ origin }: { origin: SustainabilityOrigin }) {
  const image = sectionImage(origin.image);
  if (!origin.title.trim() && !origin.body.trim() && !image) return null;

  return (
    <AboutSection tone="white" labelledBy="sustain-origin-heading">
      <div
        className={cn(
          "grid items-center gap-8 lg:gap-12",
          image && "md:grid-cols-[minmax(0,9fr)_minmax(0,11fr)]",
        )}
      >
        {image ? (
          <FramedPhoto
            src={image.src}
            alt={image.alt}
            tilt="left"
            aspect="aspect-[4/3] lg:aspect-[5/4]"
            sizes="(max-width: 768px) 92vw, 40vw"
            className="order-2 md:order-1 md:max-w-[34rem]"
          />
        ) : null}
        <div
          className={cn(
            "order-1 md:order-2",
            image ? "max-w-[38rem]" : "mx-auto max-w-[44rem] text-center",
          )}
        >
          {origin.eyebrow.trim() ? <Kicker>{origin.eyebrow}</Kicker> : null}
          <h2
            id="sustain-origin-heading"
            className="text-2xl leading-[1.3] font-bold tracking-tight text-neutral-950 sm:text-[1.75rem] lg:text-3xl"
          >
            {origin.title}
          </h2>
          {origin.body.trim() ? (
            <p className="mt-3.5 text-[15px] leading-[1.8] text-neutral-600 sm:text-base">
              {origin.body}
            </p>
          ) : null}
          {origin.quote.trim() ? (
            <figure
              className={cn(
                "relative mt-6 overflow-hidden rounded-2xl bg-gradient-to-br from-[#eefaf7] to-white px-5 py-4 shadow-[0_2px_12px_-6px_rgba(15,23,42,0.08)] ring-1 ring-primary/15 sm:px-6 sm:py-5",
                image ? "border-l-4 border-primary" : "mx-auto max-w-[36rem] text-left border-l-4 border-primary",
              )}
            >
              <MaterialIcon
                name="format_quote"
                className="text-[26px] text-primary-ink/80"
              />
              <blockquote className="mt-1 text-base leading-[1.65] font-semibold text-neutral-900 sm:text-[17px]">
                {origin.quote}
              </blockquote>
            </figure>
          ) : null}
        </div>
      </div>
    </AboutSection>
  );
}
