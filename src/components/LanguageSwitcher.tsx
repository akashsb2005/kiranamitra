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
        "inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-xs hover:border-teal-300 hover:bg-teal-50/40 active:scale-95 transition min-h-[38px] cursor-pointer",
        className
      )}
    >
      <Languages className="h-3.5 w-3.5 text-teal-700 shrink-0" />
      <span>{current.nativeLabel}</span>
    </button>
  );
}
