import { Container } from "../../_components/common/container";
import { MaterialIcon } from "../../_components/common/material-icon";
import { CtaLink, CtaRow } from "../../about-us/_components/about-ui";

/** Closing card with deep teal-to-obsidian gradient, dot mesh, and glowing support badge. */
export function ContactCta({ chat }: { chat?: { label: string; href: string } }) {
  return (
    <section
      className="w-full bg-[#f5f6f8] py-10 sm:py-12 lg:py-14"
      aria-labelledby="contact-cta-heading"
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
            <MaterialIcon name="support_agent" className="text-[26px]" />
          </span>
          <h2
            id="contact-cta-heading"
            className="mx-auto mt-4 max-w-[30ch] text-2xl leading-[1.3] font-bold tracking-tight text-white sm:text-3xl"
          >
            এখনো কিছু জানার আছে?
          </h2>
          <p className="mx-auto mt-2.5 max-w-[54ch] text-[15px] leading-[1.7] text-white/80 sm:text-base">
            অর্ডার, ডেলিভারি বা প্রোডাক্ট — যেকোনো প্রশ্নে মেসেজ দিন, অথবা প্রশ্নোত্তর পেজটি দেখে নিন।
          </p>
          <CtaRow center>
            {chat?.label.trim() && chat.href.trim() ? (
              <CtaLink
                href={chat.href}
                label={chat.label}
                className="shadow-lg shadow-primary/30"
              />
            ) : null}
            <CtaLink href="/faqs" label="প্রশ্নোত্তর দেখুন" tone="outlineDark" />
          </CtaRow>
        </div>
      </Container>
    </section>
  );
}
