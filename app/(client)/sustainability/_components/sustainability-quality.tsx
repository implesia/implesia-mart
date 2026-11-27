import {
  qualityIcon,
  type SustainabilityQuality,
} from "@/lib/mart-api/sustainability-quality";
import { cn } from "@/lib/utils";

import { MaterialIcon } from "../../_components/common/material-icon";
import {
  AboutSection,
  FramedPhoto,
  sectionImage,
} from "../../about-us/_components/about-ui";

/** Quality checks as a numbered timeline beside a framed photo; two-column cards when none. */
export function SustainabilityQuality({ quality }: { quality: SustainabilityQuality }) {
  const steps = quality.steps.filter((step) => step.isActive && step.text.trim());
  const badges = quality.badges.filter((badge) => badge.isActive && badge.label.trim());
  const image = sectionImage(quality.image);
  if (!quality.title.trim() && !quality.body.trim() && !steps.length && !image) return null;

  return (
    <AboutSection tone="white" labelledBy="sustain-quality-heading">
      <div
        className={cn(
          "grid items-center gap-8 lg:gap-12",
          image && "md:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]",
        )}
      >
        <div className={cn(!image && "mx-auto max-w-[56rem]")}>
          <header className={cn(!image && "mx-auto max-w-[40rem] text-center")}>
            <h2
              id="sustain-quality-heading"
              className="text-2xl leading-[1.3] font-bold tracking-tight text-neutral-950 sm:text-[1.75rem] lg:text-3xl"
            >
              {quality.title}
            </h2>
            {quality.body.trim() ? (
              <p className="mt-3 text-[15px] leading-[1.8] text-neutral-600 sm:text-base">
                {quality.body}
              </p>
            ) : null}
          </header>
          {steps.length ? (
            <ol
              className={cn(
                "mt-6",
                image ? "relative space-y-3.5" : "grid gap-3.5 sm:grid-cols-2",
              )}
            >
              {image ? (
                <span
                  aria-hidden
                  className="absolute top-3 bottom-3 left-[17px] w-px bg-gradient-to-b from-primary/40 via-primary/20 to-transparent"
                />
              ) : null}
              {steps.map((step, index) => (
                <li
                  key={step.id}
                  className={cn(
                    "relative flex items-start gap-3.5 rounded-2xl transition-colors",
                    image
                      ? "py-1 pr-2 hover:bg-[#f5faf9]"
                      : "bg-[#f5f6f8] p-4 ring-1 ring-neutral-200/80 sm:p-5",
                  )}
                >
                  <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-teal-700 text-sm font-bold text-on-primary shadow-sm shadow-primary/25 ring-4 ring-white">
                    {(index + 1).toLocaleString("bn-BD")}
                  </span>
                  <p className="pt-1.5 text-[15px] leading-[1.65] font-medium text-neutral-800 sm:text-base">
                    {step.text}
                  </p>
                </li>
              ))}
            </ol>
          ) : null}
          {badges.length ? (
            <ul className={cn("mt-6 flex flex-wrap gap-2", !image && "justify-center")}>
              {badges.map((badge) => (
                <li
                  key={badge.id}
                  className="inline-flex min-h-9 items-center gap-2 rounded-full bg-[#eefaf7] px-3.5 py-1.5 text-xs font-semibold text-neutral-800 ring-1 ring-primary/20 sm:text-sm"
                >
                  <MaterialIcon
                    name={qualityIcon(badge.icon)}
                    className="text-[17px] text-primary-ink"
                  />
                  {badge.label}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {image ? (
          <FramedPhoto
            src={image.src}
            alt={image.alt}
            aspect="aspect-[4/3] lg:aspect-[5/4]"
            sizes="(max-width: 768px) 92vw, 40vw"
            className="md:ml-auto md:max-w-[34rem]"
          />
        ) : null}
      </div>
    </AboutSection>
  );
}
