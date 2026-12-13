"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { TEMPLATE_LOCK_LABEL } from "@/lib/dropshipper/plan-labels";
import { getMySubscription } from "@/lib/mart-api/dropshipper-hybrid";
import type {
  StoreTemplateId,
  StoreThemeConfig,
} from "@/lib/mart-api/dropshipper-store";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/provider";

const TEMPLATES: {
  id: StoreTemplateId;
  name: string;
  badge: string;
  description: string;
  previewBg: string;
  accentBar: string;
}[] = [
  {
    id: "modern_tech",
    name: "Modern Tech",
    badge: "Gadgets & Electronics",
    description:
      "Bold hero split, crisp dark/light contrast, spec-forward cards, and fast buy-now CTAs.",
    previewBg: "from-slate-900 via-indigo-950 to-slate-900",
    accentBar: "bg-indigo-500",
  },
  {
    id: "minimal_boutique",
    name: "Minimal Boutique",
    badge: "Fashion & Lifestyle",
    description:
      "Editorial serif typography, generous whitespace, soft borders, and lookbook product grids.",
    previewBg: "from-stone-100 via-amber-50 to-stone-200",
    accentBar: "bg-stone-900",
  },
  {
    id: "flash_deal",
    name: "Flash Deal",
    badge: "High-Conversion Promo",
    description:
      "Urgency-first discount badges, vibrant announcement strips, and sticky COD checkout triggers.",
    previewBg: "from-rose-600 via-orange-500 to-amber-500",
    accentBar: "bg-amber-300",
  },
];

const THEME_PRESETS: { name: string; theme: StoreThemeConfig }[] = [
  {
    name: "Indigo SaaS",
    theme: {
      primaryColor: "#4F46E5",
      secondaryColor: "#0F172A",
      accentColor: "#10B981",
      buttonColor: "#4F46E5",
      buttonTextColor: "#FFFFFF",
      headerBg: "#FFFFFF",
      backgroundColor: "#F8FAFC",
    },
  },
  {
    name: "Emerald Boutique",
    theme: {
      primaryColor: "#047857",
      secondaryColor: "#1C1917",
      accentColor: "#D97706",
      buttonColor: "#065F46",
      buttonTextColor: "#FFFFFF",
      headerBg: "#FFFFFF",
      backgroundColor: "#FAFAF9",
    },
  },
  {
    name: "Crimson Flash",
    theme: {
      primaryColor: "#E11D48",
      secondaryColor: "#18181B",
      accentColor: "#F59E0B",
      buttonColor: "#E11D48",
      buttonTextColor: "#FFFFFF",
      headerBg: "#FFFFFF",
      backgroundColor: "#FFF1F2",
    },
  },
  {
    name: "Midnight Luxury",
    theme: {
      primaryColor: "#0F172A",
      secondaryColor: "#334155",
      accentColor: "#CA8A04",
      buttonColor: "#0F172A",
      buttonTextColor: "#FFFFFF",
      headerBg: "#FFFFFF",
      backgroundColor: "#F8FAFC",
    },
  },
];

