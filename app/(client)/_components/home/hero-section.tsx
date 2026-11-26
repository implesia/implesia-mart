"use client";

import "swiper/css";
import "swiper/css/effect-fade";
import "../carousels/swiper-storefront.css";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import type { Swiper as SwiperInstance } from "swiper/types";
import { Autoplay, EffectFade, Keyboard } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";

const HERO_FALLBACK_IMAGE = "/images/hero/bannerHero.png";

import type { CategorySection } from "@/lib/mart-api/categories";
import {
  DEFAULT_HERO_SETTINGS,
  isSafeSlideHref,
  type HeroCarouselSettings,
} from "@/lib/mart-api/hero";
import { isContentActive } from "@/lib/mart-mock/visibility";
import { cn } from "@/lib/utils";

import type { HeroSlide } from "../../_data/home/home";
import { Container } from "../common/container";
import { CategoryRail } from "./categories-strip-section";


const bannerTone: Record<HeroSlide["accent"], string> = {
  gold: "bg-[linear-gradient(100deg,#1c1408_0%,#0c0d12_42%,#05060a_100%)]",
  teal: "bg-[linear-gradient(100deg,#071820_0%,#070c14_46%,#05060a_100%)]",
  rose: "bg-[linear-gradient(100deg,#1a0c14_0%,#0c0a10_46%,#05060a_100%)]",
  ink: "bg-[linear-gradient(100deg,#071018_0%,#07090f_46%,#05060a_100%)]",
};

export function HeroSection({
  slides,
  categories,
  settings = DEFAULT_HERO_SETTINGS,
}: {
  slides: HeroSlide[];
  /** null: the categories API failed (the rail shows an error state). */
  categories: CategorySection | null;
  settings?: HeroCarouselSettings;
}) {
  const openCategories = categories
    ? { ...categories, tiles: categories.tiles.filter(isContentActive) }
    : null;
  const showRail = openCategories === null || openCategories.tiles.length > 0;
  if (slides.length === 0 && !showRail) return null;

  return (
    <section
      className="bg-[#f5f6f8] pt-3 pb-4 sm:pt-4 dark:bg-background"
      aria-label={settings.ariaLabel}
    >
      <Container className="px-4 sm:px-6 lg:px-8">
        {/* The page's one h1 comes first so the category rail (h2) and slide titles (h2) follow it. */}
        <h1 className="sr-only">
          {settings.brandName} — ট্রেন্ডিং গ্যাজেট ও হাতে তৈরি ড্রেস
        </h1>
        <div
          className={cn(
            // minmax(0,1fr): an implicit track would grow to the category rail's min-content width
            // and push the page 2px wider than a 360px screen (IM-QA-010).
            "grid grid-cols-[minmax(0,1fr)] items-stretch gap-3 lg:gap-4",
            showRail && "lg:grid-cols-[18rem_minmax(0,1fr)]",
          )}
        >
          <CategoryRail section={openCategories} />
          <div className="flex min-w-0 flex-col">
            {slides.length > 0 ? (
              <HeroCarousel slides={slides} settings={settings} />
            ) : (
              <FallbackHero brandName={settings.brandName} trustLine={settings.trustLine} />
            )}
            {slides.length > 0 && settings.trustLine ? (
              <p className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 px-1 text-xs text-neutral-700 sm:text-sm dark:text-neutral-300">
                <span className="font-semibold text-neutral-950 dark:text-white">{settings.brandName}</span>
                <span aria-hidden>·</span>
                <span className="min-w-0">{settings.trustLine}</span>
              </p>
            ) : null}
          </div>
        </div>
      </Container>
    </section>
  );
}

