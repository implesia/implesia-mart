"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  calculateDropshipProfit,
  validateSellingPrice,
} from "@/lib/dropshipper/helpers";
import {
  checkDropshipBuyerFraud,
  createDropshipOrder,
  getDropshipperCatalog,
  quoteDropshipOrder,
  type DropshipOrderQuote,
  type DropshipperCatalogProduct,
  type DropshipperFraudCheckResult,
} from "@/lib/mart-api/dropshipper";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { useDropshipperPortal } from "../../_components/dropshipper-shell";

const BD_DISTRICTS = [
  "Dhaka",
  "Chattogram",
  "Gazipur",
  "Narayanganj",
  "Sylhet",
  "Rajshahi",
  "Khulna",
  "Barishal",
  "Rangpur",
  "Mymensingh",
  "Cumilla",
  "Bogura",
  "Jashore",
  "Cox's Bazar",
  "Tangail",
  "Faridpur",
  "Narsingdi",
  "Savar",
];

type DraftLine = {
  key: string;
  product: DropshipperCatalogProduct;
  variantId: string | null;
  quantity: number;
  sellingPrice: number;
};

function QuickOrderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectId = searchParams.get("product");
  const { settings } = useDropshipperPortal();

  const [catalog, setCatalog] = useState<DropshipperCatalogProduct[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [pickerId, setPickerId] = useState("");

  // Delivery form
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("Dhaka");
  const [area, setArea] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");

  // Fraud check
  const [fraudLoading, setFraudLoading] = useState(false);
  const [fraud, setFraud] = useState<DropshipperFraudCheckResult | null>(null);

  // Server quote & submit
  const [quote, setQuote] = useState<DropshipOrderQuote | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [idemKey] = useState(() => `ds-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoadingCatalog(true);
      try {
        const res = await getDropshipperCatalog({ page: 1, pageSize: 60 });
        if (!active) return;
        setCatalog(res.items);
        if (preselectId) {
          const found = res.items.find((p) => p.id === preselectId);
          if (found) {
            const firstVariant = found.hasVariants
              ? found.variants.find((v) => v.isActive) ?? null
              : null;
            setLines([
              {
                key: `${found.id}-${Date.now()}`,
                product: found,
                variantId: firstVariant?.id ?? null,
                quantity: 1,
                sellingPrice: Math.max(
                  firstVariant?.suggestedRetailPrice ?? found.suggestedRetailPrice,
                  found.minSellPrice ?? 0,
                  firstVariant?.dropshipPrice ?? found.dropshipPrice,
                ),
              },
            ]);
          }
        }
      } catch {
        /* ignore */
      } finally {
        if (active) setLoadingCatalog(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [preselectId]);

  function addProduct(productId: string) {
    const product = catalog.find((p) => p.id === productId);
    if (!product) return;
    const firstVariant = product.hasVariants
      ? product.variants.find((v) => v.isActive) ?? null
      : null;
    const wholesale = firstVariant?.dropshipPrice ?? product.dropshipPrice;
    const defaultSell = Math.max(
      firstVariant?.suggestedRetailPrice ?? product.suggestedRetailPrice,
      product.minSellPrice ?? 0,
      wholesale,
    );
    setLines((prev) => [
      ...prev,
      {
        key: `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        product,
        variantId: firstVariant?.id ?? null,
        quantity: 1,
        sellingPrice: defaultSell,
      },
    ]);
    setPickerId("");
  }

  const lineValidations = useMemo(
    () =>
      lines.map((line) => {
        const variant = line.variantId
          ? line.product.variants.find((v) => v.id === line.variantId)
          : null;
        const wholesalePrice = variant?.dropshipPrice ?? line.product.dropshipPrice;
        return {
          key: line.key,
          wholesalePrice,
          check: validateSellingPrice({
            sellingPrice: line.sellingPrice,
            wholesalePrice,
            minSellPrice: line.product.minSellPrice,
            maxSellPrice: line.product.maxSellPrice,
          }),
        };
      }),
    [lines],
  );

  const allLinesValid =
    lines.length > 0 && lineValidations.every((v) => v.check.valid);

  const liveEstimate = useMemo(
    () =>
      calculateDropshipProfit({
        lines: lines.map((line, i) => ({
          wholesalePrice: lineValidations[i]?.wholesalePrice ?? line.product.dropshipPrice,
          sellingPrice: line.sellingPrice,
          quantity: line.quantity,
        })),
        shipping: quote?.shipping ?? (district === "Dhaka" ? 70 : 130),
        platformFeePercent: settings.platformFeePercent,
        packagingFeeFlat: settings.packagingFeeFlat,
      }),
    [district, lineValidations, lines, quote?.shipping, settings.packagingFeeFlat, settings.platformFeePercent],
  );

  // Live server quote whenever lines / district / area change
  useEffect(() => {
    if (!allLinesValid || !district.trim()) return;
    let active = true;
    const timer = setTimeout(() => {
      setQuoteError("");
      void quoteDropshipOrder({
        items: lines.map((l) => ({
          productId: l.product.id,
          variantId: l.variantId,
          quantity: l.quantity,
          sellingPrice: l.sellingPrice,
        })),
        district,
        area,
      })
        .then((q) => {
          if (active) setQuote(q);
        })
        .catch((err) => {
          if (active) {
            setQuote(null);
            setQuoteError(err instanceof Error ? err.message : "Could not calculate quote.");
          }
        });
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [allLinesValid, area, district, lines]);

  const activeQuote = allLinesValid && district.trim() ? quote : null;

  async function runFraudCheck() {
    if (phone.trim().length < 11) return;
    setFraudLoading(true);
    try {
      const res = await checkDropshipBuyerFraud(phone.trim(), true);
      setFraud(res);
    } catch {
      setFraud(null);
    } finally {
      setFraudLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!allLinesValid) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const created = await createDropshipOrder(
        {
          items: lines.map((l) => ({
            productId: l.product.id,
            variantId: l.variantId,
            quantity: l.quantity,
            sellingPrice: l.sellingPrice,
          })),
          district,
          area,
          customerName: customerName.trim(),
          phone: phone.trim(),
          address: address.trim(),
          note: note.trim(),
        },
        idemKey,
      );
      router.push(`/dropshipper/orders?created=${encodeURIComponent(created.number)}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to place order.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Quick Order Placement</h1>
        <p className="text-xs text-slate-500">
          Select wholesale products, set your own selling price, verify buyer risk via Steadfast,
          and dispatch under your white-label brand.
        </p>
      </div>

      {submitError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {submitError}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="grid gap-5 lg:grid-cols-3">
        {/* Left 2 Columns: Items + Delivery */}
        <div className="space-y-5 lg:col-span-2">
          {/* Product Picker */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">1. Order Items &amp; Selling Price</h2>
              <div className="flex items-center gap-2">
                <select
                  value={pickerId}
                  onChange={(e) => {
                    setPickerId(e.target.value);
                    if (e.target.value) addProduct(e.target.value);
                  }}
                  disabled={loadingCatalog}
                  className="max-w-xs rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">
                    {loadingCatalog ? "Loading catalog..." : "+ Add product from catalog"}
                  </option>
                  {catalog.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} (Wholesale ৳{p.dropshipPrice})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {lines.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                Select one or more products above to start building your white-label order.
              </div>
            ) : (
              <div className="space-y-3">
                {lines.map((line, idx) => {
                  const val = lineValidations[idx];
                  const lineProfit =
                    (line.sellingPrice - (val?.wholesalePrice ?? line.product.dropshipPrice)) *
                    line.quantity;
                  return (
                    <div
                      key={line.key}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {line.product.title}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Wholesale: {formatTaka(val?.wholesalePrice ?? line.product.dropshipPrice)}
                            {line.product.minSellPrice != null
                              ? ` · Min: ${formatTaka(line.product.minSellPrice)}`
                              : ""}
                            {line.product.maxSellPrice != null
                              ? ` · Max: ${formatTaka(line.product.maxSellPrice)}`
                              : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setLines((prev) => prev.filter((x) => x.key !== line.key))
                          }
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <MaterialIcon name="delete" className="text-[18px]" />
                        </button>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-3">
                        {line.product.hasVariants ? (
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                              Variant
                            </label>
                            <select
                              value={line.variantId ?? ""}
                              onChange={(e) => {
                                const vid = e.target.value || null;
                                setLines((prev) =>
                                  prev.map((x) =>
                                    x.key === line.key ? { ...x, variantId: vid } : x,
                                  ),
                                );
                              }}
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            >
                              {line.product.variants
                                .filter((v) => v.isActive)
                                .map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.label || v.sku} (৳{v.dropshipPrice})
                                  </option>
                                ))}
                            </select>
                          </div>
                        ) : null}

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Quantity
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={line.quantity}
                            onChange={(e) => {
                              const qty = Math.max(1, Number(e.target.value) || 1);
                              setLines((prev) =>
                                prev.map((x) =>
                                  x.key === line.key ? { ...x, quantity: qty } : x,
                                ),
                              );
                            }}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            Your Selling Price (BDT)
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={line.sellingPrice}
                            onChange={(e) => {
                              const price = Number(e.target.value) || 0;
                              setLines((prev) =>
                                prev.map((x) =>
                                  x.key === line.key ? { ...x, sellingPrice: price } : x,
                                ),
                              );
                            }}
                            className={cn(
                              "w-full rounded-lg border bg-white px-2.5 py-1.5 text-xs font-semibold",
                              val?.check.valid
                                ? "border-slate-300 text-slate-900"
                                : "border-rose-400 text-rose-700",
                            )}
                          />
                        </div>
                      </div>

                      {!val?.check.valid && val?.check.error ? (
                        <p className="text-[11px] font-semibold text-rose-600">{val.check.error}</p>
                      ) : (
                        <p className="text-[11px] font-semibold text-emerald-700">
                          Line Margin: +{formatTaka(lineProfit)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Customer Delivery Form + Fraud Check */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900">2. Customer Delivery Details</h2>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder="Buyer full name"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Customer Phone *
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="tel"
                    required
                    minLength={11}
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setFraud(null);
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    placeholder="01XXXXXXXXX"
                  />
                  <button
                    type="button"
                    disabled={fraudLoading || phone.trim().length < 11}
                    onClick={() => void runFraudCheck()}
                    className="shrink-0 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-40"
                    title="Run Steadfast Fraud Check"
                  >
                    {fraudLoading ? "..." : "Fraud Check"}
                  </button>
                </div>
                {fraud ? (
                  <div
                    className={cn(
                      "mt-1.5 flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold",
                      fraud.riskLevel === "high"
                        ? "border-rose-200 bg-rose-50 text-rose-700"
                        : fraud.riskLevel === "medium"
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : fraud.riskLevel === "low"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 bg-slate-50 text-slate-600",
                    )}
                  >
                    <span className="uppercase">Risk: {fraud.riskLevel}</span>
                    <span>
                      {fraud.delivered}/{fraud.totalParcels} delivered · {fraud.cancelled} returned
                    </span>
                  </div>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  District *
                </label>
                <input
                  list="bd-districts"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder="Select or type district"
                />
                <datalist id="bd-districts">
                  {BD_DISTRICTS.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Thana / Area
                </label>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder="e.g. Dhanmondi, Mirpur, Savar"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Full Delivery Address *
                </label>
                <textarea
                  rows={2}
                  required
                  minLength={4}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder="House, Road, Block, Landmark"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Delivery Note (Optional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder="e.g. Call customer before delivery"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Live Profit & Quote Summary */}
        <div className="space-y-4">
          <section className="sticky top-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-slate-900">Live Profit Calculator</h2>

            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Customer Subtotal</dt>
                <dd className="font-semibold tabular-nums text-slate-900">
                  {formatTaka(quote?.customerSubtotal ?? liveEstimate.customerSubtotal)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">
                  Weight-Based Delivery
                  {quote ? ` (${quote.totalWeightGrams}g)` : ""}
                </dt>
                <dd className="font-semibold tabular-nums text-slate-900">
                  {formatTaka(quote?.shipping ?? liveEstimate.customerTotal - liveEstimate.customerSubtotal)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2 text-sm">
                <dt className="font-bold text-slate-900">Customer COD Total</dt>
                <dd className="font-extrabold tabular-nums text-slate-900">
                  {formatTaka(quote?.customerTotal ?? liveEstimate.customerTotal)}
                </dd>
              </div>
              <div className="flex justify-between pt-2 text-slate-500">
                <dt>Wholesale Cost</dt>
                <dd className="tabular-nums">
                  −{formatTaka(quote?.wholesaleTotal ?? liveEstimate.wholesaleTotal)}
                </dd>
              </div>
              {(quote?.platformFee ?? liveEstimate.platformFee) > 0 ? (
                <div className="flex justify-between text-slate-500">
                  <dt>Platform &amp; Packaging Fee</dt>
                  <dd className="tabular-nums">
                    −{formatTaka(quote?.platformFee ?? liveEstimate.platformFee)}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm">
                <dt className="font-bold text-emerald-900">Your Net Profit</dt>
                <dd className="font-extrabold tabular-nums text-emerald-700">
                  +{formatTaka(quote?.profitAmount ?? liveEstimate.netProfit)}
                </dd>
              </div>
            </dl>

            {quoteError ? (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{quoteError}</p>
            ) : null}

            {activeQuote && !activeQuote.canPlaceOrder && activeQuote.blockedReason ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {activeQuote.blockedReason}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={
                submitting ||
                !allLinesValid ||
                (activeQuote !== null && !activeQuote.canPlaceOrder)
              }
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? "Placing Order..." : "Place White-Label Order"}
            </button>
          </section>
        </div>
      </form>
    </div>
  );
}

export default function DropshipperQuickOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-500">Loading Quick Order...</div>
      }
    >
      <QuickOrderContent />
    </Suspense>
  );
}
