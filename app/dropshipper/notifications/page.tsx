"use client";

import { useEffect, useState } from "react";

import { MaterialIcon } from "@/app/(client)/_components/common/material-icon";
import { useI18n } from "@/lib/i18n/provider";
import { useDropshipperPortal } from "../_components/dropshipper-shell";
import {
  DropshipperApiError,
  getPartnerNotificationPreferences,
  updatePartnerNotificationPreferences,
  type PartnerNotificationCategory,
  type PartnerNotificationPrefItem,
} from "@/lib/mart-api/dropshipper";

type CategoryCopy = {
  title: string;
  description: string;
  icon: string;
};

const CATEGORY_COPY: Record<PartnerNotificationCategory, CategoryCopy> = {
  order_updates: {
    title: "অর্ডার স্ট্যাটাস আপডেট",
    description: "অর্ডার কনফার্ম, প্যাক, শিপড ও বাতিলের তাৎক্ষণিক আপডেট।",
    icon: "local_shipping",
  },
  incomplete_checkouts: {
    title: "অসম্পূর্ণ চেকআউট অ্যালার্ট",
    description: "স্টোরফ্রন্টে কাস্টমার অর্ডার শেষ না করে বের হয়ে গেলে নোটিফিকেশন (প্ল্যান সাপোর্ট করলে)।",
    icon: "shopping_cart_checkout",
  },
  store_updates: {
    title: "স্টোর ও ক্যাটালগ আপডেট",
    description: "স্টোরফ্রন্ট ও প্রোডাক্ট সংক্রান্ত সাধারণ আপডেট।",
    icon: "storefront",
  },
  money_payouts: {
    title: "ওয়ালেট, পেআউট ও পেমেন্ট",
    description: "ডেলিভারি প্রফিট, রিটার্ন চার্জ, পেআউট, টপ-আপ, প্ল্যান পেমেন্ট ও ওয়ালেট লিমিট সতর্কতা।",
    icon: "account_balance_wallet",
  },
  account_security: {
    title: "অ্যাকাউন্ট ও নিরাপত্তা",
    description: "আবেদন স্ট্যাটাস, পেআউট অ্যাকাউন্ট পরিবর্তন ও অ্যাডমিন অটো-ফরওয়ার্ড লক।",
    icon: "shield",
  },
};

export default function DropshipperNotificationsPage() {
  const { tx, errorText } = useI18n();
  const { subscription } = useDropshipperPortal();
  const allowIncompleteRecovery = Boolean(subscription?.plan?.allow_incomplete_recovery);
  const [items, setItems] = useState<PartnerNotificationPrefItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const list = await getPartnerNotificationPreferences();
        if (active) setItems(list);
      } catch (err) {
        if (!active) return;
        if (err instanceof DropshipperApiError) {
          setError(errorText(err.code, err.message));
        } else {
          setError(tx("নোটিফিকেশন পছন্দ লোড করা যায়নি।"));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [tx, errorText]);

  function toggleChannel(
    category: PartnerNotificationCategory,
    channel: "inApp" | "push",
  ) {
    setSavedMsg("");
    setItems((prev) =>
      prev.map((item) => {
        if (item.category !== category || item.locked) return item;
        return { ...item, [channel]: !item[channel] };
      }),
    );
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      const updated = await updatePartnerNotificationPreferences(
        items
          .filter((item) => !item.locked)
          .map((item) => ({
            category: item.category,
            inApp: item.inApp,
            push: item.push,
          })),
      );
      setItems(updated);
      setSavedMsg(tx("নোটিফিকেশন সেটিংস সংরক্ষণ করা হয়েছে।"));
    } catch (err) {
      if (err instanceof DropshipperApiError) {
        setError(errorText(err.code, err.message));
      } else {
        setError(tx("নোটিফিকেশন সেটিংস সংরক্ষণ করা যায়নি।"));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-neutral-900">
          {tx("নোটিফিকেশন পছন্দ")}
        </h1>
        <p className="mt-1 text-xs text-neutral-500">
          {tx(
            "কোন ধরনের অ্যালার্ট কোন চ্যানেলে পাবেন তা ঠিক করুন। অর্থ ও নিরাপত্তা সংক্রান্ত অ্যালার্ট সর্বদা চালু থাকে।",
          )}
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
        >
          {error}
        </div>
      ) : null}

      {savedMsg ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
        >
          {savedMsg}
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">
          {tx("Loading...")}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">
          {tx("কোনো নোটিফিকেশন ক্যাটাগরি পাওয়া যায়নি।")}
        </div>
      ) : (
        <div className="grid gap-3 xl:grid-cols-2">
          {items.map((item) => {
            const meta = CATEGORY_COPY[item.category];
            const planLocked =
              item.category === "incomplete_checkouts" && !allowIncompleteRecovery;
            const isDisabled = item.locked || planLocked;
            return (
              <div
                key={item.category}
                className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xs sm:p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-neutral-100 text-neutral-700">
                      <MaterialIcon name={meta.icon} className="text-[20px]" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-bold text-neutral-900">
                          {tx(meta.title)}
                        </h2>
                        {item.locked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-200">
                            <MaterialIcon name="lock" className="text-[12px]" />
                            {tx("আবশ্যক — বন্ধ করা যাবে না")}
                          </span>
                        ) : null}
                        {planLocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200">
                            <MaterialIcon name="lock" className="text-[12px]" />
                            {tx("Growth")}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                        {planLocked
                          ? tx(
                              "অসম্পূর্ণ চেকআউট রিকভারি অ্যালার্ট চালু করতে Growth বা Business প্ল্যানে আপগ্রেড করুন।",
                            )
                          : tx(meta.description)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pl-12 sm:pl-0">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-700">
                      <input
                        type="checkbox"
                        checked={planLocked ? false : item.inApp}
                        disabled={isDisabled}
                        onChange={() => toggleChannel(item.category, "inApp")}
                        className="size-4 rounded border-neutral-300 text-emerald-600 focus:ring-emerald-500 disabled:opacity-60"
                      />
                      <span>{tx("ইন-অ্যাপ")}</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-700">
                      <input
                        type="checkbox"
                        checked={planLocked ? false : item.push}
                        disabled={isDisabled}
                        onChange={() => toggleChannel(item.category, "push")}
                        className="size-4 rounded border-neutral-300 text-emerald-600 focus:ring-emerald-500 disabled:opacity-60"
                      />
                      <span>{tx("ওয়েব পুশ")}</span>
                    </label>
                    {item.email ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        <MaterialIcon name="mail" className="text-[12px]" />
                        {tx("ইমেইল")}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-neutral-900 px-5 text-xs font-semibold text-white shadow-xs transition hover:bg-neutral-800 disabled:opacity-60"
            >
              {saving ? tx("সংরক্ষণ হচ্ছে...") : tx("পছন্দ সংরক্ষণ করুন")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
