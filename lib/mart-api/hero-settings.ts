export type HeroBannerTemplate = "classic" | "image_only";

export type HeroBannerTemplateOption = {
  id: HeroBannerTemplate;
  name: string;
  badge: string;
  description: string;
  recommendedSize: string;
};

export const HERO_BANNER_TEMPLATES: readonly HeroBannerTemplateOption[] = [
  {
    id: "classic",
    name: "Classic Split Banner",
    badge: "Text + Image",
    description: "Split layout with eyebrow, headline, description, CTA button, price, and framed image.",
    recommendedSize: "1000×800 px (5:4)",
  },
  {
    id: "image_only",
    name: "Full-Bleed Image Banner",
    badge: "Image Only · No Text",
    description: "Pure edge-to-edge banner image with zero text inside. Clicking the banner opens the slide link.",
    recommendedSize: "1600×640 px (5:2)",
  },
] as const;

export function parseHeroTemplate(value: unknown): HeroBannerTemplate {
  return value === "image_only" ? "image_only" : "classic";
}

export function isSafeSlideHref(href: string | null | undefined): boolean {
  if (!href) return false;
  const trimmed = href.trim();
  return (
    trimmed.startsWith("/") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://")
  );
}

/** Carousel behaviour editable in the admin banner settings. */
export type HeroCarouselSettings = {
  template: HeroBannerTemplate;
  brandName: string;
  trustLine: string;
  previousLabel: string;
  nextLabel: string;
  crossFade: boolean;
  ariaLabel: string;
  slideLabel: string;
  autoplayDelayMs: number;
  transitionSpeedMs: number;
  pauseOnHover: boolean;
  loop: boolean;
  keyboardEnabled: boolean;
  disableOnInteraction: boolean;
};

export const DEFAULT_HERO_SETTINGS: HeroCarouselSettings = {
  template: "classic",
  brandName: "Implesia Mart",
  trustLine: "সারাদেশে ক্যাশ অন ডেলিভারি · ৩ দিনের ইজি রিটার্ন",
  previousLabel: "আগের স্লাইড",
  nextLabel: "পরের স্লাইড",
  crossFade: true,
  ariaLabel: "Featured Products",
  slideLabel: "স্লাইড",
  autoplayDelayMs: 5500,
  transitionSpeedMs: 700,
  pauseOnHover: true,
  loop: true,
  keyboardEnabled: true,
  disableOnInteraction: false,
};

export type ApiBannerSettings = {
  template?: string;
  brand_name?: string;
  trust_line?: string;
  previous_label?: string;
  next_label?: string;
  cross_fade?: boolean;
  aria_label?: string;
  slide_label?: string;
  autoplay_delay_ms?: number;
  transition_speed_ms?: number;
  pause_on_hover?: boolean;
  loop?: boolean;
  keyboard_enabled?: boolean;
  disable_on_interaction?: boolean;
};

function positive(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

function flag(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function text(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

export function mapHeroSettings(body: ApiBannerSettings): HeroCarouselSettings {
  const base = DEFAULT_HERO_SETTINGS;
  return {
    template: parseHeroTemplate(body.template),
    brandName: text(body.brand_name, base.brandName),
    trustLine: text(body.trust_line, base.trustLine),
    previousLabel: text(body.previous_label, base.previousLabel),
    nextLabel: text(body.next_label, base.nextLabel),
    crossFade: flag(body.cross_fade, base.crossFade),
    ariaLabel: text(body.aria_label, base.ariaLabel),
    slideLabel: text(body.slide_label, base.slideLabel),
    autoplayDelayMs: positive(body.autoplay_delay_ms, base.autoplayDelayMs),
    transitionSpeedMs: positive(body.transition_speed_ms, base.transitionSpeedMs),
    pauseOnHover: flag(body.pause_on_hover, base.pauseOnHover),
    loop: flag(body.loop, base.loop),
    keyboardEnabled: flag(body.keyboard_enabled, base.keyboardEnabled),
    disableOnInteraction: flag(body.disable_on_interaction, base.disableOnInteraction),
  };
}
