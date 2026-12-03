"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import type { Locale, Surface } from "./locale";
import { writeLocaleCookies } from "./locale";
import { syncSavedLanguage } from "./preferences";
import { errorText, phrase, translate } from "./translate";

type I18nValue = {
  locale: Locale;
  surface: Surface;
  t: (key: string) => string;
  tx: (src: string) => string;
  errorText: (code: string | null | undefined, fallback?: string) => string;
  setLocale: (locale: Locale) => void;
};

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({
  initialLocale,
  surface,
  children,
}: {
  initialLocale: Locale;
  surface: Surface;
  children: ReactNode;
}) {
  const [locale, setLocaleState] = useState(initialLocale);

  useEffect(() => {
    if (surface === "auth") return;
    let cancelled = false;
    void syncSavedLanguage(surface).then((saved) => {
      if (cancelled || !saved || saved === locale) return;
      writeLocaleCookies(surface, saved);
      setLocaleState(saved);
    });
    return () => {
      cancelled = true;
    };
    // Apply the saved choice once when this surface mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surface]);

  const value = useMemo<I18nValue>(() => {
    return {
      locale,
      surface,
      t: (key) => translate(locale, key),
      tx: (src) => phrase(locale, src),
      errorText: (code, fallback) => errorText(locale, code, fallback),
      setLocale: (next) => {
        setLocaleState(next);
        writeLocaleCookies(surface, next);
        if (surface !== "auth") void syncSavedLanguage(surface, next);
      },
    };
  }, [locale, surface]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) {
    return {
      locale: "bn",
      surface: "auth",
      t: (key) => translate("bn", key),
      tx: (src) => phrase("bn", src),
      errorText: (code, fallback) => errorText("bn", code, fallback),
      setLocale: () => {},
    };
  }
  return value;
}
