import type { AboutSteps } from "@/lib/mart-api/about-steps";

import { AboutSection, SectionHeader } from "./about-ui";

export function HowItWorks({ steps }: { steps: AboutSteps }) {
  const items = steps.items.filter(
    (item) => item.isActive && item.title.trim() && item.description.trim(),
  );
  if (!items.length) return null;

  return (
    <AboutSection labelledBy="about-steps-heading">
      <SectionHeader
        id="about-steps-heading"
        kicker={steps.kicker}
        title={steps.title}
        subtitle={steps.subtitle}
      />
      <div className="relative mt-7">
        {/* Subtle horizontal timeline connector on desktop */}
        <div
          aria-hidden
          className="pointer-events-none absolute top-11 right-10 left-10 hidden border-t-2 border-dashed border-primary/25 lg:block"
        />
        <ol className="relative grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
          {items.map((item, index) => (
            <li
              key={item.id}
              className="group relative flex flex-col rounded-2xl bg-white p-5 shadow-xs ring-1 ring-neutral-200/85 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:ring-primary/35"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  aria-hidden
                  className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-neutral-950 to-primary-ink text-sm font-bold text-white shadow-sm tabular-nums transition-transform duration-200 group-hover:scale-105"
                >
                  {item.step.trim() || String(index + 1).padStart(2, "0")}
                </span>
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-primary-ink uppercase">
                  Step {index + 1}
                </span>
              </div>
              <h3 className="mt-4 text-base leading-snug font-bold text-neutral-950 sm:text-[17px]">
                <span className="sr-only">Step {index + 1}: </span>
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm leading-[1.7] text-neutral-600">{item.description}</p>
            </li>
          ))}
        </ol>
      </div>
    </AboutSection>
  );
}
