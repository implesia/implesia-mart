import {
  commitmentIcon,
  type SustainabilityCommitment,
} from "@/lib/mart-api/sustainability-commitment";

import { MaterialIcon } from "../../_components/common/material-icon";
import { AboutSection, SectionHeader } from "../../about-us/_components/about-ui";

/** Responsibility cards with corner step numbers and hover-active icon badges. */
export function SustainabilityCommitment({
  commitment,
}: {
  commitment: SustainabilityCommitment;
}) {
  const items = commitment.items.filter(
    (item) => item.isActive && (item.title.trim() || item.description.trim()),
  );
  if (!items.length && !commitment.title.trim()) return null;

  return (
    <AboutSection labelledBy="sustain-commitment-heading">
      <SectionHeader
        id="sustain-commitment-heading"
        kicker={commitment.kicker}
        title={commitment.title}
        subtitle={commitment.subtitle}
        align="center"
      />
      {items.length ? (
        <ul className="mt-7 grid gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {items.map((item, index) => (
            <li
              key={item.id}
              className="group relative flex flex-col overflow-hidden rounded-2xl bg-white p-5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] ring-1 ring-neutral-200/85 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_36px_-18px_rgba(15,23,42,0.22)] hover:ring-primary/30 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-6"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute top-4 right-4 text-xs font-bold tracking-widest text-neutral-200 transition-colors group-hover:text-primary/35"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary-ink transition-colors duration-200 group-hover:bg-primary group-hover:text-on-primary">
                <MaterialIcon name={commitmentIcon(item.icon)} className="text-[22px]" />
              </span>
              <h3 className="mt-4 text-base leading-snug font-bold text-neutral-950 sm:text-[17px]">
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm leading-[1.7] text-neutral-600">
                {item.description}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
    </AboutSection>
  );
}