function FallbackHero({ brandName, trustLine }: { brandName: string; trustLine: string }) {
  return (
    <div className="flex h-full min-h-56 flex-col justify-center rounded-3xl bg-[#071820] px-5 py-8 text-white sm:px-8 sm:py-10 lg:min-h-[23rem]">
      <p className="text-xs font-semibold tracking-[0.16em] text-[#8ed4c1] uppercase">
        {brandName}
      </p>
      <h2 className="mt-2 max-w-xl text-2xl font-semibold tracking-tight sm:text-3xl">
        ট্রেন্ডিং গ্যাজেট ও হাতে তৈরি ড্রেস
      </h2>
      <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/75">
        {trustLine}
      </p>
      <Link
        href="/products"
        className="mt-5 inline-flex h-11 w-fit items-center justify-center rounded-full bg-[#2bc0b5] px-5 text-sm font-semibold text-[#042422]"
      >
        সব প্রোডাক্ট
      </Link>
    </div>
  );
}

function HeroCarousel({
  slides,
  settings,
}: {
  slides: HeroSlide[];
  settings: HeroCarouselSettings;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  // Slide ids whose CMS image failed to load; they fall back to the bundled hero image.
  const [brokenSlideIds, setBrokenSlideIds] = useState<ReadonlySet<string>>(() => new Set());
  const markSlideImageBroken = (id: string) =>
    setBrokenSlideIds((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  const swiperRef = useRef<SwiperInstance | null>(null);
  const loop = settings.loop && slides.length > 1;
  const isImageOnly = settings.template === "image_only";

  return (
        <div className="relative min-w-0">
          <Swiper
            key={`${settings.template}:${slides.map((slide) => slide.id).join("|")}`}
            modules={[Autoplay, EffectFade, Keyboard]}
            effect={settings.crossFade ? "fade" : "slide"}
            fadeEffect={{ crossFade: true }}
            speed={settings.transitionSpeedMs}
            loop={loop}
            watchOverflow
            observer
            observeParents
            keyboard={{ enabled: settings.keyboardEnabled }}
            spaceBetween={0}
            slidesPerView={1}
            slidesPerGroup={1}
            autoplay={{
              delay: settings.autoplayDelayMs,
              disableOnInteraction: settings.disableOnInteraction,
              pauseOnMouseEnter: settings.pauseOnHover,
            }}
            onSwiper={(swiper) => {
              swiperRef.current = swiper;
              const fit = () => {
                swiper.update();
                if (loop) swiper.slideToLoop(swiper.realIndex, 0, false);
              };
              requestAnimationFrame(fit);
            }}
            onSlideChange={(swiper) => {
              setActiveIndex(swiper.realIndex);
            }}
            className={cn(
              "banner-swiper w-full overflow-hidden rounded-2xl shadow-[0_12px_40px_rgba(7,24,32,0.12)] ring-1 ring-black/5 sm:rounded-3xl",
              isImageOnly
                ? "aspect-[5/2] lg:aspect-auto lg:h-[24rem]"
                : "h-[28.5rem] min-[400px]:h-[30rem] sm:h-[340px] lg:h-[24rem]",
            )}
          >
            {slides.map((slide, index) => {
              const resolvedSrc = brokenSlideIds.has(String(slide.id))
                ? HERO_FALLBACK_IMAGE
                : slide.imageSrc;
              return (
                <SwiperSlide key={slide.id}>
                  {isImageOnly ? (
                    <ImageOnlyHeroSlide
                      slide={slide}
                      imageSrc={resolvedSrc}
                      onImageError={() => markSlideImageBroken(String(slide.id))}
                      priority={index === 0}
                      fallbackLabel={settings.brandName}
                    />
                  ) : (
                    <ClassicHeroSlide
                      slide={slide}
                      imageSrc={resolvedSrc}
                      onImageError={() => markSlideImageBroken(String(slide.id))}
                      priority={index === 0}
                      isActive={index === activeIndex}
                    />
                  )}
                </SwiperSlide>
              );
            })}
          </Swiper>

          {slides.length > 1 ? (
            <div
              className={cn(
                "absolute z-10 flex items-center",
                isImageOnly
                  ? "right-2 bottom-2 gap-1.5 sm:right-4 sm:bottom-2.5"
                  : "right-3 bottom-3 gap-2 sm:right-5 sm:bottom-2.5 sm:gap-1.5",
              )}
            >
              <button
                type="button"
                aria-label={settings.previousLabel}
                title={settings.previousLabel}
                onClick={() => swiperRef.current?.slidePrev()}
                className={cn(
                  "grid place-items-center rounded-full bg-black/45 text-white backdrop-blur-xs ring-1 ring-white/25 transition-colors hover:bg-black/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                  isImageOnly ? "size-8 sm:size-10" : "size-11",
                )}
              >
                <span aria-hidden className={isImageOnly ? "text-base leading-none sm:text-lg" : "text-lg leading-none"}>‹</span>
              </button>
              <button
                type="button"
                aria-label={settings.nextLabel}
                title={settings.nextLabel}
                onClick={() => swiperRef.current?.slideNext()}
                className={cn(
                  "grid place-items-center rounded-full bg-black/45 text-white backdrop-blur-xs ring-1 ring-white/25 transition-colors hover:bg-black/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                  isImageOnly ? "size-8 sm:size-10" : "size-11",
                )}
              >
                <span aria-hidden className={isImageOnly ? "text-base leading-none sm:text-lg" : "text-lg leading-none"}>›</span>
              </button>
            </div>
          ) : null}

          <div
            className={cn(
              "pointer-events-auto absolute z-10 flex items-center",
              isImageOnly
                ? "bottom-1 left-2 sm:bottom-2 sm:left-5 lg:left-6"
                : "bottom-[0.875rem] left-2 sm:bottom-2 sm:left-5 lg:left-6",
            )}
          >
            {slides.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`${settings.slideLabel} ${index + 1}`}
                aria-current={activeIndex === index ? "true" : undefined}
                onClick={() =>
                  loop
                    ? swiperRef.current?.slideToLoop(index)
                    : swiperRef.current?.slideTo(index)
                }
                className={cn(
                  "group grid min-w-6 place-items-center rounded-full px-1 focus-visible:outline-2 focus-visible:outline-white",
                  isImageOnly ? "h-8 sm:h-10" : "h-10",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "block h-1.5 rounded-full transition-all",
                    activeIndex === index
                      ? "w-5 bg-white shadow-[0_1px_4px_rgba(0,0,0,0.45)]"
                      : "w-1.5 bg-white/50 shadow-[0_1px_3px_rgba(0,0,0,0.35)] group-hover:bg-white/80",
                  )}
                />
              </button>
            ))}
          </div>
        </div>
  );
}

