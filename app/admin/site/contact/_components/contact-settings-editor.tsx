"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { MartApiError } from "@/lib/mart-api/products";
import {
  getAdminSiteContact,
  saveSiteContact,
  type SiteContactAdmin,
} from "@/lib/mart-api/site-contact";
import {
  internationalDigits,
  normalizePhoneInput,
  siteContactDraftError,
} from "@/lib/site-contact";
import { cn } from "@/lib/utils";

import {
  AdminLoading,
  AdminNotice,
  AdminPageHeader,
  FieldLabel,
  adminButtonClass,
  adminFieldClass,
} from "../../../_components/admin-ui";
import { Card } from "../../footer/_components/footer-editor";
import { useI18n } from "@/lib/i18n/provider";

type Draft = { phone: string; whatsapp: string; email: string };

const toDraft = (value: SiteContactAdmin): Draft => ({
  phone: value.phone,
  whatsapp: value.whatsapp,
  email: value.email,
});
const same = (a: Draft, b: Draft) => a.phone === b.phone && a.whatsapp === b.whatsapp && a.email === b.email;

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;

const SYNCED_TOUCHPOINTS = [
  { label: "Header hotline", icon: "call" },
  { label: "Footer contact", icon: "view_agenda" },
  { label: "Floating WhatsApp", icon: "chat" },
  { label: "Product WhatsApp CTA", icon: "shopping_bag" },
  { label: "Contact page", icon: "contact_page" },
  { label: "Policy call-outs", icon: "verified_user" },
] as const;

