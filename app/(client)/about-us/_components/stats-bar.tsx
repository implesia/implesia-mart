import type { AboutStat } from "@/lib/mart-api/about-stats";

import { Container } from "../../_components/common/container";
import { MaterialIcon } from "../../_components/common/material-icon";

export function StatsBar({ stats }: { stats: AboutStat[] }) {
  const visible = stats.filter(
    (stat) => stat.isActive && (stat.value.trim() || stat.label.trim()),
  );
  if (visible.length === 0) return null;

  return (
    <section className="w-full bg-[#f5f7f7] pb-9 sm:pb-12 lg:pb-14" aria-label="At a glance">
      <Container className="px-4 sm:px-6 lg:px-8">
        <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {visible.map((stat) => (
            <div
              key={stat.id}
              className="group relative flex flex-col items-start overflow-hidden rounded-2xl bg-white p-4 shadow-xs ring-1 ring-neutral-200/80 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:ring-primary/30 sm:p-5"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-primary/60 via-primary/25 to-transparent opacity-70 transition-opacity group-hover:opacity-100"
              />
              <span className="mb-3 grid size-10 place-items-center rounded-xl bg-primary/10 text-primary-ink ring-1 ring-primary/15 transition-colors group-hover:bg-primary group-hover:text-white">
                <MaterialIcon name={stat.icon} className="text-[20px]" />
              </span>
              <dd className="text-xl font-extrabold tracking-tight tabular-nums text-neutral-950 sm:text-2xl lg:text-[1.75rem]">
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
