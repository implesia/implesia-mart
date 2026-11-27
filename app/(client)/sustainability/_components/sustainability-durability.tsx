import Image from "next/image";

import type { SustainabilityDurability } from "@/lib/mart-api/sustainability-durability";
import { cn } from "@/lib/utils";

import { MaterialIcon } from "../../_components/common/material-icon";
import { AboutSection, sectionImage } from "../../about-us/_components/about-ui";

/** Deep forest-teal contrast band mid-page; photo panel on the right, or two-column bullets. */
export function SustainabilityDurability({
  durability,
}: {
  durability: SustainabilityDurability;
}) {
  const bullets = durability.bullets.filter((bullet) => bullet.isActive && bullet.text.trim());
  const image = sectionImage(durability.image);
  if (!durability.title.trim() && !durability.body.trim() && !bullets.length && !image) {
    return null;
  }

  return (
    <AboutSection labelledBy="sustain-durability-heading">
      <div
        className={cn(
          "relative isolate grid overflow-hidden rounded-3xl bg-[linear-gradient(125deg,#062925_0%,#08191e_52%,#05070b_100%)] shadow-[0_24px_56px_-28px_rgba(4,24,22,0.65)] ring-1 ring-white/10",
          image && "lg:grid-cols-2",
        )}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(36rem_20rem_at_12%_0%,rgba(43,192,181,0.28),transparent_60%)]"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] [background-image:radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px]"
        />
        <div className={cn("px-5 py-8 sm:px-8 sm:py-10 lg:py-12", !image && "lg:px-12")}>
          <h2
            id="sustain-durability-heading"
            className="text-2xl leading-[1.3] font-bold tracking-tight text-white sm:text-[1.75rem] lg:text-3xl"
          >
            {durability.title}
          </h2>
          {durability.body.trim() ? (
            <p className="mt-3 max-w-[40rem] text-[15px] leading-[1.8] text-white/80 sm:text-base">
              {durability.body}
            </p>
          ) : null}
          {bullets.length ? (
            <ul className={cn("mt-6 grid gap-2.5", !image && "sm:grid-cols-2")}>
              {bullets.map((bullet) => (
                <li
                  key={bullet.id}
                  className="flex items-start gap-3 rounded-xl bg-white/[0.06] px-4 py-3 text-sm leading-[1.6] text-white/90 ring-1 ring-white/10 transition-colors hover:bg-white/[0.1] sm:text-[15px]"
                >
                  <MaterialIcon
                    name="check_circle"
                    className="mt-0.5 shrink-0 text-[19px] text-[#7de0cf]"
                  />
                  <span>{bullet.text}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {image ? (
          <div className="p-3 pt-0 lg:p-4 lg:pl-0">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl ring-1 ring-white/15 lg:aspect-auto lg:h-full lg:min-h-[20rem]">
              <Image
                src={image.src}
                alt={image.alt}
                fill
                sizes="(max-width: 1024px) 92vw, 46vw"
                className="object-cover transition-transform duration-500 hover:scale-[1.03] motion-reduce:transition-none"
              />
            </div>
          </div>
        ) : null}
      </div>
    </AboutSection>
  );
}
