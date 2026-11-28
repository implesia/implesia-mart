import type { AboutStory } from "@/lib/mart-api/about-stories";
import { cn } from "@/lib/utils";

import {
  AboutSection,
  CtaLink,
  FramedPhoto,
  Prose,
  SectionHeader,
  sectionImage,
} from "./about-ui";

export function BrandStory({ stories }: { stories: AboutStory[] }) {
  const visible = stories.filter((story) => story.isActive);
  if (!visible.length) return null;
  return (
    <>
      {visible.map((story, index) => (
        <StoryBlock key={story.id} story={story} flip={index % 2 === 1} />
      ))}
    </>
  );
}

function StoryBlock({ story, flip }: { story: AboutStory; flip: boolean }) {
  const paragraphs = story.paragraphs.filter((item) => item.text.trim());
  const image = sectionImage(story.image);
  const label = story.cta.label.trim();
  const href = story.cta.href.trim();
  const headingId = `about-story-${story.id}`;

  return (
    <AboutSection tone="white" labelledBy={story.title ? headingId : undefined}>
      <div className={cn("grid items-center gap-8 lg:gap-12", image && "md:grid-cols-2")}>
        <div className={cn(flip && image && "md:order-2")}>
          <SectionHeader id={headingId} kicker={story.kicker} title={story.title} />
          {paragraphs.length ? (
            <Prose className="mt-4">
              {paragraphs.map((paragraph, idx) => (
                <p
                  key={paragraph.id}
                  className={cn(
                    idx === 0 &&
                      paragraphs.length > 1 &&
                      "border-l-2 border-primary/35 pl-3.5 text-neutral-800 font-medium",
                  )}
                >
                  {paragraph.text}
                </p>
              ))}
            </Prose>
          ) : null}
          {label && href ? (
            <div className="mt-6">
              <CtaLink href={href} label={label} />
            </div>
          ) : null}
        </div>
        {image ? (
          <FramedPhoto
            src={image.src}
            alt={image.alt}
            tilt={flip ? "left" : "right"}
            aspect="aspect-[4/3]"
            sizes="(max-width: 768px) 92vw, 46vw"
          />
        ) : null}
      </div>
    </AboutSection>
  );
}
