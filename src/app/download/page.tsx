import type { Metadata } from "next";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  Globe,
  PlayCircle,
  ShieldCheck,
  Smartphone,
  Store,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Download KiranaMitra Android App (APK)",
  description:
    "Download the official KiranaMitra Android APK or install instantly in Chrome/iPhone — 3-day free trial, then only ₹199/month (₹6/day).",
};

const DEFAULT_APK_URL =
  "https://github.com/akashsb2005/kiranamitra/releases/download/v1.0/app-release.apk";

export default function DownloadPage() {
  const apkUrl = process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim() || DEFAULT_APK_URL;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 text-white px-4 py-8 flex items-center justify-center">
      <div className="w-full max-w-lg space-y-4">
        {/* Header Card */}
        <div className="rounded-3xl border border-teal-400/30 bg-white/10 backdrop-blur-md p-6 text-center shadow-2xl space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 shadow-lg">
            <Store className="h-8 w-8" />
          </div>

          <div className="space-y-1.5">
            <span className="inline-flex items-center rounded-full bg-amber-400/20 border border-amber-300/40 px-3 py-1 text-[11px] font-extrabold text-amber-200 uppercase tracking-wide">
              3-Day Free Trial · 3 ದಿನ ಉಚಿತ!
            </span>
            <h1 className="text-2xl font-black tracking-tight">
              Get KiranaMitra App
            </h1>
            <p className="text-sm font-bold text-teal-200">
              ಕಿರಾಣಿಮಿತ್ರ ಆಪ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ
            </p>
            <p className="text-xs text-slate-300">
              ₹199/month after trial — <strong className="text-amber-300">Only ₹6/day</strong> (less than a cup of tea!)
            </p>
          </div>

          {/* Primary 1-Tap APK Download Button */}
          <a
            href={apkUrl}
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 px-6 py-4 text-base font-black text-slate-950 shadow-[0_10px_28px_-8px_rgba(251,191,36,0.75)] hover:from-amber-200 hover:to-amber-400 active:scale-[0.98] transition-transform min-h-[56px]"
          >
            <Download className="h-5 w-5" />
            <span>Download Android APK (3.6 MB)</span>
          </a>

          {/* Calm Upfront Reassurance Box (prevents shock from Chrome APK warning!) */}
          <div className="rounded-2xl border border-emerald-400/40 bg-emerald-950/60 px-4 py-3 text-left text-[11.5px] leading-relaxed text-emerald-100 space-y-1">
            <p className="font-extrabold text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              100% Safe · Signed Official App (No Shock!)
            </p>
            <p>
              Because this APK is downloaded directly (outside Play Store), Chrome shows{" "}
              <em>&ldquo;File might be harmful&rdquo;</em> for every app. Just tap{" "}
              <strong>Download anyway</strong> — it is completely safe &amp; ad-free.
            </p>
            <p className="text-amber-200 font-semibold">
              Play Store ಹೊರಗಿನ ಆಪ್ ಆದ್ದರಿಂದ Chrome &lsquo;Download anyway&rsquo; ಕೇಳುತ್ತದೆ — ಇದು ಸಾಮಾನ್ಯ, ಆಪ್ 100% ಸುರಕ್ಷಿತ!
            </p>
          </div>
        </div>

        {/* Zero-Warning Instant Install Option (Chrome PWA / iPhone) */}
        <div className="rounded-3xl border border-cyan-400/35 bg-cyan-950/40 p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                <Globe className="h-4 w-4 text-cyan-300" />
                Zero-Warning Instant App (No APK Needed!)
              </h2>
              <p className="text-[11px] text-cyan-200 mt-0.5">
                Works on Android Chrome &amp; iPhone Safari — <strong>zero security warning!</strong>
              </p>
            </div>
          </div>
          <Link
            href="/login?mode=signup"
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-cyan-500 px-5 py-3 text-sm font-black text-slate-950 hover:bg-cyan-400 active:scale-[0.98] transition-transform min-h-[48px]"
          >
            Open App &amp; Start 3-Day Free Trial →
          </Link>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            In Chrome tap <strong>⋮ → Install app / Add to Home Screen</strong> (on iPhone tap{" "}
            <strong>Share → Add to Home Screen</strong>) to get the real home-screen icon with offline billing &amp; order alerts.
          </p>
        </div>

        {/* 3 Easy APK Install Steps */}
        <div className="rounded-3xl border border-white/15 bg-slate-900/80 p-5 space-y-2.5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-teal-300 flex items-center gap-1.5">
            <Smartphone className="h-4 w-4" />
            If Installing APK · ಸುಲಭ 3 ಹಂತಗಳು
          </h2>
          <ol className="space-y-2 text-xs text-slate-200">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Tap <strong>Download Android APK</strong> → tap <strong>Download anyway</strong> if asked.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Open <code>app-release.apk</code> → turn ON <strong>Allow from this source</strong> → tap <strong>Install</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Open app → pick <strong>ಕನ್ನಡ / English</strong> → create account in 30 seconds!
              </span>
            </li>
          </ol>
        </div>

        {/* Video Guide Button */}
        <Link
          href="/demo"
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-teal-400/35 bg-teal-900/40 px-4 py-3.5 text-xs font-extrabold text-teal-100 hover:bg-teal-900/65 transition min-h-[48px]"
        >
          <PlayCircle className="h-4 w-4 text-amber-300" />
          Watch Full Kannada Training Video (/demo)
        </Link>
      </div>
    </div>
  );
}
