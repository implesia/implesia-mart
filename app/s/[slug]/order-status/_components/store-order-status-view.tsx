"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  MessageCircle,
  PackageSearch,
  Search,
  Truck,
  XCircle,
} from "lucide-react";

import {
  lookupPublicStoreOrderTracking,
  type PublicStoreOrderTrackingResponse,
} from "@/lib/mart-api/public-stores";
import { MartApiError } from "@/lib/mart-api/products";

import { useStoreCart } from "../../_components/store-cart-context";
import { buildWhatsAppHref } from "../../_components/store-chrome";

export function StoreOrderStatusView({
  initialOrder = "",
  initialToken = "",
}: {
  initialOrder?: string;
  initialToken?: string;
}) {
  const { store } = useStoreCart();
  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(Boolean(initialToken));
  const [error, setError] = useState("");
  const [result, setResult] = useState<PublicStoreOrderTrackingResponse | null>(
    null,
  );

  useEffect(() => {
    if (!initialToken) return;
    let active = true;
    async function loadByToken() {
      setLoading(true);
      setError("");
      try {
        const res = await lookupPublicStoreOrderTracking(store.slug, {
          token: initialToken,
        });
        if (active) {
          setResult(res);
          setOrderNumber(res.order_number);
        }
      } catch (err: unknown) {
        if (active) {
          setResult(null);
          setError(
            err instanceof MartApiError
              ? err.message
              : "অর্ডারটি খুঁজে পাওয়া যায়নি। অর্ডার নম্বর এবং ফোন নম্বর দিয়ে চেষ্টা করুন।",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadByToken();
    return () => {
      active = false;
    };
  }, [initialToken, store.slug]);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const num = orderNumber.replace(/\s+/g, "").toUpperCase();
    const digits = phone.replace(/\D/g, "");
    if (!num || digits.length < 10) {
      setError("অর্ডার নম্বর এবং ১১ সংখ্যার মোবাইল নম্বর সঠিকভাবে লিখুন।");
      return;
    }

    setLoading(true);
    try {
      const order = await lookupPublicStoreOrderTracking(store.slug, {
        order_number: num,
        phone: digits,
      });
      setResult(order);
    } catch (err: unknown) {
      setResult(null);
      setError(
        err instanceof MartApiError
          ? err.message
          : "অর্ডারটি খুঁজে পাওয়া যায়নি। অর্ডার নম্বর এবং ফোন নম্বর সঠিকভাবে দিন।",
      );
    } finally {
      setLoading(false);
    }
  }

  const whatsappSupport = result
    ? buildWhatsAppHref(
        store.brand_config.whatsapp ||
          store.brand_config.phone ||
          result.shop_phone,
        `আসসালামু আলাইকুম ${result.shop_name}, আমার অর্ডার #${result.order_number} সম্পর্কে জানতে চাই।`,
      )
    : null;

  const isTerminalBad =
    result?.status_key === "cancelled" || result?.status_key === "returned";

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8">
        <div className="flex items-center gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
            style={{ backgroundColor: "var(--ds-primary)" }}
          >
            <PackageSearch className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-black text-slate-950">
              অর্ডার ট্র্যাক করুন
            </h1>
            <p className="text-xs text-slate-500">
              আপনার অর্ডার নম্বর এবং অর্ডারে ব্যবহৃত মোবাইল নম্বর দিয়ে লাইভ আপডেট দেখুন।
            </p>
          </div>
        </div>

        <form onSubmit={handleLookup} className="mt-6 grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="অর্ডার নম্বর (যেমন: IM-...)"
            className="h-11 rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
          />
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="মোবাইল নম্বর (01XXXXXXXXX)"
            className="h-11 rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold shadow-xs transition hover:opacity-95 disabled:opacity-50"
            style={{
              backgroundColor: "var(--ds-btn)",
              color: "var(--ds-btn-text)",
            }}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            স্ট্যাটাস দেখুন
          </button>
        </form>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
          >
            {error}
          </p>
        )}

        {result && (
          <div className="mt-8 space-y-6 border-t border-slate-200 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  অর্ডার নম্বর
                </p>
                <p className="font-mono text-lg font-black text-slate-950">
                  {result.order_number}
                </p>
                {result.placed_at_dhaka ? (
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                    <Clock className="h-3 w-3" />
                    {result.placed_at_dhaka} (Dhaka)
                  </p>
                ) : null}
              </div>
              <span
                className="rounded-full px-3.5 py-1.5 text-xs font-extrabold text-white"
                style={{
                  backgroundColor: isTerminalBad
                    ? "#e11d48"
                    : "var(--ds-primary)",
                }}
              >
                {result.status_label_bn}
              </span>
            </div>

            {/* Bangla + English Status Timeline */}
            <ol className="space-y-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              {result.timeline.map((step, idx) => {
                const isBadStep =
                  step.key === "cancelled" || step.key === "returned";
                return (
                  <li key={step.key} className="flex items-start gap-3">
                    <div
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                      style={
                        step.completed
                          ? {
                              backgroundColor: isBadStep
                                ? "#e11d48"
                                : "var(--ds-primary)",
                              color: "var(--ds-btn-text)",
                            }
                          : {
                              backgroundColor: "#E2E8F0",
                              color: "#64748B",
                            }
                      }
                    >
                      {isBadStep ? (
                        <XCircle className="h-4 w-4" />
                      ) : step.completed ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        idx + 1
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p
                          className={
                            step.current
                              ? "text-sm font-extrabold text-slate-950"
                              : step.completed
                                ? "text-sm font-semibold text-slate-800"
                                : "text-sm font-medium text-slate-400"
                          }
                        >
                          {step.label_bn}{" "}
                          <span className="text-[11px] font-normal text-slate-400">
                            ({step.label_en})
                          </span>
                        </p>
                        {step.timestamp_dhaka ? (
                          <span className="text-[11px] font-medium text-slate-500">
                            {step.timestamp_dhaka}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* Courier & Delivery Summary */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-2.5 rounded-2xl bg-slate-50 px-4 py-3 text-xs text-slate-700">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: "var(--ds-primary)" }}
                />
                <div>
                  <p className="font-semibold text-slate-500">ডেলিভারি এলাকা</p>
                  <p className="font-bold text-slate-900">
                    {result.delivery_summary}
                  </p>
                </div>
              </div>
              {result.courier_name || result.tracking_code ? (
                <div className="flex items-start gap-2.5 rounded-2xl bg-slate-50 px-4 py-3 text-xs text-slate-700">
                  <Truck
                    className="mt-0.5 h-4 w-4 shrink-0"
                    style={{ color: "var(--ds-primary)" }}
                  />
                  <div>
                    <p className="font-semibold text-slate-500">কুরিয়ার তথ্য</p>
                    <p className="font-bold text-slate-900">
                      {result.courier_name || "Courier"}
                      {result.tracking_code ? (
                        <span className="ml-1.5 font-mono text-slate-700">
                          ({result.tracking_code})
                        </span>
                      ) : null}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Items & Totals */}
            <div className="rounded-2xl border border-slate-200 p-4 text-sm">
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                অর্ডারকৃত পণ্য ({result.items.length})
              </p>
              <ul className="divide-y divide-slate-100">
                {result.items.map((item, i) => (
                  <li
                    key={`${item.title}-${i}`}
                    className="flex items-center justify-between gap-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.variant_label ? `${item.variant_label} · ` : ""}
                        {item.quantity} × ৳{item.unit_price.toLocaleString()}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold tabular-nums text-slate-900">
                      ৳{item.line_total.toLocaleString()}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>সাবটোটাল</span>
                  <span className="tabular-nums">
                    ৳{result.subtotal.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>ডেলিভারি চার্জ</span>
                  <span className="tabular-nums">
                    ৳{result.shipping.toLocaleString()}
                  </span>
                </div>
                {result.discount > 0 ? (
                  <div className="flex justify-between text-emerald-700">
                    <span>ডিসকাউন্ট</span>
                    <span className="tabular-nums">
                      -৳{result.discount.toLocaleString()}
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between pt-1.5 text-sm font-black">
                  <span className="text-slate-900">সর্বমোট</span>
                  <span
                    className="tabular-nums"
                    style={{ color: "var(--ds-primary)" }}
                  >
                    ৳{result.total.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {whatsappSupport && (
              <a
                href={whatsappSupport}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-600"
              >
                <MessageCircle className="h-4 w-4" />
                সাহায্য প্রয়োজন? WhatsApp-এ মেসেজ দিন
              </a>
            )}

            {result.show_powered_by && (
              <p className="pt-2 text-center text-[11px] text-slate-400">
                Powered by Storefront Platform
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
