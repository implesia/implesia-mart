import type { SustainabilityCta as Cta } from "@/lib/mart-api/sustainability-cta";

import { Container } from "../../_components/common/container";
import { MaterialIcon } from "../../_components/common/material-icon";
import { CtaLink, CtaRow } from "../../about-us/_components/about-ui";

/** Closing call to action with deep teal-to-obsidian gradient and glowing eco badge. */
export function SustainabilityCta({ cta }: { cta: Cta }) {
  if (!cta.title.trim()) return null;
  const primary = cta.primaryCta.label.trim();
  const secondary = cta.secondaryCta.label.trim();

  return (
    <section
      className="w-full bg-[#f5f6f8] pb-10 sm:pb-12 lg:pb-14"
      aria-labelledby="sustain-cta-heading"
    >
      <Container className="px-4 sm:px-6 lg:px-8">
        <div className="relative isolate overflow-hidden rounded-3xl bg-[linear-gradient(125deg,#072422_0%,#061018_52%,#05070c_100%)] px-5 py-10 text-center shadow-[0_24px_56px_-28px_rgba(4,24,22,0.65)] ring-1 ring-white/10 sm:px-10 sm:py-12 lg:py-14">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(40rem_18rem_at_50%_0%,rgba(43,192,181,0.3),transparent_65%)]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 opacity-[0.08] [background-image:radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px]"
          />
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/15 text-[#7de0cf] shadow-inner ring-1 ring-primary/30">
            <MaterialIcon name="eco" className="text-[26px]" />
          </span>
          <h2
            id="sustain-cta-heading"
            className="mx-auto mt-4 max-w-[30ch] text-2xl leading-[1.3] font-bold tracking-tight text-white sm:text-3xl"
          >
            {cta.title}
          </h2>
          {cta.subtitle.trim() ? (
            <p className="mx-auto mt-2.5 max-w-[54ch] text-[15px] leading-[1.7] text-white/80 sm:text-base">
              {cta.subtitle}
            </p>
          ) : null}
          {primary || secondary ? (
            <CtaRow center>
              {primary ? (
                <CtaLink
                  href={cta.primaryCta.href}
                  label={primary}
                  className="shadow-lg shadow-primary/30"
                />
              ) : null}
              {secondary ? (
                <CtaLink
                  href={cta.secondaryCta.href}
                  label={secondary}
                  tone="outlineDark"
                />
              ) : null}
            </CtaRow>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
