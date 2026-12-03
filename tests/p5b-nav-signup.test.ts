import assert from "node:assert/strict";
import test from "node:test";

import {
  isDropshipperApplyNext,
  resolveSignupDestination,
  withDropshippingFooterSection,
  withDropshippingHeaderItem,
} from "@/lib/dropshipper-storefront/nav-injection";
import type { FooterSection } from "@/lib/footer-view";
import type { HeaderItem } from "@/lib/header-view";

test("withDropshippingHeaderItem injects built-in link only when CMS lacks /dropshipping", () => {
  const cmsWithout: HeaderItem[] = [
    { label: "হোম", href: "/", enabled: true },
    { label: "প্রোডাক্ট", href: "/products", enabled: true },
  ];
  const result = withDropshippingHeaderItem(cmsWithout);
  assert.equal(result.length, 3);
  assert.equal(result[2].href, "/dropshipping");
  assert.equal(result[2].label, "ড্রপশিপিং");
  // Original CMS array stays untouched
  assert.equal(cmsWithout.length, 2);

  // When CMS already has a dropshipping link, no duplicate is added
  const cmsWith: HeaderItem[] = [
    { label: "হোম", href: "/", enabled: true },
    { label: "Dropshipping", href: "/dropshipping", enabled: true },
  ];
  const deduped = withDropshippingHeaderItem(cmsWith);
  assert.equal(deduped.length, 2);
  assert.equal(deduped.filter((i) => i.href === "/dropshipping").length, 1);
});

test("withDropshippingFooterSection injects built-in section only when CMS lacks /dropshipping", () => {
  const cmsWithout: FooterSection[] = [
    {
      title: "Shop",
      enabled: true,
      links: [{ label: "সব প্রোডাক্ট", href: "/products", enabled: true }],
    },
  ];
  const injected = withDropshippingFooterSection(cmsWithout);
  assert.equal(injected.length, 2);
  assert.equal(injected[1].title, "আমাদের সাথে ব্যবসা করুন");
  assert.equal(injected[1].links[0].href, "/dropshipping");
  assert.equal(cmsWithout.length, 1);

  // When any enabled CMS footer section already links to /dropshipping, no duplicate is added
  const cmsWith: FooterSection[] = [
    {
      title: "Company",
      enabled: true,
      links: [{ label: "Dropshipping", href: "/dropshipping", enabled: true }],
    },
  ];
  const deduped = withDropshippingFooterSection(cmsWith);
  assert.equal(deduped.length, 1);
});

test("signup -> apply flow routes dropshipper intent to /dropshipper/apply and detects login next", () => {
  assert.equal(resolveSignupDestination("dropshipper"), "/dropshipper/apply");
  assert.equal(resolveSignupDestination("dropshipper", "/dashboard"), "/dropshipper/apply");
  assert.equal(resolveSignupDestination("buyer"), "/dashboard");
  assert.equal(resolveSignupDestination("buyer", "/checkout"), "/checkout");
  // Blocks protocol-relative open redirect
  assert.equal(resolveSignupDestination("buyer", "//evil.com"), "/dashboard");

  assert.equal(isDropshipperApplyNext("/dropshipper/apply"), true);
  assert.equal(isDropshipperApplyNext("/dropshipper/apply?plan=growth"), true);
  assert.equal(isDropshipperApplyNext("/dashboard"), false);
  assert.equal(isDropshipperApplyNext(null), false);
});