function ClassicHeroSlide({
  slide,
  imageSrc,
  onImageError,
  priority,
  isActive,
}: {
  slide: HeroSlide;
  imageSrc: string;
  onImageError: () => void;
  priority: boolean;
  isActive: boolean;
}) {
  return (
    <article
      className={cn(
        "relative h-full overflow-hidden",
        bannerTone[slide.accent],
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 w-[58%] bg-[radial-gradient(circle_at_60%_50%,rgba(43,192,181,0.22),transparent_62%)]"
      />
      {/* Phones: image on top (full image, larger), copy below. sm+: copy left, image right. */}
      <div className="relative flex h-full flex-col sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* hero-copy: outgoing slide's copy is hidden instantly during the cross-fade (see
            swiper-storefront.css) so two titles never ghost over each other. */}
        <div className="hero-copy order-2 flex min-w-0 flex-1 flex-col px-4 pt-3 pb-16 sm:order-none sm:block sm:flex-none sm:px-8 sm:pt-7 sm:pb-10 lg:px-10">
          <p className="mb-2 inline-flex w-fit max-w-full items-center truncate rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium sm:mb-3 tracking-wide text-[#b7efe8] ring-1 ring-white/15 sm:text-xs">
            {slide.eyebrow}
          </p>
          {isActive ? (
            <h2 className="line-clamp-2 text-[1.3rem] leading-[1.3] font-bold tracking-tight text-white min-[400px]:text-[1.45rem] sm:line-clamp-3 sm:max-w-[16ch] sm:leading-[1.2] sm:text-3xl lg:text-[2rem] xl:text-[2.15rem]">
              {slide.title}
            </h2>
          ) : (
            <p className="line-clamp-2 text-[1.3rem] leading-[1.3] font-bold tracking-tight text-white min-[400px]:text-[1.45rem] sm:line-clamp-3 sm:max-w-[16ch] sm:leading-[1.2] sm:text-3xl lg:text-[2rem] xl:text-[2.15rem]">
              {slide.title}
            </p>
          )}
          <p className="mt-2 hidden max-w-[34ch] text-sm leading-relaxed text-white/70 sm:line-clamp-2 sm:block">
            {slide.description}
          </p>
          <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-3 sm:mt-4 sm:pt-0">
            <Link
              href={slide.primaryCta.href}
              className="inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full bg-primary px-5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {slide.primaryCta.label}
            </Link>
            {slide.priceLabel ? (
              <span className="whitespace-nowrap text-base font-semibold text-white/90">
                {slide.priceLabel}
              </span>
            ) : null}
          </div>
        </div>
        {/* Image column: wide frame that fills the column; object-contain keeps the whole
            CMS image visible for any aspect ratio, a blurred copy fills the letterbox. Bottom
            padding reserves room for the arrows so they never sit on the image. */}
        <div className="order-1 flex h-[52%] min-w-0 shrink-0 items-stretch px-3 pt-3 sm:order-none sm:h-full sm:py-5 sm:pr-5 sm:pb-14 sm:pl-2 lg:pr-6">
          <div className="relative h-full w-full overflow-hidden rounded-2xl bg-white/95 shadow-[0_18px_44px_rgba(0,0,0,0.32)] ring-1 ring-white/20 sm:rounded-[1.4rem]">
            <Image
              src={imageSrc}
              onError={onImageError}
              alt=""
              aria-hidden
              fill
              sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 480px"
              className="scale-110 object-cover opacity-40 blur-2xl"
            />
            <Image
              src={imageSrc}
              onError={onImageError}
              alt={slide.imageAlt}
              fill
              priority={priority}
              sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 480px"
              className="object-contain p-2 sm:p-3"
            />
          </div>
        </div>
      </div>
    </article>
  );
}

