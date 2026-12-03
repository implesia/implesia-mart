"use client";

import Link from "next/link";
import { ArrowRight, ShoppingBag, Store } from "lucide-react";

import { Container } from "@/app/(client)/_components/common/container";
import { useI18n } from "@/lib/i18n/provider";

export function HomeDualStrip() {
  const { locale } = useI18n();
  const isBn = locale !== "en";

  return (
    <section aria-label={isBn ? "কেনাকাটা ও ড্রপশিপিং" : "Shop & Dropshipping"} className="py-4">
      <Container className="px-4 sm:px-6 lg:px-8">
        <div className="grid gap-3 sm:grid-cols-2">
          {/* Buy path */}
          <Link
            href="/products"
            className="group flex items-center justify-between gap-3 rounded-2xl border border-neutral-200/90 bg-white px-4 py-3.5 shadow-2xs transition hover:border-[#0b5e56]/50 hover:shadow-xs"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-[#0b5e56]">
                <ShoppingBag className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-neutral-900 sm:text-sm">
                  {isBn
                    ? "কিনুন: COD, সারাদেশে ডেলিভারি"
                    : "Buy: Cash on Delivery, Nationwide"}
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500">
                  {isBn
                    ? "অরিজিনাল গ্যাজেট ও ইলেকট্রনিক্স হাতে পেয়ে টাকা দিন"
                    : "Original electronics & gadgets — pay when delivered"}
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-neutral-400 transition group-hover:translate-x-0.5 group-hover:text-[#0b5e56]" />
          </Link>

          {/* Sell / Dropshipping path */}
          <Link
            href="/dropshipping"
            className="group flex items-center justify-between gap-3 rounded-2xl border border-[#2bc0b5]/50 bg-gradient-to-r from-[#d6f7f5]/50 to-white px-4 py-3.5 shadow-2xs transition hover:border-[#0b5e56] hover:shadow-xs"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#0b5e56] text-white">
                <Store className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-[#0b5e56] sm:text-sm">
                  {isBn
                    ? "বিক্রি করুন: ৳০ পুঁজিতে ড্রপশিপিং"
                    : "Sell: Dropshipping With ৳0 Capital"}
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-600">
                  {isBn
                    ? "নিজের নামে অনলাইন স্টোর ও হোয়াইট-লেবেল ডেলিভারি"
                    : "Get your branded storefront & white-label fulfillment"}
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#0b5e56] transition group-hover:translate-x-0.5" />
          </Link>
        </div>
      </Container>
    </section>
  );
}
