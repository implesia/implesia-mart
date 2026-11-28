"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  MessageCircle,
  PackageSearch,
  Search,
  Truck,
} from "lucide-react";

import { lookupPublicOrder, type PublicOrder } from "@/lib/mart-api/orders";
import { MartApiError } from "@/lib/mart-api/products";

import { useStoreCart } from "../../_components/store-cart-context";
import { buildWhatsAppHref } from "../../_components/store-chrome";

const STEPS = [
  { id: "new", label: "Order Received" },
  { id: "confirmed", label: "Confirmed" },
  { id: "packed", label: "Packed" },
  { id: "shipped", label: "Shipped" },
  { id: "delivered", label: "Delivered" },
] as const;

export function StoreOrderStatusView({
  initialOrder = "",
}: {
  initialOrder?: string;
}) {
  const { store } = useStoreCart();
  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<PublicOrder | null>(null);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const num = orderNumber.replace(/\s+/g, "").toUpperCase();
    const digits = phone.replace(/\D/g, "");
    if (!num || digits.length < 10) {
      setError("Please enter both your Order Number and your 11-digit mobile number.");
      return;
    }

    setLoading(true);
    try {
      const order = await lookupPublicOrder({ phone: digits, number: num });
      setResult(order);
    } catch (err: unknown) {
      setResult(null);
      setError(
        err instanceof MartApiError
          ? err.message
          : "Order not found. Please check your Order Number and phone number.",
      );
    } finally {
      setLoading(false);
    }
  }

  const activeIdx = result
    ? STEPS.findIndex((s) => s.id === result.status)
    : -1;
  const whatsappSupport = result
    ? buildWhatsAppHref(
        store.brand_config.whatsapp || store.brand_config.phone,
        `Hi ${store.brand_config.shop_name || store.slug}, I need an update on Order ${result.number}.`,
      )
    : null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-center gap-3">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-white"
            style={{ backgroundColor: "var(--ds-primary)" }}
          >
            <PackageSearch className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-black text-slate-950">Track Your Order</h1>
            <p className="text-xs text-slate-500">
              Enter your order number and the mobile number used at checkout.
            </p>
          </div>
        </div>

        <form onSubmit={handleLookup} className="mt-6 grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="Order Number (e.g. IMP-...)"
            className="h-11 rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
          />
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Mobile Number (01XXXXXXXXX)"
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
            Check Status
          </button>
        </form>

        {error && (
          <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            {error}
          </p>
        )}

        {result && (
          <div className="mt-8 space-y-6 border-t border-slate-200 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Order Number
                </p>
                <p className="font-mono text-lg font-black text-slate-950">
                  {result.number}
                </p>
              </div>
              <span
                className="rounded-full px-3.5 py-1 text-xs font-extrabold uppercase text-white"
                style={{ backgroundColor: "var(--ds-primary)" }}
              >
                {result.status}
              </span>
            </div>

            {activeIdx >= 0 && (
              <div className="grid grid-cols-5 gap-2">
                {STEPS.map((step, i) => {
                  const done = i <= activeIdx;
                  return (
                    <div key={step.id} className="text-center">
                      <div
                        className="mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold"
                        style={
                          done
                            ? {
                                backgroundColor: "var(--ds-primary)",
                                color: "var(--ds-btn-text)",
                              }
                            : {
                                backgroundColor: "#F1F5F9",
                                color: "#94A3B8",
                              }
                        }
                      >
                        {done ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
                      </div>
                      <p className="mt-1.5 text-[11px] font-semibold text-slate-700">
                        {step.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {result.trackingNumber && (
              <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-4 py-3 text-xs text-slate-700">
                <Truck className="h-4 w-4 shrink-0" style={{ color: "var(--ds-primary)" }} />
                <span>
                  Courier Tracking ID:{" "}
                  <strong className="font-mono text-slate-950">
                    {result.trackingNumber}
                  </strong>
                </span>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Items</span>
                <span className="font-semibold text-slate-900">
                  {result.items.length}
                </span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-slate-500">Total Payable</span>
                <span
                  className="font-black"
                  style={{ color: "var(--ds-primary)" }}
                >
                  ৳{result.total.toLocaleString()}
                </span>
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
                Need help? Message us on WhatsApp
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
