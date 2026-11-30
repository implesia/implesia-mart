"use client";

import { useEffect, useState, type FormEvent } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import {
  DEFAULT_SUBURBAN_PLACES,
  getAdminDeliveryRates,
  getPublicDeliveryLocations,
  saveAdminDeliveryRates,
  type DeliveryRates,
} from "@/lib/mart-api/delivery";
import { MartApiError } from "@/lib/mart-api/products";
import { formatTaka } from "@/lib/mart-mock/store";
import { cn } from "@/lib/utils";
import { estimateZoneFeeForWeight, formatWeight } from "@/lib/weight";
import { useI18n } from "@/lib/i18n/provider";

type DeliveryDraft = {
  key: string;
  inside: string;
  suburban: string;
  outside: string;
  insideOn: boolean;
  suburbanOn: boolean;
  outsideOn: boolean;
  weightEnabled: boolean;
  baseWeight: string;
  stepWeight: string;
  extraInside: string;
  extraSuburban: string;
  extraOutside: string;
  packagingWeight: string;
  defaultWeight: string;
  suburbanPlaces: string[];
};

export default function AdminDeliveryPage() {
  const { tx } = useI18n();
  const [stored, setStored] = useState<DeliveryRates | null>(null);
  const [draft, setDraft] = useState<DeliveryDraft | null>(null);
  const [newPlace, setNewPlace] = useState("");
  const [placeSuggestions, setPlaceSuggestions] = useState<string[]>([]);
  const [testKg, setTestKg] = useState("2.5");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPublicDeliveryLocations()
      .then((catalog) => {
        if (cancelled) return;
        const set = new Set<string>();
        for (const d of catalog.districts) {
          set.add(d.name);
          if (d.name.toLowerCase() === "dhaka") {
            for (const a of d.areas) set.add(a);
          }
        }
        setPlaceSuggestions(Array.from(set).sort((a, b) => a.localeCompare(b)));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getAdminDeliveryRates()
      .then((rates) => {
        if (!cancelled) {
          setStored(rates);
          setError(null);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(
            reason instanceof MartApiError
              ? reason.message
              : "Delivery rates could not be loaded.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const storedKey = stored ? JSON.stringify(stored) : "";
  const usingDraft = draft?.key === storedKey;
  const inside = usingDraft ? draft.inside : stored ? String(stored.insideDhaka) : "";
  const suburban = usingDraft ? draft.suburban : stored ? String(stored.dhakaSuburban) : "";
  const outside = usingDraft ? draft.outside : stored ? String(stored.outsideDhaka) : "";
  const insideOn = usingDraft ? draft.insideOn : (stored?.insideEnabled ?? true);
  const suburbanOn = usingDraft ? draft.suburbanOn : (stored?.suburbanEnabled ?? true);
  const outsideOn = usingDraft ? draft.outsideOn : (stored?.outsideEnabled ?? true);

  const weightEnabled = usingDraft
    ? draft.weightEnabled
    : (stored?.weightPricingEnabled ?? true);
  const baseWeight = usingDraft
    ? draft.baseWeight
    : stored
      ? String(stored.baseWeightGrams)
      : "1000";
  const stepWeight = usingDraft
    ? draft.stepWeight
    : stored
      ? String(stored.extraWeightStepGrams)
      : "1000";
  const extraInside = usingDraft
    ? draft.extraInside
    : stored
      ? String(stored.extraFeeInside)
      : "20";
  const extraSuburban = usingDraft
    ? draft.extraSuburban
    : stored
      ? String(stored.extraFeeSuburban)
      : "20";
  const extraOutside = usingDraft
    ? draft.extraOutside
    : stored
      ? String(stored.extraFeeOutside)
      : "20";
  const packagingWeight = usingDraft
    ? draft.packagingWeight
    : stored
      ? String(stored.packagingWeightGrams)
      : "0";
  const defaultWeight = usingDraft
    ? draft.defaultWeight
    : stored
      ? String(stored.defaultProductWeightGrams)
      : "500";
  const storedSuburbanPlaces = stored?.suburbanPlaces ?? [...DEFAULT_SUBURBAN_PLACES];
  const suburbanPlaces = usingDraft ? draft.suburbanPlaces : storedSuburbanPlaces;

  const insideValue = parseCharge(inside);
  const suburbanValue = parseCharge(suburban);
  const outsideValue = parseCharge(outside);
  const baseWeightValue = parsePositiveInt(baseWeight, 1_000_000);
  const stepWeightValue = parsePositiveInt(stepWeight, 1_000_000);
  const extraInsideValue = parseCharge(extraInside);
  const extraSuburbanValue = parseCharge(extraSuburban);
  const extraOutsideValue = parseCharge(extraOutside);
  const packagingValue = parseCharge(packagingWeight, 100_000);
  const defaultWeightValue = parseCharge(defaultWeight, 1_000_000);

  const dirty =
    stored != null &&
    (inside !== String(stored.insideDhaka) ||
      suburban !== String(stored.dhakaSuburban) ||
      outside !== String(stored.outsideDhaka) ||
      insideOn !== stored.insideEnabled ||
      suburbanOn !== stored.suburbanEnabled ||
      outsideOn !== stored.outsideEnabled ||
      weightEnabled !== stored.weightPricingEnabled ||
      baseWeight !== String(stored.baseWeightGrams) ||
      stepWeight !== String(stored.extraWeightStepGrams) ||
      extraInside !== String(stored.extraFeeInside) ||
      extraSuburban !== String(stored.extraFeeSuburban) ||
      extraOutside !== String(stored.extraFeeOutside) ||
      packagingWeight !== String(stored.packagingWeightGrams) ||
      defaultWeight !== String(stored.defaultProductWeightGrams) ||
      JSON.stringify(suburbanPlaces) !== JSON.stringify(storedSuburbanPlaces));

  const invalid =
    stored != null &&
    (insideValue == null ||
      suburbanValue == null ||
      outsideValue == null ||
      baseWeightValue == null ||
      stepWeightValue == null ||
      extraInsideValue == null ||
      extraSuburbanValue == null ||
      extraOutsideValue == null ||
      packagingValue == null ||
      defaultWeightValue == null);

  const openCount = [insideOn, suburbanOn, outsideOn].filter(Boolean).length;

  function patchDraft(partial: Partial<Omit<DeliveryDraft, "key">>) {
    setDraft({
      key: storedKey,
      inside,
      suburban,
      outside,
      insideOn,
      suburbanOn,
      outsideOn,
      weightEnabled,
      baseWeight,
      stepWeight,
      extraInside,
      extraSuburban,
      extraOutside,
      packagingWeight,
      defaultWeight,
      suburbanPlaces,
      ...partial,
    });
    setSaved(false);
    setError(null);
  }

  function addSuburbanPlaces(raw: string) {
    const parts = raw
      .split(",")
      .map((s) => s.replace(/\s+/g, " ").trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const seen = new Set(suburbanPlaces.map((p) => p.toLowerCase()));
    const next = [...suburbanPlaces];
    for (const part of parts) {
      if (part.length > 80) continue;
      const key = part.toLowerCase();
      if (!seen.has(key) && next.length < 100) {
        seen.add(key);
        next.push(part);
      }
    }
    patchDraft({ suburbanPlaces: next });
    setNewPlace("");
  }

  function removeSuburbanPlace(target: string) {
    patchDraft({
      suburbanPlaces: suburbanPlaces.filter((p) => p !== target),
    });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (
      insideValue == null ||
      suburbanValue == null ||
      outsideValue == null ||
      baseWeightValue == null ||
      stepWeightValue == null ||
      extraInsideValue == null ||
      extraSuburbanValue == null ||
      extraOutsideValue == null ||
      packagingValue == null ||
      defaultWeightValue == null ||
      saving
    ) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const next = await saveAdminDeliveryRates({
        insideDhaka: insideValue,
        dhakaSuburban: suburbanValue,
        outsideDhaka: outsideValue,
        insideEnabled: insideOn,
        suburbanEnabled: suburbanOn,
        outsideEnabled: outsideOn,
        weightPricingEnabled: weightEnabled,
        baseWeightGrams: baseWeightValue,
        extraWeightStepGrams: stepWeightValue,
        extraFeeInside: extraInsideValue,
        extraFeeSuburban: extraSuburbanValue,
        extraFeeOutside: extraOutsideValue,
        packagingWeightGrams: packagingValue,
        defaultProductWeightGrams: defaultWeightValue,
        suburbanPlaces,
      });
      setStored(next);
      setDraft(null);
      setSaved(true);
    } catch (reason) {
      setError(
        reason instanceof MartApiError
          ? reason.message
          : "Delivery rates could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  const parsedTestKg = Number(testKg.trim());
  const testGrams =
    Number.isFinite(parsedTestKg) && parsedTestKg >= 0 ? Math.round(parsedTestKg * 1000) : 0;
  const previewConfig = {
    insideDhaka: insideValue ?? 70,
    dhakaSuburban: suburbanValue ?? 100,
    outsideDhaka: outsideValue ?? 130,
    weightPricingEnabled: weightEnabled,
    baseWeightGrams: baseWeightValue ?? 1000,
    extraWeightStepGrams: stepWeightValue ?? 1000,
    extraFeeInside: extraInsideValue ?? 20,
    extraFeeSuburban: extraSuburbanValue ?? 20,
    extraFeeOutside: extraOutsideValue ?? 20,
    packagingWeightGrams: packagingValue ?? 0,
    defaultProductWeightGrams: defaultWeightValue ?? 500,
  };
  const previewInside = estimateZoneFeeForWeight("inside", testGrams, previewConfig);
  const previewSuburban = estimateZoneFeeForWeight("suburban", testGrams, previewConfig);
  const previewOutside = estimateZoneFeeForWeight("outside", testGrams, previewConfig);

  const status = error
    ? error
    : stored == null
      ? "Loading rates"
      : invalid
        ? "Fix highlighted fields"
        : saving
          ? "Saving..."
          : dirty
            ? "Unsaved changes"
            : saved
              ? "Saved successfully"
              : "Up to date";

  return (
    <div className="w-full pb-10">
      <form
        onSubmit={save}
        className="overflow-hidden bg-white shadow-sm ring-1 ring-neutral-200/90 sm:rounded-2xl"
      >
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-neutral-100 bg-white/90 px-4 py-4 backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-neutral-950">
              {tx("Delivery zones &amp; weight pricing")}
            </h2>
            <p className="mt-0.5 text-[13px] text-neutral-500">
              {tx("Base rates cover up to the included base weight. Extra weight slabs apply automatically at checkout.")}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <p
              className={cn(
                "text-xs font-semibold",
                error ? "text-red-600" : dirty ? "text-amber-600" : "text-emerald-600",
              )}
            >
              {status}
            </p>
            <button
              type="submit"
              disabled={!dirty || invalid || saving || stored == null}
              className={cn(
                "inline-flex h-9 items-center justify-center rounded-lg px-5 text-sm font-semibold shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2",
                !dirty || invalid || saving || stored == null
                  ? "bg-neutral-100 text-neutral-400"
                  : "bg-neutral-950 text-white hover:bg-neutral-800 active:scale-95",
              )}
            >
              {saving ? tx("Saving...") : tx("Save changes")}
            </button>
          </div>
        </div>

        {/* Zone Base Rates */}
        <div className="p-4 sm:p-6">
          <div className="grid gap-4 lg:grid-cols-3">
            <ZoneCard
              id="inside-dhaka"
              icon="location_city"
              title={tx("Inside Dhaka")}
              detail="Dhaka city. Dhanmondi, Uttara, Mirpur, Gulshan, and the rest of the city centre."
              value={inside}
              stored={stored?.insideDhaka ?? null}
              on={insideOn}
              invalid={inside.trim() !== "" && insideValue == null}
              disabled={stored == null || saving}
              onChange={(value) => patchDraft({ inside: value })}
              onToggle={() => patchDraft({ insideOn: !insideOn })}
            />
            <ZoneCard
              id="dhaka-suburban"
              icon="maps_home_work"
              title={tx("Dhaka Suburban")}
              detail={
                suburbanPlaces.length > 0
                  ? `Covers: ${suburbanPlaces.join(", ")}.`
                  : "No suburban districts or places added yet."
              }
              value={suburban}
              stored={stored?.dhakaSuburban ?? null}
              on={suburbanOn}
              invalid={suburban.trim() !== "" && suburbanValue == null}
              disabled={stored == null || saving}
              onChange={(value) => patchDraft({ suburban: value })}
              onToggle={() => patchDraft({ suburbanOn: !suburbanOn })}
            />
            <ZoneCard
              id="outside-dhaka"
              icon="public"
              title={tx("Outside Dhaka")}
              detail="Every other district. A blank district counts as outside."
              value={outside}
              stored={stored?.outsideDhaka ?? null}
              on={outsideOn}
              invalid={outside.trim() !== "" && outsideValue == null}
              disabled={stored == null || saving}
              onChange={(value) => patchDraft({ outside: value })}
              onToggle={() => patchDraft({ outsideOn: !outsideOn })}
            />
          </div>

          {openCount === 0 ? (
            <div className="mt-4 flex items-center gap-2 rounded-lg bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-amber-900 ring-1 ring-amber-200/60">
              <MaterialIcon name="warning" className="text-[18px] text-amber-600" />
              {tx("All three zones are off. Customers cannot place a delivery order until you turn one on.")}
            </div>
          ) : null}

          {/* Dynamic Dhaka Suburban Districts & Places */}
          <section className="mt-6 rounded-2xl border border-neutral-200/90 bg-[#fafbfc] p-4 sm:p-5">
            <div className="flex flex-col gap-3 border-b border-neutral-200/70 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-200/70">
                  <MaterialIcon name="pin_drop" className="text-[20px]" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-neutral-950">
                      {tx("Dhaka Suburban Districts &amp; Places")}
                    </h3>
                    <span className="rounded-full bg-neutral-200/70 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-neutral-700">
                      {suburbanPlaces.length} {suburbanPlaces.length === 1 ? "place" : "places"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {tx("Any district or Dhaka area listed here automatically uses the Dhaka Suburban rate (Bangla spellings match automatically).")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={stored == null || saving}
                onClick={() => patchDraft({ suburbanPlaces: [...DEFAULT_SUBURBAN_PLACES] })}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-50"
              >
                <MaterialIcon name="restart_alt" className="text-[16px]" />
                {tx("Reset to Steadfast Defaults (5)")}
              </button>
            </div>

            <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                list="suburban-place-suggestions"
                value={newPlace}
                disabled={stored == null || saving}
                onChange={(event) => setNewPlace(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addSuburbanPlaces(newPlace);
                  }
                }}
                placeholder={tx("Add district or area (e.g. Munshiganj, Tongi, Dhamrai)...")}
                aria-label={tx("Add Dhaka Suburban district or place")}
                className="h-10 min-w-0 flex-1 rounded-xl border border-neutral-200 bg-white px-3.5 text-sm text-neutral-950 shadow-xs outline-none transition placeholder:text-neutral-400 focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10 disabled:opacity-50"
              />
              <datalist id="suburban-place-suggestions">
                {placeSuggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <button
                type="button"
                disabled={stored == null || saving || !newPlace.trim()}
                onClick={() => addSuburbanPlaces(newPlace)}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-neutral-950 px-4 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:bg-neutral-200 disabled:text-neutral-400"
              >
                <MaterialIcon name="add" className="text-[18px]" />
                {tx("Add Place")}
              </button>
            </div>

            {suburbanPlaces.length > 0 ? (
              <ul className="mt-3.5 flex flex-wrap gap-2" aria-label={tx("Configured Dhaka Suburban places")}>
                {suburbanPlaces.map((place) => (
                  <li
                    key={place}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white py-1 pr-1.5 pl-3 text-xs font-semibold text-neutral-800 shadow-2xs ring-1 ring-neutral-200"
                  >
                    <span>{place}</span>
                    <button
                      type="button"
                      disabled={stored == null || saving}
                      onClick={() => removeSuburbanPlace(place)}
                      aria-label={`Remove ${place} from Dhaka Suburban`}
                      className="grid size-5 place-items-center rounded-full text-neutral-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                    >
                      <MaterialIcon name="close" className="text-[14px]" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-amber-700">
                {tx("No places configured — only customers who manually select Dhaka Suburban will use this rate.")}
              </p>
            )}
          </section>

          {/* Weight-Based Delivery Pricing Card */}
          <section className="mt-6 rounded-2xl border border-neutral-200/90 bg-[#fafbfc] p-4 sm:p-5">
            <div className="flex flex-col gap-3 border-b border-neutral-200/70 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70">
                  <MaterialIcon name="scale" className="text-[20px]" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-neutral-950">
                    {tx("Weight-Based Delivery Pricing")}
                  </h3>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {tx("Standard Bangladesh courier slab (Steadfast / Pathao / RedX): base fee up to")}{" "}
                    {formatWeight(baseWeightValue ?? 1000)}{tx(", then extra charge per started")}{" "}
                    {formatWeight(stepWeightValue ?? 1000)}.
                  </p>
                </div>
              </div>
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-2.5 select-none">
                <span className="text-xs font-semibold text-neutral-700">
                  {tx("Enable Weight-Based Extra Charge")}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={weightEnabled}
                  disabled={stored == null || saving}
                  onClick={() => patchDraft({ weightEnabled: !weightEnabled })}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                    weightEnabled ? "bg-neutral-950" : "bg-neutral-300",
                  )}
                >
                  <span
                    className={cn(
                      "inline-block size-4 transform rounded-full bg-white shadow transition-transform",
                      weightEnabled ? "translate-x-6" : "translate-x-1",
                    )}
                  />
                </button>
              </label>
            </div>

            <div className={cn("mt-4 space-y-4", !weightEnabled && "opacity-60")}>
              {/* Slab & Extra Fee Inputs */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <SmallNumField
                  id="base-weight"
                  label={tx("Base Weight Included")}
                  suffix="g"
                  hint={baseWeightValue ? `= ${formatWeight(baseWeightValue)}` : "Min 1g"}
                  value={baseWeight}
                  invalid={baseWeightValue == null}
                  disabled={stored == null || saving || !weightEnabled}
                  onChange={(value) => patchDraft({ baseWeight: value })}
                />
                <SmallNumField
                  id="step-weight"
                  label={tx("Extra Weight Step")}
                  suffix="g"
                  hint={stepWeightValue ? `Per started ${formatWeight(stepWeightValue)}` : "Min 1g"}
                  value={stepWeight}
                  invalid={stepWeightValue == null}
                  disabled={stored == null || saving || !weightEnabled}
                  onChange={(value) => patchDraft({ stepWeight: value })}
                />
                <SmallNumField
                  id="extra-inside"
                  label={tx("Extra Fee · Inside Dhaka")}
                  prefix="৳"
                  hint={tx("Per extra step")}
                  value={extraInside}
                  invalid={extraInsideValue == null}
                  disabled={stored == null || saving || !weightEnabled}
                  onChange={(value) => patchDraft({ extraInside: value })}
                />
                <SmallNumField
                  id="extra-suburban"
                  label={tx("Extra Fee · Suburban")}
                  prefix="৳"
                  hint={tx("Per extra step")}
                  value={extraSuburban}
                  invalid={extraSuburbanValue == null}
                  disabled={stored == null || saving || !weightEnabled}
                  onChange={(value) => patchDraft({ extraSuburban: value })}
                />
                <SmallNumField
                  id="extra-outside"
                  label={tx("Extra Fee · Outside")}
                  prefix="৳"
                  hint={tx("Per extra step")}
                  value={extraOutside}
                  invalid={extraOutsideValue == null}
                  disabled={stored == null || saving || !weightEnabled}
                  onChange={(value) => patchDraft({ extraOutside: value })}
                />
              </div>

              {/* Packaging & Fallback Row */}
              <div className="grid gap-3 border-t border-neutral-200/70 pt-4 sm:grid-cols-2">
                <SmallNumField
                  id="packaging-weight"
                  label={tx("Packaging / Box Tare Weight")}
                  suffix="g"
                  hint={tx("Added once per order for box/bubble wrap (0 = none)")}
                  value={packagingWeight}
                  invalid={packagingValue == null}
                  disabled={stored == null || saving || !weightEnabled}
                  onChange={(value) => patchDraft({ packagingWeight: value })}
                />
                <SmallNumField
                  id="default-product-weight"
                  label={tx("Default Fallback Product Weight")}
                  suffix="g"
                  hint={tx("Used for legacy products that don't have a weight saved yet")}
                  value={defaultWeight}
                  invalid={defaultWeightValue == null}
                  disabled={stored == null || saving || !weightEnabled}
                  onChange={(value) => patchDraft({ defaultWeight: value })}
                />
              </div>

              {/* Interactive Live Calculator Preview */}
              <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 sm:p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <MaterialIcon name="calculate" className="text-[18px] text-indigo-600" />
                    <div>
                      <p className="text-xs font-semibold text-neutral-900">
                        {tx("Live Weight Calculator Preview")}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {tx("Test any parcel weight before saving")}
                        {packagingValue ? ` (includes +${formatWeight(packagingValue)} packaging)` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="weight-test-kg" className="text-xs font-medium text-neutral-600">
                      {tx("Test parcel:")}
                    </label>
                    <div className="relative w-28">
                      <input
                        id="weight-test-kg"
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        value={testKg}
                        onChange={(event) => setTestKg(event.target.value)}
                        className="h-9 w-full rounded-lg border border-neutral-200 bg-white pr-8 pl-2.5 text-sm font-semibold tabular-nums text-neutral-950 focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                      />
                      <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs font-semibold text-neutral-400">
                        kg
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                  {[
                    { label: "Inside Dhaka", on: insideOn, data: previewInside },
                    { label: "Dhaka Suburban", on: suburbanOn, data: previewSuburban },
                    { label: "Outside Dhaka", on: outsideOn, data: previewOutside },
                  ].map(({ label, on, data }) => (
                    <div
                      key={label}
                      className="rounded-lg bg-neutral-50 px-3 py-2 ring-1 ring-neutral-200/70"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-neutral-600">{label}</span>
                        <span className="text-sm font-bold tabular-nums text-neutral-950">
                          {on ? formatTaka(data.totalFee) : tx("Off")}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-neutral-500">
                        {!on
                          ? tx("Zone disabled")
                          : data.extraFee > 0
                            ? `Base ${formatTaka(data.baseFee)} + ${data.extraSteps}× extra (${formatTaka(data.extraFee)})`
                            : `Base rate (${formatWeight(data.effectiveGrams)})`}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Customer Preview Footer */}
        <div className="flex flex-col gap-2 border-t border-neutral-200/80 bg-neutral-950 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-neutral-400 uppercase">
            <MaterialIcon name="visibility" className="text-[16px]" />
            {tx("Base rates (up to")} {formatWeight(baseWeightValue ?? 1000)})
          </p>
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-white">
            <span className="flex items-center gap-1.5 rounded-md bg-white/10 px-2 py-1">
              {tx("City")}{" "}
              <span className={insideOn && insideValue != null ? "text-white" : "text-neutral-500"}>
                {zoneOffer(insideOn, insideValue)}
              </span>
            </span>
            <span className="text-neutral-600">·</span>
            <span className="flex items-center gap-1.5 rounded-md bg-white/10 px-2 py-1">
              {tx("Suburban")}{" "}
              <span className={suburbanOn && suburbanValue != null ? "text-white" : "text-neutral-500"}>
                {zoneOffer(suburbanOn, suburbanValue)}
              </span>
            </span>
            <span className="text-neutral-600">·</span>
            <span className="flex items-center gap-1.5 rounded-md bg-white/10 px-2 py-1">
              {tx("Outside")}{" "}
              <span className={outsideOn && outsideValue != null ? "text-white" : "text-neutral-500"}>
                {zoneOffer(outsideOn, outsideValue)}
              </span>
            </span>
          </div>
        </div>
      </form>
    </div>
  );
}

function SmallNumField({
  id,
  label,
  value,
  hint,
  prefix,
  suffix,
  invalid,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  hint: string;
  prefix?: string;
  suffix?: string;
  invalid: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const { tx } = useI18n();
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-neutral-700">
        {label}
      </label>
      <div className="relative mt-1.5">
        {prefix ? (
          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs font-semibold text-neutral-400">
            {prefix}
          </span>
        ) : null}
        <input
          id={id}
          inputMode="numeric"
          value={value}
          disabled={disabled}
          aria-invalid={invalid}
          onChange={(event) => onChange(event.target.value)}
          className={cn(
            "h-9 w-full rounded-lg border bg-white text-sm font-semibold tabular-nums outline-none transition-colors",
            prefix ? "pl-7" : "pl-2.5",
            suffix ? "pr-7" : "pr-2.5",
            invalid
              ? "border-red-300 text-red-900 focus:border-red-500 focus:ring-2 focus:ring-red-200"
              : "border-neutral-200 text-neutral-950 focus:border-primary focus:ring-2 focus:ring-primary/20",
            "disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-400",
          )}
        />
        {suffix ? (
          <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs font-semibold text-neutral-400">
            {suffix}
          </span>
        ) : null}
      </div>
      <p className={cn("mt-1 text-[11px]", invalid ? "text-red-600" : "text-neutral-500")}>
        {invalid ? tx("Enter a valid whole number") : hint}
      </p>
    </div>
  );
}

function ZoneCard({
  id,
  icon,
  title,
  detail,
  value,
  stored,
  on,
  invalid,
  disabled,
  onChange,
  onToggle,
}: {
  id: string;
  icon: string;
  title: string;
  detail: string;
  value: string;
  stored: number | null;
  on: boolean;
  invalid: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
  onToggle: () => void;
}) {
  const { tx } = useI18n();
  const changed = stored != null && value !== String(stored);

  return (
    <div
      className={cn(
        "relative flex flex-col rounded-xl border p-4 transition-all duration-200",
        invalid
          ? "border-red-300 bg-red-50/30 ring-1 ring-red-400"
          : changed
            ? "border-amber-300 bg-amber-50/30 ring-1 ring-amber-400"
            : "border-neutral-200 bg-white hover:border-neutral-300 hover:shadow-md",
        !on && "bg-neutral-50 opacity-60 grayscale-[30%]",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <div
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-lg ring-1",
              on
                ? "bg-primary/10 text-primary ring-primary/20"
                : "bg-neutral-100 text-neutral-500 ring-neutral-200",
            )}
          >
            <MaterialIcon name={icon} className="text-[18px]" />
          </div>
          <div>
            <span className="block text-sm font-semibold text-neutral-950">{title}</span>
            <span className="mt-1 block text-[11px] leading-relaxed text-neutral-500">
              {detail}
            </span>
          </div>
        </div>

        <label className="relative mt-0.5 inline-flex shrink-0 cursor-pointer items-center">
          <input
            type="checkbox"
            className="peer sr-only"
            checked={on}
            disabled={disabled}
            onChange={onToggle}
            aria-label={`${title} ${on ? "on" : "off"}`}
          />
          <div className="h-5 w-9 rounded-full bg-neutral-200 after:absolute after:top-[2px] after:left-[2px] after:h-4 after:w-4 after:rounded-full after:border after:border-gray-300 after:bg-white after:transition-all after:content-[''] peer-checked:bg-neutral-950 peer-checked:after:translate-x-full peer-checked:after:border-white peer-focus:ring-2 peer-focus:ring-primary/40 peer-focus:outline-none peer-disabled:opacity-50" />
        </label>
      </div>

      <div className="mt-4">
        <label htmlFor={id} className="relative block">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm font-semibold text-neutral-400">
            ৳
          </span>
          <input
            id={id}
            inputMode="numeric"
            value={value}
            aria-invalid={invalid}
            disabled={disabled || !on}
            onChange={(event) => onChange(event.target.value)}
            className={cn(
              "h-11 w-full rounded-lg border bg-white pr-3 pl-8 text-lg font-bold tabular-nums outline-none transition-colors",
              invalid
                ? "border-red-300 text-red-900 focus:border-red-500 focus:ring-2 focus:ring-red-200"
                : "border-neutral-200 text-neutral-950 focus:border-primary focus:ring-2 focus:ring-primary/20",
              "disabled:cursor-not-allowed disabled:bg-neutral-50 disabled:text-neutral-400",
            )}
          />
        </label>

        <div className="mt-1.5 flex h-4 items-center">
          {invalid ? (
            <span className="text-[11px] font-medium text-red-600">
              {tx("Use 0 or a larger whole number, up to 1,000,000.")}
            </span>
          ) : !on ? (
            <span className="text-[11px] text-neutral-500">
              {tx("Off. Customers cannot choose this zone.")}
            </span>
          ) : changed && stored != null ? (
            <span className="text-[11px] font-medium text-amber-600">
              {tx("Previously")} {formatTaka(stored)}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function zoneOffer(on: boolean, amount: number | null) {
  if (!on) return "Off";
  if (amount == null) return "—";
  return formatTaka(amount);
}

function parseCharge(value: string, max = 1_000_000) {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const amount = Number(trimmed);
  if (!Number.isSafeInteger(amount) || amount > max) return null;
  return amount;
}

function parsePositiveInt(value: string, max = 1_000_000) {
  const n = parseCharge(value, max);
  return n != null && n >= 1 ? n : null;
}