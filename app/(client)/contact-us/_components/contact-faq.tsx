import Link from "next/link";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { type ContactFaq as Faq } from "@/lib/mart-api/contact-faq";
import { cn } from "@/lib/utils";

import { MaterialIcon } from "../../_components/common/material-icon";
import { AboutSection, SectionHeader } from "../../about-us/_components/about-ui";

/** FAQ teaser from the contact CMS, with numbered cards and a link to /faqs. */
export function ContactFaq({ faq }: { faq: Faq | null }) {
  if (!faq?.isActive) return null;
  const items = faq.items.filter((item) => item.isActive && item.question.trim());
  if (!items.length) return null;

  return (
    <AboutSection tone="white" labelledBy="contact-faq-heading">
      <div className="grid gap-7 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12">
        <div>
          <SectionHeader
            id="contact-faq-heading"
            kicker="প্রশ্নোত্তর"
            title={faq.title}
            subtitle={faq.subtitle}
          />
          <Link
            href="/faqs"
            className="group mt-5 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-5 text-sm font-semibold text-neutral-950 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:text-primary-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-ink sm:text-[15px]"
          >
            সব প্রশ্নোত্তর দেখুন
            <MaterialIcon
              name="arrow_forward"
              className="text-[18px] transition-transform group-hover:translate-x-0.5"
            />
          </Link>
        </div>
        <Accordion defaultValue={[items[0].id]} className="flex flex-col gap-2.5">
          {items.map((item, index) => (
            <AccordionItem
              key={item.id}
              value={item.id}
              className="group/item overflow-hidden rounded-2xl border-0 bg-[#f6f8fa] ring-1 ring-neutral-200/85 transition-all has-[[aria-expanded=true]]:bg-white has-[[aria-expanded=true]]:shadow-[0_12px_28px_-16px_rgba(15,23,42,0.2)] has-[[aria-expanded=true]]:ring-primary/35"
            >
              <AccordionTrigger
                className={cn(
                  "min-h-14 gap-3 px-4 py-3.5 hover:no-underline sm:px-5",
                  "text-left text-[15px] font-semibold text-neutral-950",
                  "**:data-[slot=accordion-trigger-icon]:size-5 **:data-[slot=accordion-trigger-icon]:text-primary-ink",
                )}
              >
                <span className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold tabular-nums text-primary-ink">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>{item.question}</span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4 sm:px-5">
                <p className="pl-9 text-sm leading-[1.75] text-neutral-600 sm:text-[15px]">
                  {item.answer}
                </p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </AboutSection>
  );
}
