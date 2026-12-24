"use client";

import { Languages } from "lucide-react";
import { LOCALES } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, setLocale } = useI18n();

  const toggle = () => {
    const idx = LOCALES.findIndex((l) => l.code === locale);
    const next = LOCALES[(idx + 1) % LOCALES.length];
    setLocale(next.code);
  };

  const current = LOCALES.find((l) => l.code === locale) ?? LOCALES[0];

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Switch language"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 active:scale-95 transition min-h-[38px]",
        className
      )}
    >
      <Languages className="h-4 w-4 text-teal-700 shrink-0" />
      <span>{current.nativeLabel}</span>
    </button>
  );
}

