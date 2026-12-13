"use client";

import { StoreLink as Link } from "@/lib/dropshipper-storefront/preview-context";
import { useState } from "react";
import { Loader2, Mail, MapPin, MessageCircle, Phone, Send } from "lucide-react";

import { useI18n } from "@/lib/i18n/provider";
import { parseApiErrorBody } from "@/lib/mart-api/parse-api-error";
import type { PublicStorefront } from "@/lib/mart-api/public-stores";
import { buildWhatsAppHref } from "../../_components/store-chrome";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_MART_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

export function StoreContactView({ store }: { store: PublicStorefront }) {
  const { locale, tx } = useI18n();
  const brand = store.brand_config;
  const shopName = brand.shop_name || store.slug;
  const waHref = buildWhatsAppHref(
    brand.whatsapp || brand.phone,
    locale === "bn"
      ? `আসসালামু আলাইকুম ${shopName}, আমার একটি প্রশ্ন আছে।`
      : `Hello ${shopName}, I have a question.`,
  );

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [sentMsg, setSentMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSentMsg("");
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/public/stores/${encodeURIComponent(store.slug)}/contact`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          cache: "no-store",
          body: JSON.stringify({
            sender_name: name.trim(),
            sender_phone: phone.trim(),
            sender_email: email.trim(),
            message: message.trim(),
          }),
        },
      );
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        const parsed = parseApiErrorBody(
          data,
          tx("Could not send your message. Please try again."),
          locale,
        );
        throw new Error(parsed.message);
      }
      setSentMsg(tx("Your message has been sent successfully. We will get back to you soon."));
      setName("");
      setPhone("");
      setEmail("");
      setMessage("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : tx("Could not send your message. Please try again."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link
        href={`/s/${store.slug}`}
        className="text-xs font-bold hover:underline"
        style={{ color: "var(--ds-primary)" }}
      >
        ← {tx("Back to")} {shopName}
      </Link>

      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <h1 className="text-2xl font-black tracking-tight text-slate-950">
            {tx("Contact Us")}
          </h1>
          <p className="text-xs text-slate-500">
            {tx("Reach out to us for any questions about products or your orders.")}
          </p>

          <div className="space-y-3 pt-2 text-sm text-slate-700">
            {brand.phone ? (
              <a
                href={`tel:${brand.phone}`}
                className="flex items-center gap-2.5 font-semibold hover:underline"
              >
                <Phone className="h-4 w-4" style={{ color: "var(--ds-primary)" }} />
                {brand.phone}
              </a>
            ) : null}
            {brand.email ? (
              <a
                href={`mailto:${brand.email}`}
                className="flex items-center gap-2.5 font-semibold hover:underline"
              >
                <Mail className="h-4 w-4" style={{ color: "var(--ds-primary)" }} />
                {brand.email}
              </a>
            ) : null}
            {brand.address ? (
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--ds-primary)" }} />
                <span>{brand.address}</span>
              </p>
            ) : null}
          </div>

          {waHref ? (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-600"
            >
              <MessageCircle className="h-4 w-4" />
              {tx("Message on WhatsApp")}
            </a>
          ) : null}
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <h2 className="text-base font-extrabold text-slate-950">
            {tx("Send a Direct Message")}
          </h2>
          <input
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={tx("Your Name *")}
            className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={tx("Mobile Number (01XXXXXXXXX)")}
            className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={tx("Email (Optional)")}
            className="h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
          />
          <textarea
            required
            minLength={5}
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={tx("Write your message *")}
            className="w-full rounded-xl border border-slate-300 p-3.5 text-sm outline-none focus:border-slate-900"
          />

          {error ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </p>
          ) : null}
          {sentMsg ? (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
              {sentMsg}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold shadow-xs transition hover:opacity-95 disabled:opacity-50"
            style={{
              backgroundColor: "var(--ds-btn)",
              color: "var(--ds-btn-text)",
            }}
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {tx("Send Message")}
          </button>
        </form>
      </div>
    </div>
  );
}
