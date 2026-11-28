"use client";

import Link from "next/link";

import { blogCategoryLabel, type BlogCategories } from "@/lib/mart-api/blog-categories";
import type { BlogCta } from "@/lib/mart-api/blog-cta";
import type { BlogListing } from "@/lib/mart-api/blog-listing";
import type { BlogRelated } from "@/lib/mart-api/blog-related";
import { isExternalHref } from "@/lib/mart-mock/about-sections";
import type { BlogPostRecord } from "@/lib/mart-mock/blog-sections";
import { isContentActive } from "@/lib/mart-mock/visibility";
import { articleSeo, coverSrc } from "@/lib/blog-view";
import { absoluteUrl, bengaliDateToIso, SITE_NAME } from "@/lib/seo";
import { cn } from "@/lib/utils";

import { WhatsAppIcon } from "../../_components/common/brand-icons";
import { Container } from "../../_components/common/container";
import { JsonLd } from "../../_components/common/json-ld";
import { MaterialIcon } from "../../_components/common/material-icon";
import { ProductBreadcrumbs } from "../../products/_components/product-breadcrumbs";
import { BlogImage } from "./blog-image";
import { BlogContent } from "./blog-content";
import { BlogRelatedPosts, BlogRelatedProducts } from "./blog-related";

export function BlogArticle({
  post,
  posts,
  categories,
  listing,
  related,
  cta,
}: {
  post: BlogPostRecord | null;
  posts: BlogPostRecord[];
  categories: BlogCategories | null;
  listing: BlogListing | null;
  related: BlogRelated | null;
  cta: BlogCta | null;
}) {
  if (!post || !isContentActive(post)) {
    return (
      <main className="force-light w-full bg-[#f5f6f8] text-neutral-950">
        <Container className="px-4 py-16 text-center sm:px-6">
          <h1 className="text-xl font-semibold">This article could not be found</h1>
          <Link href="/blogs" className="mt-4 inline-flex text-sm font-semibold text-primary">
            All articles
          </Link>
        </Container>
      </main>
    );
  }

  const category = blogCategoryLabel(categories, post.categoryId);
  const blocks = post.content.filter(isContentActive);
  const headings = blocks.flatMap((block) =>
    block.type === "heading" ? [{ id: `section-${block.id}`, text: block.text }] : [],
  );
  const showRelated = Boolean(related?.isActive);
  const relatedPosts = relatedArticles(posts, post);
  const publishedIso = bengaliDateToIso(post.publishedAt);
  const seo = articleSeo(post);
  const postUrl = seo.url;
  const hasCover = Boolean(coverSrc(post.coverImage));
  const readSuffix = listing?.isActive ? listing.readSuffix.trim() : "";

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: seo.description,
    image: seo.image ? [seo.image] : [],
    author: { "@type": "Organization", name: post.author },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: { "@type": "ImageObject", url: absoluteUrl("/images/common/logo.png") },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": postUrl },
    ...(publishedIso ? { datePublished: publishedIso, dateModified: publishedIso } : {}),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl("/") },
      { "@type": "ListItem", position: 2, name: "Blog", item: absoluteUrl("/blogs") },
      { "@type": "ListItem", position: 3, name: post.title, item: postUrl },
    ],
  };

  return (
    <main className="force-light w-full overflow-x-hidden bg-[#f5f6f8] text-neutral-950">
      <JsonLd data={articleJsonLd} />
      <JsonLd data={breadcrumbJsonLd} />

      <section className="w-full bg-[#f5f6f8]">
        <Container className="w-full px-4 pt-3 pb-5 sm:px-6 sm:pt-4 sm:pb-6 lg:px-8">
          <div className="mx-auto max-w-5xl">
            <ProductBreadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Blog", href: "/blogs" },
                { label: post.title },
              ]}
            />

            <div className="mt-3 max-w-3xl">
              {category ? (
                <span className="mb-3 inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary-ink">
                  {category}
                </span>
              ) : null}
              <h1 className="mb-3 break-words text-[1.35rem] leading-[1.2] font-bold tracking-tight text-neutral-950 sm:mb-4 sm:text-3xl lg:text-[2.15rem]">
                {post.title}
              </h1>
              {post.excerpt.trim() ? (
                <p className="mb-5 max-w-2xl text-sm leading-relaxed text-neutral-600 sm:text-base">
                  {post.excerpt}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-500 sm:gap-5 sm:text-sm">
                {post.author.trim() ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary-ink">
                      {post.author.charAt(0)}
                    </span>
                    <span className="text-left">
                      <span className="block font-medium text-neutral-950">{post.author}</span>
                      {post.authorRole.trim() ? (
                        <span className="text-[11px] text-neutral-500">{post.authorRole}</span>
                      ) : null}
                    </span>
                  </span>
                ) : null}
                {post.publishedAt.trim() ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MaterialIcon name="calendar_today" className="text-[15px]" />
                    {post.publishedAt}
                  </span>
                ) : null}
                {post.readTime.trim() ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MaterialIcon name="schedule" className="text-[15px]" />
                    {post.readTime}
                    {readSuffix ? ` ${readSuffix}` : ""}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </Container>
      </section>

      <Container className="w-full px-4 pb-6 sm:px-6 sm:pb-8 lg:px-8">
        {hasCover ? (
          <div className="mx-auto mb-6 max-w-5xl sm:mb-8">
            <div
              data-testid="blog-hero"
              className="relative aspect-16/9 w-full overflow-hidden rounded-2xl bg-[#eceef2] md:aspect-2/1"
            >
              <BlogImage
                src={post.coverImage}
                alt={post.coverAlt.trim() || post.title}
                priority
                sizes="(max-width: 1024px) 100vw, 1024px"
              />
            </div>
          </div>
        ) : null}

        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10">
          {showRelated && headings.length > 1 ? (
            <aside className="hidden lg:block">
              <div className="sticky top-28 overflow-hidden rounded-2xl border border-neutral-200/90 bg-white">
                <div className="border-b border-neutral-200 px-4 py-3.5">
                  <p className="text-sm font-semibold text-neutral-950">
                    {related?.tocTitle}
                  </p>
                </div>
                <nav className="flex flex-col gap-0.5 p-2.5" aria-label="Article contents">
                  {headings.map((item, index) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className="rounded-xl px-3 py-2.5 text-left text-sm leading-snug text-neutral-600 transition-colors hover:bg-[#f5f6f8] hover:text-neutral-950"
                    >
                      <span className="mr-2 text-xs font-semibold text-primary">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {item.text}
                    </a>
                  ))}
                </nav>
              </div>
            </aside>
          ) : null}

          <article
            className={cn(
              "min-w-0 max-w-[70ch]",
              !(showRelated && headings.length > 1) && "lg:col-span-2",
            )}
          >
            {showRelated && headings.length > 1 ? (
              <div className="mb-6 lg:hidden">
                <p className="mb-2.5 text-sm font-semibold text-neutral-950">
                  {related?.tocTitle}
                </p>
                <div
                  className={cn(
                    "-mx-4 flex gap-2 overflow-x-auto px-4 pb-1",
                    "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                  )}
                >
                  {headings.map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className="inline-flex shrink-0 rounded-full border border-neutral-200/90 bg-white px-3 py-2 text-xs font-semibold text-neutral-600"
                    >
                      {item.text}
                    </a>
                  ))}
                </div>
              </div>
            ) : null}

            <BlogContent blocks={blocks} />

            {post.tags.length > 0 ? (
              <div className="mt-6 flex flex-wrap gap-2 border-t border-neutral-200 pt-5">
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-neutral-200/90 bg-white px-3 py-1.5 text-xs font-medium text-neutral-600"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            ) : null}

            <BlogRelatedProducts slugs={post.relatedProductSlugs} related={related} />
            <ArticleCta cta={cta} />
          </article>
        </div>

        <BlogRelatedPosts
          posts={relatedPosts}
          related={related}
          categories={categories?.isActive ? categories.items : []}
          listing={listing}
        />
      </Container>
    </main>
  );
}

