"use client";

import { useState } from "react";
import { Loader2, Search, ShieldCheck } from "lucide-react";

import { useI18n } from "@/lib/i18n/provider";
import { MartApiError } from "@/lib/mart-api/products";
import {
  listPublicStoreWarrantyClaims,
  type PublicWarrantyClaim,
} from "@/lib/mart-api/warranty";

import { useStoreCart } from "../../_components/store-cart-context";

export function StoreWarrantyClaimView({
  initialOrder = "",
  initialToken = "",
}: {
  initialOrder?: string;
  initialToken?: string;
}) {
  const { locale, tx } = useI18n();
  const { store } = useStoreCart();
  const [orderNumber, setOrderNumber] = useState(initialOrder);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [claims, setClaims] = useState<PublicWarrantyClaim[] | null>(null);

  async function handleCheck(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload = initialToken
        ? { token: initialToken }
        : {
            order_number: orderNumber.trim().toUpperCase(),
            phone: phone.replace(/\D/g, ""),
          };
      const rows = await listPublicStoreWarrantyClaims(store.slug, payload);
      setClaims(rows);
    } catch (err: unknown) {
      setClaims(null);
      setError(
        err instanceof MartApiError
          ? err.message
          : tx("Order not found. Please check your order number and phone number."),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8">
        <div className="flex items-center gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
            style={{ backgroundColor: "var(--ds-primary)" }}
          >
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-black text-slate-950">
              {tx("Warranty Claim & Status")}
            </h1>
            <p className="text-xs text-slate-500">
              {tx("Check the warranty claim status for your delivered order.")}
            </p>
          </div>
        </div>

        <form onSubmit={handleCheck} className="mt-6 grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            required={!initialToken}
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder={tx("Order Number (e.g. IM-...)")}
            className="h-11 rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-slate-900"
          />
          <input
            type="tel"
            required={!initialToken}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={tx("Mobile Number (01XXXXXXXXX)")}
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
            {tx("Check Status")}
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

        {claims !== null && (
          <div className="mt-6 space-y-3 border-t border-slate-200 pt-6">
            {claims.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                {tx("No warranty claim has been submitted for this order yet.")}
              </p>
            ) : (
              claims.map((claim) => (
                <div
                  key={claim.claim_number}
                  className="rounded-2xl border border-slate-200 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-sm font-black text-slate-900">
                        {claim.claim_number}
                      </p>
                      <p className="text-xs text-slate-600">
                        {claim.product_title} · {tx("Quantity")}: {claim.quantity}
                      </p>
                    </div>
                    <span
                      className="rounded-full px-3 py-1 text-xs font-bold text-white"
                      style={{ backgroundColor: "var(--ds-primary)" }}
                    >
                      {locale === "bn" ? claim.status_label_bn : (claim.status_label_en || claim.status)}
                    </span>
                  </div>
                  {claim.rejection_reason ? (
                    <p className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                      {tx("Reason")}: {claim.rejection_reason}
                    </p>
                  ) : null}
                  <p className="mt-2 text-[11px] text-slate-400">
                    {tx("Submitted")}: {claim.created_at_dhaka} · {tx("Updated")}: {claim.updated_at_dhaka}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
