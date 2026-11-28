import type { AboutValues } from "@/lib/mart-api/about-values";
import { valueIcon } from "@/lib/mart-api/about-values";

import { MaterialIcon } from "../../_components/common/material-icon";
import { AboutSection, SectionHeader } from "./about-ui";

export function TrustBadges({ values }: { values: AboutValues }) {
  const items = values.items.filter(
    (item) => item.isActive && item.title.trim() && item.description.trim(),
  );
  if (!items.length) return null;

  return (
    <AboutSection tone="white" labelledBy="about-values-heading">
      <SectionHeader
        id="about-values-heading"
        kicker={values.kicker}
        title={values.title}
        subtitle={values.subtitle}
      />
      <ul className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item, index) => (
          <li
            key={item.id}
            className="group relative flex flex-col rounded-2xl border border-neutral-200/85 bg-gradient-to-b from-white to-[#f9fbfb] p-5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary-ink ring-1 ring-primary/15 transition-colors group-hover:bg-primary group-hover:text-white">
                <MaterialIcon name={valueIcon(item.icon)} className="text-[22px]" />
              </span>
              <span
                aria-hidden
                className="font-mono text-xs font-bold tabular-nums text-neutral-300 transition-colors group-hover:text-primary/50"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
            </div>
            <h3 className="mt-4 text-base leading-snug font-bold text-neutral-950 sm:text-[17px]">
              {item.title}
            </h3>
            <p className="mt-1.5 text-sm leading-[1.7] text-neutral-600">{item.description}</p>
          </li>
        ))}
      </ul>
    </AboutSection>
  );
}