function ArticleCta({ cta }: { cta: BlogCta | null }) {
  if (!cta?.isActive) return null;
  const primary = cta.primaryLabel.trim();
  const secondary = cta.secondaryLabel.trim();

  return (
    <div
      className={cn(
        "relative isolate mt-8 overflow-hidden rounded-3xl px-5 py-7 shadow-[0_20px_50px_-26px_rgba(4,24,22,0.65)] ring-1 ring-white/10 sm:px-7 sm:py-8",
        "bg-[linear-gradient(125deg,#072422_0%,#061018_52%,#05070c_100%)]",
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(36rem_16rem_at_15%_0%,rgba(43,192,181,0.28),transparent_60%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] [background-image:radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px]"
      />
      <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-md">
          {cta.title.trim() ? (
            <h3 className="mb-1.5 text-lg font-bold tracking-tight text-white sm:text-xl">
              {cta.title}
            </h3>
          ) : null}
          {cta.subtitle.trim() ? (
            <p className="text-sm leading-relaxed text-white/75">{cta.subtitle}</p>
          ) : null}
        </div>
        {primary || secondary ? (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[200px]">
            {primary ? <CtaButton label={primary} href={cta.primaryHref} filled /> : null}
            {secondary ? (
              <CtaButton
                label={secondary}
                href={cta.secondaryHref}
                icon={/wa\.me|whatsapp/i.test(cta.secondaryHref)}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function CtaButton({
  label,
  href,
  filled,
  icon,
}: {
  label: string;
  href: string;
  filled?: boolean;
  icon?: boolean;
}) {
  const className = filled
    ? "inline-flex h-10 w-full items-center justify-center rounded-full bg-primary text-sm font-semibold text-on-primary transition-colors hover:bg-primary/80"
    : "inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-white/20 text-sm font-semibold text-white transition-colors hover:bg-white/10";
  const content = (
    <>
      {icon ? <WhatsAppIcon className="size-4" /> : null}
      {label}
    </>
  );
  if (!href.trim()) {
    return <span className={className}>{content}</span>;
  }
  if (isExternalHref(href) || href.startsWith("tel:") || href.startsWith("mailto:")) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {content}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {content}
    </Link>
  );
}

function relatedArticles(posts: BlogPostRecord[], current: BlogPostRecord) {
  const visible = posts.filter((post) => post.id !== current.id && isContentActive(post));
  const same = visible.filter((post) => post.categoryId === current.categoryId);
  const others = visible.filter((post) => post.categoryId !== current.categoryId);
  return [...same, ...others].slice(0, 3);
}