export function ContactSettingsEditor() {
  const { tx } = useI18n();
  const id = useId();
  const [saved, setSaved] = useState<SiteContactAdmin | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getAdminSiteContact()
      .then((next) => {
        if (cancelled) return;
        setSaved(next);
        setDraft(toDraft(next));
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setLoadError(e instanceof MartApiError ? e.message : "Could not load the contact settings.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const header = (
    <AdminPageHeader
      title={tx("Contact settings")}
      description={tx("Central phone number, WhatsApp number, and support email synced across the header, footer, WhatsApp buttons, Contact page, and policy call-outs.")}
      action={
        <a
          href="/contact-us"
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-white px-4 text-sm font-medium text-neutral-800 ring-1 ring-neutral-200 transition-colors hover:bg-neutral-50 sm:w-auto"
        >
          {tx("View on site")}
          <MaterialIcon name="open_in_new" className="text-[18px]" />
        </a>
      }
    />
  );

  if (loadError) {
    return (
      <div className="min-w-0 space-y-4">
        {header}
        <AdminNotice tone="warning">{loadError}</AdminNotice>
      </div>
    );
  }
  if (!saved || !draft) {
    return (
      <div className="min-w-0 space-y-4">
        {header}
        <AdminLoading />
      </div>
    );
  }

  const dirty = !same(toDraft(saved), draft);
  const problem = siteContactDraftError(draft);
  const normalizedPhone = normalizePhoneInput(draft.phone);
  const normalizedWhatsapp = normalizePhoneInput(draft.whatsapp);
  const phoneIntl = internationalDigits(normalizedPhone);
  const whatsappIntl = internationalDigits(normalizedWhatsapp);
  const emailTrimmed = draft.email.trim();
  const emailValid = EMAIL_RE.test(emailTrimmed) && emailTrimmed.length <= 254;

  function change(patch: Partial<Draft>) {
    setDraft((current) => (current ? { ...current, ...patch } : current));
    setError("");
    setNotice("");
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !dirty || !draft) return;
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const next = await saveSiteContact(draft);
      setSaved(next);
      setDraft(toDraft(next));
      setNotice("Saved. The new contact details are live on the storefront.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the contact settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      {header}

      {/* Quick overview strip */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-neutral-200/90">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MaterialIcon name="call" className="text-[20px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Hotline phone")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950 tabular-nums">
              {normalizedPhone || draft.phone.trim() || tx("Not set")}
            </p>
          </div>
          <span
            className={cn(
              "size-2 shrink-0 rounded-full",
              normalizedPhone ? "bg-emerald-500" : "bg-amber-500",
            )}
            aria-hidden
          />
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-neutral-200/90">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <MaterialIcon name="chat" className="text-[20px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-neutral-500">{tx("WhatsApp line")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950 tabular-nums">
              {normalizedWhatsapp || draft.whatsapp.trim() || tx("Not set")}
            </p>
          </div>
          <span
            className={cn(
              "size-2 shrink-0 rounded-full",
              normalizedWhatsapp ? "bg-emerald-500" : "bg-amber-500",
            )}
            aria-hidden
          />
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-neutral-200/90">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <MaterialIcon name="mail" className="text-[20px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-neutral-500">{tx("Support email")}</p>
            <p className="truncate text-sm font-semibold text-neutral-950">
              {emailTrimmed || tx("Not set")}
            </p>
          </div>
          <span
            className={cn(
              "size-2 shrink-0 rounded-full",
              emailValid ? "bg-emerald-500" : "bg-amber-500",
            )}
            aria-hidden
          />
        </div>
      </div>

      {saved.isDefault ? (
        <AdminNotice tone="success">
          {tx("Showing the official defaults. Change a value and save to manage the contact details here.")}
        </AdminNotice>
      ) : null}

      {/* Live storefront contact preview */}
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0b2628] via-[#0d3133] to-[#081718] p-4 text-white shadow-sm ring-1 ring-white/10 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-emerald-300 ring-1 ring-white/15">
              <MaterialIcon name="hub" className="text-[18px]" />
            </span>
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-white sm:text-base">
                {tx("Live storefront touchpoints")}
              </h2>
              <p className="text-xs text-white/65">
                {tx("One update here refreshes every call, WhatsApp, and email link across the site.")}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-300/25">
            <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden />
            {dirty ? tx("Previewing draft") : tx("Synced live")}
          </span>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
          <div className="rounded-xl bg-white/[0.08] p-3 ring-1 ring-white/12">
            <p className="text-[10px] font-semibold tracking-wider text-white/60 uppercase">
              {tx("Header &amp; Call CTA")}
            </p>
            <div className="mt-2 inline-flex max-w-full items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-neutral-900">
              <MaterialIcon name="call" className="text-[16px] text-primary" />
              <span className="truncate tabular-nums">{normalizedPhone || draft.phone || "—"}</span>
            </div>
            <p className="mt-1.5 truncate font-mono text-[11px] text-white/60">
              {phoneIntl ? `tel:+${phoneIntl}` : tx("Enter a valid 01XXXXXXXXX number")}
            </p>
          </div>

          <div className="rounded-xl bg-white/[0.08] p-3 ring-1 ring-white/12">
            <p className="text-[10px] font-semibold tracking-wider text-white/60 uppercase">
              {tx("WhatsApp Chat CTA")}
            </p>
            <div className="mt-2 inline-flex max-w-full items-center gap-2 rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white">
              <MaterialIcon name="chat" className="text-[16px]" />
              <span className="truncate tabular-nums">{normalizedWhatsapp || draft.whatsapp || "—"}</span>
            </div>
            <p className="mt-1.5 truncate font-mono text-[11px] text-white/60">
              {whatsappIntl ? `https://wa.me/${whatsappIntl}` : tx("Enter a valid 01XXXXXXXXX number")}
            </p>
          </div>

          <div className="rounded-xl bg-white/[0.08] p-3 ring-1 ring-white/12">
            <p className="text-[10px] font-semibold tracking-wider text-white/60 uppercase">
              {tx("Support Email Link")}
            </p>
            <div className="mt-2 inline-flex max-w-full items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/20">
              <MaterialIcon name="mail" className="text-[16px] text-emerald-300" />
              <span className="truncate">{emailTrimmed || "—"}</span>
            </div>
            <p className="mt-1.5 truncate font-mono text-[11px] text-white/60">
              {emailValid ? `mailto:${emailTrimmed}` : tx("Enter a valid email address")}
            </p>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-1.5 border-t border-white/10 pt-3">
          {SYNCED_TOUCHPOINTS.map((item) => (
            <span
              key={item.label}
              className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white/80"
            >
              <MaterialIcon name={item.icon} className="text-[13px] text-emerald-300" />
              {tx(item.label)}
            </span>
          ))}
        </div>
      </section>

      <form onSubmit={onSubmit} className="grid min-w-0 gap-4 sm:gap-5" aria-busy={busy} noValidate>
        <Card
          title={tx("Contact channels")}
          icon="contact_phone"
          hint={tx("Bangladesh mobile numbers accept 01XXXXXXXXX or +880 format and are normalized automatically.")}
          badge={
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
                !problem
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                  : "bg-amber-50 text-amber-800 ring-1 ring-amber-600/20",
              )}
            >
              <MaterialIcon name={!problem ? "check_circle" : "warning"} className="text-[14px]" />
              {!problem ? tx("Ready to publish") : tx("Check fields")}
            </span>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0 rounded-2xl bg-neutral-50/70 p-3.5 ring-1 ring-neutral-200/80 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor={`${id}-phone`}>{tx("Phone number")}</FieldLabel>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                    normalizedPhone
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-800",
                  )}
                >
                  {normalizedPhone ? tx("Valid") : tx("Required")}
                </span>
              </div>
              <input
                id={`${id}-phone`}
                name="phone"
                className={adminFieldClass}
                inputMode="tel"
                autoComplete="off"
                value={draft.phone}
                onChange={(e) => change({ phone: e.target.value })}
                placeholder="01580569129"
                maxLength={20}
              />
              <p className="mt-1.5 text-xs text-neutral-500">
                {tx("Used for the call links (")}<code className="text-[11px]">{tx("tel:")}</code>{tx(") and the top header hotline.")}
              </p>
            </div>

            <div className="min-w-0 rounded-2xl bg-neutral-50/70 p-3.5 ring-1 ring-neutral-200/80 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FieldLabel htmlFor={`${id}-whatsapp`}>{tx("WhatsApp number")}</FieldLabel>
                <div className="flex items-center gap-1.5">
                  {draft.phone.trim() && draft.phone.trim() !== draft.whatsapp.trim() ? (
                    <button
                      type="button"
                      onClick={() => change({ whatsapp: draft.phone })}
                      className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-primary ring-1 ring-primary/25 transition-colors hover:bg-primary/5"
                    >
                      {tx("Same as phone")}
                    </button>
                  ) : null}
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      normalizedWhatsapp
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-800",
                    )}
                  >
                    {normalizedWhatsapp ? tx("Valid") : tx("Required")}
                  </span>
                </div>
              </div>
              <input
                id={`${id}-whatsapp`}
                name="whatsapp"
                className={adminFieldClass}
                inputMode="tel"
                autoComplete="off"
                value={draft.whatsapp}
                onChange={(e) => change({ whatsapp: e.target.value })}
                placeholder="01580569129"
                maxLength={20}
              />
              <p className="mt-1.5 text-xs text-neutral-500">
                {tx("Used for every WhatsApp button. Bangladesh mobile such as 01580569129 (+880 and spaces are fine).")}
              </p>
            </div>

            <div className="min-w-0 rounded-2xl bg-neutral-50/70 p-3.5 ring-1 ring-neutral-200/80 sm:col-span-2 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor={`${id}-email`}>{tx("Support email")}</FieldLabel>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                    emailValid
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-800",
                  )}
                >
                  {emailValid ? tx("Valid") : tx("Required")}
                </span>
              </div>
              <input
                id={`${id}-email`}
                name="email"
                type="email"
                className={adminFieldClass}
                autoComplete="off"
                value={draft.email}
                onChange={(e) => change({ email: e.target.value })}
                placeholder={tx("implesiamart@gmail.com")}
                maxLength={254}
              />
              <p className="mt-1.5 text-xs text-neutral-500">
                {tx("Used for all")} <code className="text-[11px]">{tx("mailto:")}</code> {tx("support links across footer, contact, and policy pages.")}
              </p>
            </div>
          </div>
        </Card>

        {/* Related management shortcuts */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/admin/pages/contact"
            className="group flex items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-neutral-200/90 transition-all hover:bg-neutral-50/70 hover:ring-primary/30"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <MaterialIcon name="contact_page" className="text-[20px]" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-neutral-950">{tx("Contact Us page content")}</p>
                <p className="truncate text-xs text-neutral-500">
                  {tx("Edit hero, inquiry form copy, map &amp; social links")}
                </p>
              </div>
            </div>
            <MaterialIcon
              name="arrow_forward"
              className="shrink-0 text-[18px] text-neutral-400 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
            />
          </Link>

          <Link
            href="/admin/site/footer"
            className="group flex items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-neutral-200/90 transition-all hover:bg-neutral-50/70 hover:ring-primary/30"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <MaterialIcon name="view_agenda" className="text-[20px]" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-neutral-950">{tx("Footer visibility toggles")}</p>
                <p className="truncate text-xs text-neutral-500">
                  {tx("Choose whether phone, email &amp; WhatsApp CTA appear")}
                </p>
              </div>
            </div>
            <MaterialIcon
              name="arrow_forward"
              className="shrink-0 text-[18px] text-neutral-400 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
            />
          </Link>
        </div>

        <div className="sticky bottom-2 z-20 flex flex-col gap-3 rounded-2xl bg-white/95 p-3.5 shadow-lg shadow-neutral-950/5 ring-1 ring-neutral-200/90 backdrop-blur-md sm:bottom-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
          <div className="min-w-0 flex-1 text-sm" aria-live="polite">
            {error ? (
              <p role="alert" className="flex items-center gap-1.5 font-medium text-red-700">
                <MaterialIcon name="error" className="shrink-0 text-[18px]" />
                <span>{error}</span>
              </p>
            ) : notice ? (
              <p role="status" className="flex items-center gap-1.5 font-medium text-emerald-800">
                <MaterialIcon name="check_circle" className="shrink-0 text-[18px]" />
                <span>{notice}</span>
              </p>
            ) : dirty && problem ? (
              <p className="flex items-center gap-1.5 font-medium text-amber-800">
                <MaterialIcon name="warning" className="shrink-0 text-[18px]" />
                <span>{problem}</span>
              </p>
            ) : dirty ? (
              <p className="flex items-center gap-2 text-neutral-700">
                <span className="size-2 shrink-0 rounded-full bg-amber-500" aria-hidden />
                <span>{tx("You have unsaved changes.")}</span>
              </p>
            ) : (
              <p className="flex items-center gap-2 text-neutral-500">
                <span className="size-2 shrink-0 rounded-full bg-emerald-500" aria-hidden />
                <span>{tx("All contact settings are saved.")}</span>
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:flex sm:shrink-0 sm:items-center">
            {dirty ? (
              <button
                type="button"
                className={cn(adminButtonClass.secondary, "w-full justify-center sm:w-auto")}
                disabled={busy}
                onClick={() => {
                  setDraft(toDraft(saved));
                  setError("");
                  setNotice("");
                }}
              >
                {tx("Discard")}
              </button>
            ) : null}
            <button
              type="submit"
              className={cn(adminButtonClass.primary, "w-full justify-center sm:w-auto")}
              disabled={!dirty || busy}
            >
              {busy ? tx("Saving…") : tx("Save contact settings")}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
