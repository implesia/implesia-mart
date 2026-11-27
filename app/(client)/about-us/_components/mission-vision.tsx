import type { AboutMissionCard } from "@/lib/mart-api/about-mission";
import { missionIcon } from "@/lib/mart-api/about-mission";
import { cn } from "@/lib/utils";

import { MaterialIcon } from "../../_components/common/material-icon";
import { AboutSection, Kicker } from "./about-ui";

export function MissionVision({ cards }: { cards: AboutMissionCard[] }) {
  const visible = cards.filter(
    (card) => card.isActive && card.title.trim() && card.description.trim(),
  );
  if (!visible.length) return null;

  return (
    <AboutSection labelledBy="about-mission-heading">
      <div className="mb-6 sm:mb-8">
        <Kicker>Our Purpose</Kicker>
        <h2
          id="about-mission-heading"
          className="text-2xl leading-[1.28] font-bold tracking-tight text-neutral-950 sm:text-[1.85rem] lg:text-[2.1rem]"
        >
          আমাদের ভিশন ও মিশন
        </h2>
      </div>
      <div className="grid gap-4 md:grid-cols-2 md:gap-5">
        {visible.map((card, index) => {
          const isFeatured = index === 0;
          return (
            <article
              key={card.id}
              className={cn(
                "group relative overflow-hidden rounded-2xl p-6 transition-all duration-200 hover:-translate-y-0.5 sm:p-7",
                isFeatured
                  ? "bg-gradient-to-br from-[#071f1e] via-[#0c2d2a] to-[#0a1415] text-white shadow-lg shadow-neutral-950/15"
                  : "bg-white text-neutral-950 shadow-xs ring-1 ring-neutral-200/85 hover:shadow-md hover:ring-primary/30",
              )}
            >
              {isFeatured ? (
                <div
                  aria-hidden
                  className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-primary/25 blur-3xl"
                />
              ) : (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary/40 to-transparent"
                />
              )}

              <div className="relative flex items-center justify-between gap-3">
                <span
                  className={cn(
                    "grid size-11 place-items-center rounded-xl ring-1",
                    isFeatured
                      ? "bg-white/10 text-[#8ed4c1] ring-white/15"
                      : "bg-primary/10 text-primary-ink ring-primary/15",
                  )}
                >
                  <MaterialIcon name={missionIcon(card.icon)} className="text-[22px]" />
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "font-mono text-xs font-bold tracking-widest",
                    isFeatured ? "text-white/30" : "text-neutral-300",
                  )}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>

              <h3
                className={cn(
                  "relative mt-5 text-lg leading-snug font-bold sm:text-xl",
                  isFeatured ? "text-white" : "text-neutral-950",
                )}
              >
                {card.title}
              </h3>
              <p
                className={cn(
                  "relative mt-2.5 max-w-[60ch] text-sm leading-[1.75] sm:text-[15px]",
                  isFeatured ? "text-white/80" : "text-neutral-600",
                )}
              >
                {card.description}
              </p>
            </article>
          );
        })}
      </div>
    </AboutSection>
  );
}
