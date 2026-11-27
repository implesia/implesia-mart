import type { AboutDress } from "@/lib/mart-api/about-dresses";
import { dressIcon } from "@/lib/mart-api/about-dresses";
import { cn } from "@/lib/utils";

import { MaterialIcon } from "../../_components/common/material-icon";
import {
  AboutSection,
  CtaLink,
  CtaRow,
  FramedPhoto,
  SectionHeader,
  sectionImage,
} from "./about-ui";

export function CustomDresses({ dresses }: { dresses: AboutDress[] }) {
  const visible = dresses.filter((dress) => dress.isActive);
  if (!visible.length) return null;
  return (
    <>
      {visible.map((dress) => (
        <DressBlock key={dress.id} dress={dress} />
      ))}
    </>
  );
}

function DressBlock({ dress }: { dress: AboutDress }) {
  const image = sectionImage(dress.image);
  const features = dress.features.filter((feature) => feature.title.trim());
  const first =
    dress.primaryCta.label.trim() && dress.primaryCta.href.trim() ? dress.primaryCta : null;
  const second =
    dress.secondaryCta.label.trim() && dress.secondaryCta.href.trim() ? dress.secondaryCta : null;
  const headingId = `about-dress-${dress.id}`;

  return (
    <AboutSection tone="white" labelledBy={dress.title ? headingId : undefined}>
      <div className={cn("grid items-center gap-8 lg:gap-12", image && "md:grid-cols-2")}>
        {image ? (
          <FramedPhoto
            src={image.src}
            alt={image.alt}
            tilt="left"
            aspect="aspect-[4/5] sm:aspect-[4/3] md:aspect-[4/5]"
            objectPosition="object-top"
            sizes="(max-width: 768px) 92vw, 46vw"
          />
        ) : null}
        <div>
          <SectionHeader
            id={headingId}
            kicker={dress.kicker}
            title={dress.title}
            subtitle={dress.subtitle}
          />
          {features.length ? (
            <ul className="mt-5 space-y-2.5">
              {features.map((feature) => (
                <li
                  key={feature.id}
                  className="flex items-start gap-3 rounded-xl border border-neutral-200/80 bg-[#f8fafa] p-3.5 transition-colors hover:border-primary/30 hover:bg-white"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary-ink ring-1 ring-primary/15">
                    <MaterialIcon name={dressIcon(feature.icon)} className="text-[20px]" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm leading-snug font-bold text-neutral-950 sm:text-[15px]">
                      {feature.title}
                    </h3>
                    {feature.description.trim() ? (
                      <p className="mt-0.5 text-xs leading-relaxed text-neutral-600 sm:text-sm">
                        {feature.description}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          {first || second ? (
            <CtaRow>
              {first ? <CtaLink href={first.href} label={first.label} /> : null}
              {second ? <CtaLink href={second.href} label={second.label} tone="outline" /> : null}
            </CtaRow>
          ) : null}
        </div>
      </div>
    </AboutSection>
  );
}
