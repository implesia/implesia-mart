import type { AboutCta } from "@/lib/mart-api/about-cta";

import { Container } from "../../_components/common/container";
import { MaterialIcon } from "../../_components/common/material-icon";
import { CtaLink, CtaRow } from "./about-ui";

export function ShopCta({ cta }: { cta: AboutCta }) {
  if (!cta.isActive || !cta.title.trim()) return null;
  const primary = cta.primaryCta.label.trim();
  const secondary = cta.secondaryCta.label.trim();

  return (
    <section
      className="w-full bg-[#f5f7f7] py-9 sm:py-12 lg:py-14"
      aria-labelledby="about-cta-heading"
    >
      <Container className="px-4 sm:px-6 lg:px-8">
        <div className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-[#071f1e] via-[#0c2d2a] to-[#0a1314] px-6 py-10 text-center shadow-xl shadow-neutral-950/15 sm:px-10 sm:py-14">
          {/* Decorative ambient glow + dot mesh */}
          <div
            aria-hidden
            className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-56 w-[32rem] -translate-x-1/2 rounded-full bg-primary/30 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:20px_20px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
          />

          <span className="mx-auto mb-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-[#8ed4c1] uppercase ring-1 ring-white/15">
            <MaterialIcon name="shopping_bag" className="text-[14px]" />
            Start shopping
          </span>

          <h2
            id="about-cta-heading"
            className="mx-auto max-w-[28ch] text-2xl leading-[1.28] font-bold tracking-tight text-white sm:text-3xl lg:text-[2.15rem]"
          >
            {cta.title}
          </h2>
          {cta.subtitle.trim() ? (
            <p className="mx-auto mt-3 max-w-[54ch] text-sm leading-relaxed text-white/80 sm:text-base">
              {cta.subtitle}
            </p>
          ) : null}
          {primary || secondary ? (
            <CtaRow center>
              {primary ? (
                <CtaLink
                  href={cta.primaryCta.href}
                  label={primary}
                  className="bg-primary text-on-primary shadow-lg shadow-primary/30 hover:bg-primary/90"
                />
              ) : null}
              {secondary ? (
                <CtaLink href={cta.secondaryCta.href} label={secondary} tone="outlineDark" />
              ) : null}
            </CtaRow>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
