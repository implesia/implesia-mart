import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { isExternalHref } from "@/lib/mart-mock/about-sections";
import { cn } from "@/lib/utils";

import { Container } from "../../_components/common/container";
import { MaterialIcon } from "../../_components/common/material-icon";

/**
 * Shared building blocks for the About page so every section uses a cohesive,
 * compact editorial rhythm and responsive polish across all devices.
 */

export function AboutSection({
  id,
  labelledBy,
  tone = "muted",
  className,
  children,
}: {
  id?: string;
  labelledBy?: string;
  tone?: "muted" | "white";
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn(
        "relative w-full py-9 sm:py-12 lg:py-14",
        tone === "white" ? "bg-white" : "bg-[#f5f7f7]",
        className,
      )}
    >
      <Container className="px-4 sm:px-6 lg:px-8">{children}</Container>
    </section>
  );
}

export function SectionHeader({
  id,
  kicker,
  title,
  subtitle,
  align = "left",
  className,
}: {
  id: string;
  kicker?: string;
  title?: string;
  subtitle?: string;
  align?: "left" | "center";
  className?: string;
}) {
  if (!title?.trim() && !kicker?.trim() && !subtitle?.trim()) return null;
  return (
    <header
      className={cn(
        "max-w-[40rem]",
        align === "center" && "mx-auto text-center",
        className,
      )}
    >
      {kicker?.trim() ? <Kicker>{kicker}</Kicker> : null}
      {title?.trim() ? (
        <h2
          id={id}
          className="text-2xl leading-[1.28] font-bold tracking-tight text-neutral-950 sm:text-[1.85rem] lg:text-[2.1rem]"
        >
          {title}
        </h2>
      ) : null}
      {subtitle?.trim() ? (
        <p className="mt-2.5 text-sm leading-relaxed text-neutral-600 sm:text-base">{subtitle}</p>
      ) : null}
    </header>
  );
}

