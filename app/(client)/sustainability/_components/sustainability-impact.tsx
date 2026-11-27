import { impactIcon, type SustainabilityImpact } from "@/lib/mart-api/sustainability-impact";

import { Container } from "../../_components/common/container";
import { MaterialIcon } from "../../_components/common/material-icon";
import { SectionHeader } from "../../about-us/_components/about-ui";

/** Key numbers in elevated bento stat cards. */
export function SustainabilityImpact({ impact }: { impact: SustainabilityImpact }) {
  const items = impact.items.filter(
    (stat) => stat.isActive && (stat.value.trim() || stat.label.trim()),
  );
  if (!items.length) return null;
  const hasHeader = Boolean(impact.title.trim());

  return (
    <section
      className="w-full bg-[#f5f6f8] pt-4 pb-10 sm:pt-3 sm:pb-12 lg:pt-2 lg:pb-14"
      aria-labelledby={hasHeader ? "sustain-impact-heading" : undefined}
      aria-label={hasHeader ? undefined : "এক নজরে"}
    >
      <Container className="px-4 sm:px-6 lg:px-8">
        {hasHeader ? (
          <SectionHeader
            id="sustain-impact-heading"
            kicker={impact.kicker}
            title={impact.title}
            subtitle={impact.subtitle}
            align="center"
            className="mb-7"
          />
        ) : null}
        <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {items.map((stat) => (
            <div
              key={stat.id}
              className="group relative flex flex-col items-start overflow-hidden rounded-2xl bg-white p-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] ring-1 ring-neutral-200/80 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-16px_rgba(15,23,42,0.2)] hover:ring-primary/30 sm:p-5"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-primary/70 via-teal-400/50 to-transparent opacity-80"
              />
              <span className="mb-3 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary-ink transition-colors duration-200 group-hover:bg-primary group-hover:text-on-primary">
                <MaterialIcon name={impactIcon(stat.icon)} className="text-[20px]" />
              </span>
              <dd className="text-xl font-bold tracking-tight tabular-nums text-neutral-950 sm:text-2xl lg:text-[1.65rem]">
                {stat.value}
              </dd>
              <dt className="mt-1 text-xs leading-snug font-medium text-neutral-600 sm:text-sm">
                {stat.label}
              </dt>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