/** Pure image-only banner template: zero visible text inside the banner, uncropped responsive artwork. */
function ImageOnlyHeroSlide({
  slide,
  imageSrc,
  onImageError,
  priority,
  fallbackLabel,
}: {
  slide: HeroSlide;
  imageSrc: string;
  onImageError: () => void;
  priority: boolean;
  fallbackLabel: string;
}) {
  const href = slide.primaryCta?.href?.trim() ?? "";
  const hasLink = isSafeSlideHref(href);
  const accessibleLabel = slide.imageAlt.trim() || slide.title.trim() || fallbackLabel;

  const artwork = (
    <>
      {/* Ambient blurred edge-fill seamlessly blends any non-5:2 artwork without cropping edges. */}
      <Image
        src={imageSrc}
        onError={onImageError}
        alt=""
        aria-hidden
        fill
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 100vw, calc(100vw - 22rem)"
        className="scale-110 object-cover opacity-55 blur-2xl"
      />
      <Image
        src={imageSrc}
        onError={onImageError}
        alt={accessibleLabel}
        fill
        priority={priority}
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 100vw, calc(100vw - 22rem)"
        className={cn(
          "object-contain object-center",
          hasLink &&
            "transition-transform duration-500 ease-out group-hover:scale-[1.015] motion-reduce:transition-none motion-reduce:group-hover:scale-100",
        )}
      />
      {/* Subtle bottom scrim keeps carousel dots and arrows legible over bright artwork without adding text. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/35 via-black/10 to-transparent sm:h-14"
      />
    </>
  );

  return (
    <article
      className={cn(
        "relative aspect-[5/2] w-full overflow-hidden lg:aspect-auto lg:h-full",
        bannerTone[slide.accent],
      )}
    >
      {hasLink ? (
        <Link
          href={href}
          aria-label={accessibleLabel}
          className="group relative block h-full w-full focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
        >
          {artwork}
        </Link>
      ) : (
        <div className="relative h-full w-full">{artwork}</div>
      )}
    </article>
  );
}