export function Kicker({ children, onDark = false }: { children: ReactNode; onDark?: boolean }) {
  return (
    <p
      className={cn(
        "mb-2.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold tracking-[0.12em] uppercase",
        onDark
          ? "bg-white/10 text-[#8ed4c1] ring-1 ring-white/15"
          : "bg-primary/10 text-primary-ink ring-1 ring-primary/15",
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", onDark ? "bg-[#8ed4c1]" : "bg-primary")} />
      {children}
    </p>
  );
}

export function Prose({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("max-w-[64ch] space-y-3.5 text-[15px] leading-[1.75] text-neutral-600 sm:text-base", className)}>
      {children}
    </div>
  );
}

type CtaTone = "primary" | "outline" | "outlineDark";

const CTA_TONE: Record<CtaTone, string> = {
  primary:
    "bg-primary-ink text-white shadow-md shadow-primary-ink/20 hover:bg-primary-ink/90 hover:-translate-y-0.5 hover:shadow-lg",
  outline:
    "border border-neutral-300 bg-white text-neutral-900 shadow-2xs hover:border-neutral-400 hover:bg-neutral-50 hover:-translate-y-0.5",
  outlineDark:
    "border border-white/25 bg-white/5 text-white backdrop-blur-xs hover:bg-white/15 hover:border-white/40 hover:-translate-y-0.5",
};

export function CtaLink({
  href,
  label,
  tone = "primary",
  className,
}: {
  href: string;
  label: string;
  tone?: CtaTone;
  className?: string;
}) {
  const cls = cn(
    "group inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-all duration-200 motion-reduce:transition-none sm:min-h-12 sm:px-6 sm:text-[15px]",
    "focus-visible:outline-2 focus-visible:outline-offset-2",
    tone === "outlineDark" ? "focus-visible:outline-white" : "focus-visible:outline-primary-ink",
    CTA_TONE[tone],
    className,
  );
  const content = (
    <>
      <span>{label}</span>
      {tone === "primary" ? (
        <MaterialIcon
          name="arrow_forward"
          className="text-[18px] transition-transform duration-200 group-hover:translate-x-0.5"
        />
      ) : null}
    </>
  );
  if (isExternalHref(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {content}
        <span className="sr-only"> (opens in new tab)</span>
      </a>
    );
  }
  return (
    <Link href={href || "/"} className={cls}>
      {content}
    </Link>
  );
}

export function CtaRow({ children, center = false }: { children: ReactNode; center?: boolean }) {
  return (
    <div
      className={cn(
        "mt-6 flex flex-col gap-2.5 min-[460px]:flex-row min-[460px]:flex-wrap sm:mt-7 sm:gap-3",
        center && "min-[460px]:justify-center",
      )}
    >
      {children}
    </div>
  );
}

/** Storefront shows a single image per section: the first CMS image that has a src. */
export function sectionImage<T extends { src: string }>(image: T | null | undefined): T | undefined {
  return image?.src?.trim() ? image : undefined;
}

export const iconBadge =
  "flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary-ink ring-1 ring-primary/15 transition-colors";

/** Highlights the last two words of a CMS title (only when it has 4+ words). */
export function splitTitle(title: string) {
  const words = title.trim().split(/\s+/);
  if (words.length < 4) return { lead: title.trim(), tail: "" };
  return { lead: words.slice(0, -2).join(" "), tail: words.slice(-2).join(" ") };
}

/** CMS title with its last two words in brand ink. */
export function HighlightTitle({ title, onDark = false }: { title: string; onDark?: boolean }) {
  const { lead, tail } = splitTitle(title);
  return (
    <>
      {lead}
      {tail ? (
        <>
          {" "}
          <span className={onDark ? "text-[#8ed4c1]" : "text-primary-ink"}>{tail}</span>
        </>
      ) : null}
    </>
  );
}

/** Soft brand glow + faint dot grid behind a hero. Decorative only. */
export function HeroBackdrop() {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_85%_10%,rgba(20,184,166,0.18),transparent_60%),radial-gradient(40rem_24rem_at_0%_100%,rgba(20,184,166,0.10),transparent_60%),linear-gradient(180deg,#ffffff_0%,#f5f7f7_100%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(rgba(15,23,42,0.06)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(180deg,black,transparent_75%)]"
      />
    </>
  );
}

export function EyebrowPill({ children }: { children: ReactNode }) {
  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-primary-ink shadow-xs ring-1 ring-primary/25 sm:text-[13px]">
      <span aria-hidden className="size-1.5 rounded-full bg-primary" />
      {children}
    </p>
  );
}

/**
 * A single CMS photo in an elevated white frame with soft ambient brand shape behind it.
 * Fixed aspect ratio prevents layout shift; gentle hover zoom adds life.
 */
export function FramedPhoto({
  src,
  alt,
  sizes,
  priority = false,
  tilt = "right",
  aspect = "aspect-[4/3] lg:aspect-[5/4]",
  objectPosition = "object-center",
  className,
  children,
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  tilt?: "left" | "right";
  aspect?: string;
  objectPosition?: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn("group relative mx-auto w-full max-w-[30rem] md:max-w-none", className)}>
      <div
        aria-hidden
        className={cn(
          "absolute -inset-2.5 -z-10 rounded-[2rem] bg-gradient-to-br from-primary/25 via-primary/10 to-transparent transition-transform duration-500 sm:-inset-3.5",
          tilt === "right" ? "rotate-2 group-hover:rotate-3" : "-rotate-2 group-hover:-rotate-3",
        )}
      />
      <div className="rounded-[1.5rem] bg-white p-1.5 shadow-[0_20px_50px_-18px_rgba(15,23,42,0.28)] ring-1 ring-neutral-200/80 sm:rounded-[1.75rem] sm:p-2">
        <div className={cn("relative overflow-hidden rounded-[1.15rem] bg-neutral-100 sm:rounded-[1.3rem]", aspect)}>
          <Image
            src={src}
            alt={alt}
            fill
            priority={priority}
            sizes={sizes}
            className={cn(
              "object-cover transition-transform duration-500 group-hover:scale-[1.03]",
              objectPosition,
            )}
          />
        </div>
      </div>
      {children}
    </div>
  );
}