export function TemplatesTab({
  selected,
  publishedTemplateId,
  onSelect,
}: {
  selected: StoreTemplateId;
  publishedTemplateId?: StoreTemplateId | null;
  onSelect: (id: StoreTemplateId) => void;
}) {
  const { tx } = useI18n();
  const [maxTemplates, setMaxTemplates] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    getMySubscription()
      .then((eff) => {
        if (!active) return;
        const limit = eff.plan.max_templates;
        setMaxTemplates(limit === undefined ? null : limit);
      })
      .catch(() => {
        // Backend enforces the gate on save regardless.
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-slate-900">{tx("Choose Your Storefront Template")}</h2>
        <p className="text-xs text-slate-500">
          {tx("Switch templates anytime without losing your products, colors, or SEO configuration.")}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {TEMPLATES.map((tpl) => {
          const active = selected === tpl.id;
          const locked =
            maxTemplates !== null && maxTemplates <= 1 && tpl.id !== "modern_tech" && !active;

          return (
            <div
              key={tpl.id}
              className={cn(
                "group flex flex-col overflow-hidden rounded-2xl border bg-white text-left transition",
                active
                  ? "border-indigo-600 ring-2 ring-indigo-600/20 shadow-sm"
                  : locked
                    ? "border-amber-200 bg-amber-50/20"
                    : "border-slate-200 hover:border-indigo-300",
              )}
            >
              <button
                type="button"
                disabled={locked}
                onClick={() => {
                  if (!locked) onSelect(tpl.id);
                }}
                className="flex flex-1 flex-col text-left disabled:cursor-not-allowed"
              >
                {/* Visual Mini Wireframe Preview */}
                <div
                  className={cn(
                    "relative h-36 w-full bg-gradient-to-br p-4 flex flex-col justify-between",
                    tpl.previewBg,
                    locked ? "opacity-85" : "",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className={cn("h-2 w-12 rounded-full", tpl.accentBar)} />
                    <div className="flex gap-1">
                      <span className="h-2 w-2 rounded-full bg-white/40" />
                      <span className="h-2 w-2 rounded-full bg-white/40" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-3 w-3/4 rounded bg-white/80" />
                    <div className="h-2 w-1/2 rounded bg-white/50" />
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      <div className="h-8 rounded-md bg-white/25 backdrop-blur-xs" />
                      <div className="h-8 rounded-md bg-white/25 backdrop-blur-xs" />
                      <div className="h-8 rounded-md bg-white/25 backdrop-blur-xs" />
                    </div>
                  </div>
                  {publishedTemplateId && publishedTemplateId === tpl.id ? (
                    <span
                      title={tx("Currently published on your live storefront")}
                      className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow"
                    >
                      <MaterialIcon name="check" className="text-[13px]" />
                      {tx("Live")}
                    </span>
                  ) : active ? (
                    <span
                      title={tx("Applied to your draft — save and publish to make it live")}
                      className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow"
                    >
                      <MaterialIcon name="edit" className="text-[13px]" />
                      {tx("In draft")}
                    </span>
                  ) : locked ? (
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-amber-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow">
                      <MaterialIcon name="lock" className="text-[13px]" />
                      {tx(TEMPLATE_LOCK_LABEL)}
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <span className="inline-block w-fit rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    {tx(tpl.badge)}
                  </span>
                  <h3 className="mt-2 text-sm font-bold text-slate-900">{tx(tpl.name)}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{tx(tpl.description)}</p>
                </div>
              </button>

              {locked ? (
                <div className="border-t border-amber-100 bg-amber-50/70 px-4 py-2.5">
                  <Link
                    href="/dropshipper/billing"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0b5e56] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#094c45]"
                  >
                    <MaterialIcon name="lock_open" className="text-[14px]" />
                    {tx("Upgrade")}
                  </Link>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const COLOR_FIELDS: { key: keyof StoreThemeConfig; label: string }[] = [
  { key: "primaryColor", label: "Primary Color" },
  { key: "secondaryColor", label: "Secondary Color" },
  { key: "accentColor", label: "Accent Color" },
  { key: "buttonColor", label: "Button Color" },
  { key: "buttonTextColor", label: "Button Text Color" },
  { key: "headerBg", label: "Header Background" },
  { key: "backgroundColor", label: "Page Background" },
];

export function ThemeColorsTab({
  theme,
  shopName,
  onChange,
}: {
  theme: StoreThemeConfig;
  shopName: string;
  onChange: (next: StoreThemeConfig) => void;
}) {
  const { tx } = useI18n();
  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="space-y-4 lg:col-span-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">{tx("Theme & Brand Colors")}</h2>
          <p className="text-xs text-slate-500">
            {tx("Pick a preset palette or customize individual hex colors with instant live preview.")}
          </p>
        </div>

        {/* Preset Palettes */}
        <div className="flex flex-wrap gap-2">
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => onChange(preset.theme)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300"
            >
              <span
                className="h-3.5 w-3.5 rounded-full border border-black/10"
                style={{ backgroundColor: preset.theme.primaryColor }}
              />
              {tx(preset.name)}
            </button>
          ))}
        </div>

        {/* Color Pickers */}
        <div className="grid gap-3 sm:grid-cols-2">
          {COLOR_FIELDS.map((field) => (
            <div
              key={field.key}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3"
            >
              <label className="text-xs font-semibold text-slate-700">{tx(field.label)}</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={theme[field.key]}
                  onChange={(e) => onChange({ ...theme, [field.key]: e.target.value })}
                  className="h-7 w-7 cursor-pointer rounded border border-slate-200 bg-transparent p-0"
                />
                <input
                  type="text"
                  maxLength={7}
                  value={theme[field.key]}
                  onChange={(e) => onChange({ ...theme, [field.key]: e.target.value })}
                  className="w-20 rounded-lg border border-slate-200 px-2 py-1 font-mono text-xs text-slate-800"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Mini Component Preview */}
      <div className="lg:col-span-2">
        <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">
            {tx("Live Component Preview")}
          </p>
          <div
            className="overflow-hidden rounded-xl border border-slate-200"
            style={{ backgroundColor: theme.backgroundColor }}
          >
            {/* Mini Navbar */}
            <div
              className="flex items-center justify-between border-b border-black/5 px-3 py-2.5"
              style={{ backgroundColor: theme.headerBg }}
            >
              <span
                className="text-xs font-extrabold tracking-tight"
                style={{ color: theme.primaryColor }}
              >
                {shopName || tx("Your Shop")}
              </span>
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                style={{ backgroundColor: theme.accentColor }}
              >
                {tx("COD Ready")}
              </span>
            </div>

            {/* Mini Product Card */}
            <div className="p-3">
              <div className="rounded-xl bg-white p-3 shadow-xs border border-black/5">
                <div
                  className="h-24 rounded-lg"
                  style={{
                    background: `linear-gradient(135deg, ${theme.primaryColor}22, ${theme.accentColor}22)`,
                  }}
                />
                <p
                  className="mt-2.5 text-xs font-bold"
                  style={{ color: theme.secondaryColor }}
                >
                  {tx("Signature Cotton Panjabi")}
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span
                    className="text-sm font-extrabold"
                    style={{ color: theme.primaryColor }}
                  >
                    {tx("৳1,250")}
                  </span>
                  <span className="text-[11px] text-slate-400 line-through">{tx("৳1,590")}</span>
                </div>
                <button
                  type="button"
                  className="mt-2.5 w-full rounded-lg py-1.5 text-xs font-bold shadow-xs"
                  style={{
                    backgroundColor: theme.buttonColor,
                    color: theme.buttonTextColor,
                  }}
                >
                  {tx("Order Now (COD)")}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
