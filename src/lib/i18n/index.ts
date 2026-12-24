import en from "./messages/en.json";
import kn from "./messages/kn.json";
import type { Locale } from "@/types/database";

export type Messages = typeof en;

/**
 * Add future languages (e.g., hi, ta, te) simply by importing their JSON file
 * and registering them in LOCALES and dictionaries below.
 */
export const LOCALES: ReadonlyArray<{ code: Locale; label: string; nativeLabel: string }> = [
  { code: "en", label: "English", nativeLabel: "English" },
  { code: "kn", label: "Kannada", nativeLabel: "ಕನ್ನಡ" },
];

export const DEFAULT_LOCALE: Locale = "en";

const dictionaries: Record<Locale, Messages> = {
  en,
  kn,
};

export function isValidLocale(value: unknown): value is Locale {
  return value === "en" || value === "kn";
}

export function getDictionary(locale: Locale): Messages {
  return dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
}

export function translate(
  locale: Locale,
  key: string,
  params?: Record<string, string | number>
): string {
  const dict = getDictionary(locale);
  const parts = key.split(".");
  let current: unknown = dict;

  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      // Fallback to English dictionary
      let fallback: unknown = dictionaries.en;
      for (const fp of parts) {
        if (fallback && typeof fallback === "object" && fp in fallback) {
          fallback = (fallback as Record<string, unknown>)[fp];
        } else {
          return key;
        }
      }
      current = fallback;
      break;
    }
  }

  let template = typeof current === "string" ? current : key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      template = template.replaceAll(`{${k}}`, String(v));
    }
  }
  return template;
}

