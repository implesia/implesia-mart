"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { calculateDropshipProfit, validateSellingPrice } from "@/lib/dropshipper/helpers";
import {
  checkDropshipBuyerFraud,
  getDropshipperCatalog,
  quoteDropshipOrder,
  type DropshipOrderQuote,
  type DropshipperCatalogProduct,
  type DropshipperFraudCheckResult,
} from "@/lib/mart-api/dropshipper";
import {
  createDropshipOfflineOrder,
  getIncompleteOrder,
  listExternalProducts,
  type ExternalProduct,
} from "@/lib/mart-api/dropshipper-hybrid";
import { MAX_DROPSHIPPER_CATALOG_PAGE_SIZE } from "@/lib/dropshipper/store-product-helpers";
import { mapIncompleteOrderToNewOrderPrefill } from "@/lib/dropshipper/ux-helpers";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";

import { OrderRiskBadge } from "@/components/orders/order-risk-badge";
import { useDropshipperPortal } from "../../_components/dropshipper-shell";
import { useI18n } from "@/lib/i18n/provider";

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

type DraftLine =
  | {
      key: string;
      sourceType: "implesia";
      product: DropshipperCatalogProduct;
      variantId: string | null;
      quantity: number;
      sellingPrice: number;
    }
  | {
      key: string;
      sourceType: "external";
      product: ExternalProduct;
      variantId: null;
      quantity: number;
      sellingPrice: number;
    };

function OfflineOrderContent() {
  const { tx } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectId = searchParams.get("product");
  const incompleteId = searchParams.get("incomplete_id");
  const { settings, subscription } = useDropshipperPortal();

  const [sourceTab, setSourceTab] = useState<"implesia" | "external">("implesia");
  const [catalog, setCatalog] = useState<DropshipperCatalogProduct[]>([]);
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogPages, setCatalogPages] = useState(1);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [searchingCatalog, setSearchingCatalog] = useState(false);
  const [loadingMoreCatalog, setLoadingMoreCatalog] = useState(false);
  const [externalProducts, setExternalProducts] = useState<ExternalProduct[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [pickerId, setPickerId] = useState("");
  const [sendToImplesiaNow, setSendToImplesiaNow] = useState(true);

  // Delivery form (supports prefill from Incomplete Checkout recovery)
  const [customerName, setCustomerName] = useState(searchParams.get("name") ?? "");
  const [phone, setPhone] = useState(searchParams.get("phone") ?? "");
  const [district, setDistrict] = useState(searchParams.get("district") || "Dhaka");
  const [area, setArea] = useState(searchParams.get("area") ?? "");
  const [address, setAddress] = useState(searchParams.get("address") ?? "");
  const [note, setNote] = useState("");
  const [shippingOverride, setShippingOverride] = useState("");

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
        const [catRes, extRes, incRes] = await Promise.allSettled([
          getDropshipperCatalog({ page: 1, pageSize: MAX_DROPSHIPPER_CATALOG_PAGE_SIZE }),
          listExternalProducts(),
          incompleteId ? getIncompleteOrder(incompleteId) : Promise.resolve(null),
        ]);
        if (!active) return;
        const catItems = catRes.status === "fulfilled" ? catRes.value.items : [];
        const extItems = extRes.status === "fulfilled" ? extRes.value : [];
        setCatalog(catItems);
        if (catRes.status === "fulfilled") {
          setCatalogPage(catRes.value.page);
          setCatalogPages(catRes.value.pages);
          setCatalogTotal(catRes.value.total);
        }
        setExternalProducts(extItems);

        const incRecord = incRes.status === "fulfilled" ? incRes.value : null;
        if (incRecord) {
          const prefill = mapIncompleteOrderToNewOrderPrefill(incRecord);
          if (prefill.customerName) setCustomerName((prev) => prev || prefill.customerName);
          if (prefill.phone) setPhone((prev) => prev || prefill.phone);
          if (prefill.district) setDistrict((prev) => prev || prefill.district);
          if (prefill.area) setArea((prev) => prev || prefill.area);
          if (prefill.address) setAddress((prev) => prev || prefill.address);

          const hydrated: DraftLine[] = [];
          for (const item of prefill.items) {
            if (item.sourceType === "external") {
              const foundExt = extItems.find((p) => p.id === item.productId);
              if (foundExt) {
                hydrated.push({
                  key: `${foundExt.id}-${Date.now()}-${hydrated.length}`,
                  sourceType: "external",
                  product: foundExt,
                  variantId: null,
                  quantity: item.quantity,
                  sellingPrice: item.unitPrice > 0 ? item.unitPrice : foundExt.price,
                });
              }
            } else {
              const foundCat = catItems.find((p) => p.id === item.productId);
              if (foundCat) {
                const chosenVariant = item.variantId
                  ? (foundCat.variants.find((v) => v.id === item.variantId) ?? null)
                  : foundCat.hasVariants
                    ? (foundCat.variants.find((v) => v.isActive) ?? null)
                    : null;
                hydrated.push({
                  key: `${foundCat.id}-${Date.now()}-${hydrated.length}`,
                  sourceType: "implesia",
                  product: foundCat,
                  variantId: chosenVariant?.id ?? null,
                  quantity: item.quantity,
                  sellingPrice:
                    item.unitPrice > 0
                      ? item.unitPrice
                      : Math.max(
                          foundCat.defaultSellingPrice ??
                            chosenVariant?.suggestedRetailPrice ??
                            foundCat.suggestedRetailPrice,
                          foundCat.minSellPrice ?? 0,
                          chosenVariant?.dropshipPrice ?? foundCat.dropshipPrice,
                        ),
                });
              }
            }
          }
          if (hydrated.length > 0) {
            setLines(hydrated);
            if (hydrated.every((l) => l.sourceType === "external")) {
              setSourceTab("external");
            }
          }
        } else if (preselectId) {
          const found = catItems.find((p) => p.id === preselectId);
          if (found) {
            const firstVariant = found.hasVariants
              ? (found.variants.find((v) => v.isActive) ?? null)
              : null;
            setLines([
              {
                key: `${found.id}-${Date.now()}`,
                sourceType: "implesia",
                product: found,
                variantId: firstVariant?.id ?? null,
                quantity: 1,
                sellingPrice: Math.max(
                  found.defaultSellingPrice ??
                    firstVariant?.suggestedRetailPrice ??
                    found.suggestedRetailPrice,
                  found.minSellPrice ?? 0,
                  firstVariant?.dropshipPrice ?? found.dropshipPrice,
                ),
              },
            ]);
          }
        }
      } finally {
        if (active) setLoadingCatalog(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [preselectId, incompleteId]);

  const hasImplesiaLines = lines.some((l) => l.sourceType === "implesia");
  const hasExternalLines = lines.some((l) => l.sourceType === "external");
  const mixedModeWarning = hasImplesiaLines && hasExternalLines;

  function addImplesiaProduct(productId: string) {
    const product = catalog.find((p) => p.id === productId);
    if (!product) return;
    const firstVariant = product.hasVariants
      ? (product.variants.find((v) => v.isActive) ?? null)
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
        key: `imp-${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sourceType: "implesia",
        product,
        variantId: firstVariant?.id ?? null,
        quantity: 1,
        sellingPrice: defaultSell,
      },
    ]);
    setPickerId("");
  }

  function addExternalProduct(productId: string) {
    const product = externalProducts.find((p) => p.id === productId);
    if (!product) return;
    setLines((prev) => [
      ...prev,
      {
        key: `ext-${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sourceType: "external",
        product,
        variantId: null,
        quantity: 1,
        sellingPrice: product.price,
      },
    ]);
    setPickerId("");
  }

  const lineValidations = useMemo(
    () =>
      lines.map((line) => {
        if (line.sourceType === "external") {
          return {
            key: line.key,
            wholesalePrice: line.product.cost_price ?? 0,
            check:
              line.sellingPrice > 0
                ? { valid: true, error: null as string | null }
                : { valid: false, error: "Selling price must be greater than 0." },
          };
        }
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
    lines.length > 0 && !mixedModeWarning && lineValidations.every((v) => v.check.valid);

  const liveEstimate = useMemo(() => {
    const defaultShip = shippingOverride.trim()
      ? Math.max(0, Number(shippingOverride) || 0)
      : (quote?.shipping ?? (district === "Dhaka" ? 70 : 130));
    return calculateDropshipProfit({
      lines: lines.map((line, i) => ({
        wholesalePrice: lineValidations[i]?.wholesalePrice ?? 0,
        sellingPrice: line.sellingPrice,
        quantity: line.quantity,
      })),
      shipping: defaultShip,
      platformFeePercent: hasImplesiaLines ? settings.platformFeePercent : 0,
      packagingFeeFlat: hasImplesiaLines ? settings.packagingFeeFlat : 0,
    });
  }, [
    district,
    hasImplesiaLines,
    lineValidations,
    lines,
    quote?.shipping,
    settings.packagingFeeFlat,
    settings.platformFeePercent,
    shippingOverride,
  ]);

  // Live server quote for pure Implesia lines
  useEffect(() => {
    if (!allLinesValid || !hasImplesiaLines || hasExternalLines || !district.trim()) return;
    let active = true;
    const timer = setTimeout(() => {
      setQuoteError("");
      void quoteDropshipOrder({
        items: lines
          .filter((l): l is Extract<DraftLine, { sourceType: "implesia" }> => l.sourceType === "implesia")
          .map((l) => ({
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
  }, [allLinesValid, area, district, hasExternalLines, hasImplesiaLines, lines]);

  const activeQuote =
    allLinesValid && hasImplesiaLines && !hasExternalLines && district.trim() ? quote : null;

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
      const created = await createDropshipOfflineOrder(
        {
          items: lines.map((l) => ({
            source_type: l.sourceType,
            product_id: l.product.id,
            variant_id: l.sourceType === "implesia" ? l.variantId : null,
            quantity: l.quantity,
            selling_price: l.sellingPrice,
          })),
          customer_name: customerName.trim(),
          phone: phone.trim(),
          district,
          area: area.trim(),
          address: address.trim(),
          shipping_override: shippingOverride.trim() ? Number(shippingOverride) : null,
          note: note.trim(),
          send_to_implesia_now: hasImplesiaLines ? sendToImplesiaNow : false,
          incomplete_order_id: incompleteId || null,
        },
        idemKey,
      );
      router.push(`/dropshipper/orders?created=${encodeURIComponent(created.number)}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to create offline order.");
    } finally {
      setSubmitting(false);
    }
  }

  const maxMonthlyOffline = subscription?.plan.max_monthly_offline_orders ?? null;
  const usedMonthlyOffline = subscription?.usage.monthly_offline_orders_count ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{tx("Create Offline Order")}</h1>
          <p className="text-xs text-slate-500">
            {tx("Log Facebook inbox, WhatsApp, or phone orders for Implesia wholesale products or your own external products.")}
          </p>
        </div>
        {maxMonthlyOffline !== null ? (
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs">
            <span className="font-semibold text-slate-500">{tx("Monthly Offline Quota:")} </span>
            <span className="font-bold text-[#0b5e56] tabular-nums">
              {usedMonthlyOffline} / {maxMonthlyOffline}
            </span>
          </div>
        ) : null}
      </div>

      {submitError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {submitError}
        </div>
      ) : null}

      {mixedModeWarning ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          {tx("Please place Implesia warehouse products and your External products as separate offline orders so fulfillment tracking stays accurate.")}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Products & Customer */}
        <div className="space-y-5 lg:col-span-8">
          {/* Product Picker */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900">{tx("1. Select Products & Price")}</h2>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setSourceTab("implesia")}
                  className={cn(
                    "rounded-md px-2.5 py-1 transition",
                    sourceTab === "implesia"
                      ? "bg-[#0b5e56] text-white"
                      : "text-slate-600 hover:text-slate-900",
                  )}
                >
                  {tx("Implesia Catalog (")}{catalog.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSourceTab("external")}
                  className={cn(
                    "rounded-md px-2.5 py-1 transition",
                    sourceTab === "external"
                      ? "bg-[#0b5e56] text-white"
                      : "text-slate-600 hover:text-slate-900",
                  )}
                >
                  {tx("My External Products (")}{externalProducts.length})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {sourceTab === "implesia" ? (
                <div className="w-full space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="search"
                      value={catalogQuery}
                      onChange={(e) => {
                        const nextQ = e.target.value;
                        setCatalogQuery(nextQ);
                        setSearchingCatalog(true);
                        void getDropshipperCatalog({
                          q: nextQ.trim() || undefined,
                          page: 1,
                          pageSize: MAX_DROPSHIPPER_CATALOG_PAGE_SIZE,
                        })
                          .then((res) => {
                            setCatalog(res.items);
                            setCatalogPage(res.page);
                            setCatalogPages(res.pages);
                            setCatalogTotal(res.total);
                          })
                          .catch(() => undefined)
                          .finally(() => setSearchingCatalog(false));
                      }}
                      placeholder={tx("Search Implesia catalog products...")}
                      className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#0b5e56] focus:outline-none"
                    />
                    {catalogTotal > 0 ? (
                      <span className="shrink-0 text-[11px] text-slate-500 tabular-nums">
                        {catalog.length}/{catalogTotal}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={pickerId}
                      onChange={(e) => {
                        setPickerId(e.target.value);
                        if (e.target.value) addImplesiaProduct(e.target.value);
                      }}
                      disabled={loadingCatalog || searchingCatalog}
                      className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#0b5e56] focus:outline-none"
                    >
                      <option value="">
                        {loadingCatalog || searchingCatalog
                          ? tx("Loading Implesia catalog...")
                          : catalog.length === 0
                            ? tx("No matching catalog products")
                            : tx("+ Add product from Implesia Warehouse")}
                      </option>
                      {catalog.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} {tx("(Wholesale ৳")}{p.dropshipPrice})
                        </option>
                      ))}
                    </select>
                    {catalogPage < catalogPages ? (
                      <button
                        type="button"
                        disabled={loadingMoreCatalog}
                        onClick={() => {
                          const nextPage = catalogPage + 1;
                          setLoadingMoreCatalog(true);
                          void getDropshipperCatalog({
                            q: catalogQuery.trim() || undefined,
                            page: nextPage,
                            pageSize: MAX_DROPSHIPPER_CATALOG_PAGE_SIZE,
                          })
                            .then((res) => {
                              setCatalog((prev) => {
                                const seen = new Set(prev.map((item) => item.id));
                                const merged = [...prev];
                                for (const item of res.items) {
                                  if (!seen.has(item.id)) merged.push(item);
                                }
                                return merged;
                              });
                              setCatalogPage(res.page);
                              setCatalogPages(res.pages);
                              setCatalogTotal(res.total);
                            })
                            .catch(() => undefined)
                            .finally(() => setLoadingMoreCatalog(false));
                        }}
                        className="shrink-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                      >
                        {loadingMoreCatalog ? tx("Loading...") : tx("Load more")}
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="flex w-full items-center gap-2">
                  <select
                    value={pickerId}
                    onChange={(e) => {
                      setPickerId(e.target.value);
                      if (e.target.value) addExternalProduct(e.target.value);
                    }}
                    disabled={loadingCatalog}
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#0b5e56] focus:outline-none"
                  >
                    <option value="">
                      {externalProducts.length === 0
                        ? tx("No external products yet")
                        : tx("+ Add your external product")}
                    </option>
                    {externalProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} {tx("(Price ৳")}{p.price} {tx("· Stock")} {p.stock})
                      </option>
                    ))}
                  </select>
                  <Link
                    href="/dropshipper/products/new"
                    className="shrink-0 rounded-xl border border-[#2bc0b5] bg-[#d6f7f5]/50 px-3 py-2 text-xs font-bold text-[#0b5e56] hover:bg-[#d6f7f5]"
                  >
                    {tx("+ New External")}
                  </Link>
                </div>
              )}
            </div>

            {lines.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                {tx("Choose a product above to build your offline order.")}
              </div>
            ) : (
              <div className="space-y-3">
                {lines.map((line, idx) => {
                  const val = lineValidations[idx];
                  const lineProfit =
                    (line.sellingPrice - (val?.wholesalePrice ?? 0)) * line.quantity;
                  return (
                    <div
                      key={line.key}
                      className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                                line.sourceType === "external"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-[#d6f7f5] text-[#0b5e56]",
                              )}
                            >
                              {line.sourceType === "external" ? tx("External") : tx("Implesia")}
                            </span>
                            <p className="truncate text-sm font-bold text-slate-900">
                              {line.product.title}
                            </p>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {line.sourceType === "implesia"
                              ? `Wholesale: ${formatTaka(val?.wholesalePrice ?? line.product.dropshipPrice)}`
                              : `Your Cost: ${formatTaka(line.product.cost_price ?? 0)}`}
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
                        {line.sourceType === "implesia" && line.product.hasVariants ? (
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                              {tx("Variant")}
                            </label>
                            <select
                              value={line.variantId ?? ""}
                              onChange={(e) => {
                                const vid = e.target.value || null;
                                setLines((prev) =>
                                  prev.map((x) =>
                                    x.key === line.key && x.sourceType === "implesia"
                                      ? { ...x, variantId: vid }
                                      : x,
                                  ),
                                );
                              }}
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            >
                              {line.product.variants
                                .filter((v) => v.isActive)
                                .map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.label || v.sku} {tx("(৳")}{v.dropshipPrice})
                                  </option>
                                ))}
                            </select>
                          </div>
                        ) : null}

                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                            {tx("Quantity")}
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
                            {tx("Selling Price (BDT)")}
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
                          {tx("Est. Line Margin: +")}{formatTaka(lineProfit)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Send to Implesia Now toggle (for Implesia products) */}
            {hasImplesiaLines && !hasExternalLines ? (
              <label className="flex items-start gap-2.5 rounded-xl border border-[#2bc0b5]/40 bg-[#d6f7f5]/40 p-3 text-xs">
                <input
                  type="checkbox"
                  checked={sendToImplesiaNow}
                  onChange={(e) => setSendToImplesiaNow(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#0b5e56]"
                />
                <span>
                  <strong className="text-[#0b5e56]">{tx("Send to Implesia Warehouse Now")}</strong>
                  <span className="block text-[11px] text-slate-600">
                    {tx("Uncheck to save as &ldquo;Pending Confirmation&rdquo; so you can call the buyer first before forwarding.")}
                  </span>
                </span>
              </label>
            ) : null}
          </section>

          {/* Customer Delivery Form + Fraud Check */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900">{tx("2. Customer Delivery Details")}</h2>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Customer Name *")}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5e56] focus:outline-none"
                  placeholder={tx("Buyer full name")}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Customer Phone *")}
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
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5e56] focus:outline-none"
                    placeholder="01XXXXXXXXX"
                  />
                  <button
                    type="button"
                    disabled={fraudLoading || phone.trim().length < 11}
                    onClick={() => void runFraudCheck()}
                    className="shrink-0 rounded-xl border border-[#2bc0b5] bg-[#d6f7f5]/60 px-3 py-2 text-xs font-bold text-[#0b5e56] hover:bg-[#d6f7f5] disabled:opacity-40"
                  >
                    {fraudLoading ? "..." : tx("Fraud Check")}
                  </button>
                </div>
                {phone.trim().length >= 11 ? (
                  <div className="mt-1.5">
                    <OrderRiskBadge phone={phone} mode="partner" />
                  </div>
                ) : null}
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
                    <span className="uppercase">{tx("Risk:")} {fraud.riskLevel}</span>
                    <span>
                      {fraud.delivered}/{fraud.totalParcels} {tx("delivered ·")} {fraud.cancelled} {tx("returned")}
                    </span>
                  </div>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">{tx("District *")}</label>
                <input
                  list="bd-districts"
                  required
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5e56] focus:outline-none"
                  placeholder={tx("Select or type district")}
                />
                <datalist id="bd-districts">
                  {BD_DISTRICTS.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Thana / Area")}
                </label>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5e56] focus:outline-none"
                  placeholder={tx("e.g. Dhanmondi, Mirpur, Savar")}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Full Delivery Address *")}
                </label>
                <textarea
                  rows={2}
                  required
                  minLength={4}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5e56] focus:outline-none"
                  placeholder={tx("House, Road, Block, Landmark")}
                />
              </div>

              {hasExternalLines ? (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {tx("Delivery Charge Override (BDT, Optional)")}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={shippingOverride}
                    onChange={(e) => setShippingOverride(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5e56] focus:outline-none"
                    placeholder={tx("Auto (70 Dhaka / 130 Outside)")}
                  />
                </div>
              ) : null}

              <div className={hasExternalLines ? "" : "sm:col-span-2"}>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {tx("Delivery Note (Optional)")}
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0b5e56] focus:outline-none"
                  placeholder={tx("e.g. Call customer before delivery")}
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Live Profit Calculator */}
        <div className="space-y-4 lg:col-span-4">
          <section className="sticky top-20 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900">{tx("Live Profit Calculator")}</h2>

            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">{tx("Customer Subtotal")}</dt>
                <dd className="font-semibold tabular-nums text-slate-900">
                  {formatTaka(activeQuote?.customerSubtotal ?? liveEstimate.customerSubtotal)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">
                  {tx("Delivery Charge")}
                  {activeQuote ? ` (${activeQuote.totalWeightGrams}g)` : ""}
                </dt>
                <dd className="font-semibold tabular-nums text-slate-900">
                  {formatTaka(
                    activeQuote?.shipping ??
                      liveEstimate.customerTotal - liveEstimate.customerSubtotal,
                  )}
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2 text-sm">
                <dt className="font-bold text-slate-900">{tx("Customer COD Total")}</dt>
                <dd className="font-extrabold tabular-nums text-slate-900">
                  {formatTaka(activeQuote?.customerTotal ?? liveEstimate.customerTotal)}
                </dd>
              </div>
              <div className="flex justify-between pt-2 text-slate-500">
                <dt>{hasExternalLines ? tx("Product Cost") : tx("Wholesale Cost")}</dt>
                <dd className="tabular-nums">
                  −{formatTaka(activeQuote?.wholesaleTotal ?? liveEstimate.wholesaleTotal)}
                </dd>
              </div>
              {activeQuote?.feeBreakdown ? (
                <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2 text-[11px] text-slate-600 space-y-0.5">
                  <div className="flex justify-between">
                    <span>{tx("Platform Fee")}</span>
                    <span className="tabular-nums">−{formatTaka(activeQuote.feeBreakdown.platformFee)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{tx("Packaging Fee")}</span>
                    <span className="tabular-nums">−{formatTaka(activeQuote.feeBreakdown.packagingFee)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200/70 pt-1 font-semibold text-slate-700">
                    <span>{tx("Min Selling Price")}</span>
                    <span className="tabular-nums">{formatTaka(activeQuote.feeBreakdown.minSellingPrice)}</span>
                  </div>
                </div>
              ) : null}
              <div
                className={cn(
                  "flex justify-between rounded-xl border px-3 py-2.5 text-sm",
                  (activeQuote?.profitAmount ?? liveEstimate.netProfit) < 0
                    ? "border-rose-200 bg-rose-50"
                    : "border-[#2bc0b5]/50 bg-[#d6f7f5]/50",
                )}
              >
                <dt
                  className={cn(
                    "font-bold",
                    (activeQuote?.profitAmount ?? liveEstimate.netProfit) < 0
                      ? "text-rose-700"
                      : "text-[#0b5e56]",
                  )}
                >
                  {tx("Estimated Net Profit")}
                </dt>
                <dd
                  className={cn(
                    "font-extrabold tabular-nums",
                    (activeQuote?.profitAmount ?? liveEstimate.netProfit) < 0
                      ? "text-rose-700"
                      : "text-[#0b5e56]",
                  )}
                >
                  {(activeQuote?.profitAmount ?? liveEstimate.netProfit) < 0
                    ? formatTaka(activeQuote?.profitAmount ?? liveEstimate.netProfit)
                    : `+${formatTaka(activeQuote?.profitAmount ?? liveEstimate.netProfit)}`}
                </dd>
              </div>
            </dl>

            {activeQuote?.lowProfitWarning ? (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                <p className="font-semibold">
                  কম প্রফিট সতর্কতা: এই অর্ডারে আপনার প্রফিট ৳
                  {activeQuote.lowProfitThreshold ?? 20}-এর কম (৳{activeQuote.profitAmount})।
                </p>
                <p className="mt-0.5 text-[11px] text-amber-800">
                  Low profit warning: your net profit (৳{activeQuote.profitAmount}) is below ৳
                  {activeQuote.lowProfitThreshold ?? 20}. You can still place this order.
                </p>
              </div>
            ) : null}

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
                (activeQuote?.profitAmount ?? liveEstimate.netProfit) < 0 ||
                (activeQuote !== null && !activeQuote.canPlaceOrder)
              }
              className="w-full rounded-xl bg-[#0b5e56] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#094c45] disabled:opacity-50"
            >
              {submitting
                ? tx("Creating Order...")
                : hasExternalLines
                  ? tx("Create Self-Fulfilled Order")
                  : sendToImplesiaNow
                    ? tx("Create & Send to Implesia")
                    : tx("Save as Pending Confirmation")}
            </button>
          </section>
        </div>
      </form>
    </div>
  );
}

export default function DropshipperQuickOrderPage() {
  const { tx } = useI18n();
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-sm text-slate-500">{tx("Loading Offline Order Creator...")}</div>
      }
    >
      <OfflineOrderContent />
    </Suspense>
  );
}
