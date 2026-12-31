"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Eye, ImagePlus, Palette, Sparkles, Trash2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { compressProductImage } from "@/lib/image-compress";
import { FEATURED_3D_THEMES, getShopTheme } from "@/lib/themes";
import { Animated3DBackground } from "@/components/ui/Animated3DBackground";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export function ThemePickerSection({
  shopId,
  initialPreset,
  initialBgUrl,
  isWritable,
}: {
  shopId: string;
  initialPreset?: string | null;
  initialBgUrl?: string | null;
  isWritable: boolean;
}) {
  const router = useRouter();
  const [preset, setPreset] = useState(getShopTheme(initialPreset).id);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [bgUrl, setBgUrl] = useState(initialBgUrl || "");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null);
    setUploading(true);
    try {
      const compressed = await compressProductImage(file, 1280, 0.78);
      if (compressed.size > 512 * 1024) {
        throw new Error("Image too large after compression. Try a simpler photo.");
      }
      const supabase = createClient();
      const path = `${shopId}/theme-bg-${Date.now()}.webp`;
      const { error: uploadErr } = await supabase.storage
        .from("product-images")
        .upload(path, compressed, { contentType: compressed.type, upsert: true });
      if (uploadErr) throw uploadErr;

      const {
        data: { publicUrl },
      } = supabase.storage.from("product-images").getPublicUrl(path);
      setBgUrl(publicUrl);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    setErr(null);
    setMsg(null);
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("shops")
        .update({
          theme_preset: preset,
          theme_bg_url: bgUrl.trim() || null,
        })
        .eq("id", shopId);
      if (error) throw error;
      setMsg("3D animated background saved! Applied to your workspace & QR storefront.");
      router.refresh();
    } catch (e) {
      setErr(
        e instanceof Error
          ? `${e.message} (Make sure migration 0009_shop_themes.sql was run in Supabase.)`
          : "Failed to save theme"
      );
    } finally {
      setSaving(false);
    }
  }

  const previewTheme = previewId ? getShopTheme(previewId) : null;

  return (
    <section className="card-3d rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
            <Palette className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              Top 10 3D Animated Backgrounds
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            </h3>
            <p className="text-[11px] text-slate-500">
              60fps GPU-friendly effects inspired by Apple, Stripe, Linear, React Bits &amp; Vanta.js.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPreviewId(preset)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-[11px] font-bold text-teal-800 hover:bg-teal-100 cursor-pointer"
        >
          <Eye className="h-3.5 w-3.5" />
          Full-Screen Preview
        </button>
      </div>

      {/* 10 World-Class 3D Animated Swatches */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-3">
        {FEATURED_3D_THEMES.map((t, idx) => {
          const active = preset === t.id && !bgUrl.trim();
          const shouldAnimate = active || hoveredId === t.id;
          return (
            <div
              key={t.id}
              onMouseEnter={() => setHoveredId(t.id)}
              onMouseLeave={() => setHoveredId((prev) => (prev === t.id ? null : prev))}
              className={`group relative overflow-hidden rounded-2xl border-2 transition min-h-[116px] ${
                active
                  ? "border-teal-500 ring-2 ring-teal-500/35 shadow-lg"
                  : "border-slate-200 hover:border-teal-300 shadow-sm"
              }`}
              style={{ backgroundImage: t.background }}
            >
              <Animated3DBackground
                preset={t.id}
                contained
                animate={shouldAnimate}
              />

              {/* Subtle legibility scrim */}
              <div
                aria-hidden
                className={`absolute inset-0 z-[1] ${
                  t.isDark
                    ? "bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-slate-950/30"
                    : "bg-gradient-to-t from-white/70 via-white/15 to-white/30"
                }`}
              />

              <button
                type="button"
                onClick={() => {
                  setPreset(t.id);
                  setBgUrl("");
                }}
                className="relative z-10 flex h-full w-full flex-col justify-between p-3.5 text-left cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-black ${
                          t.isDark
                            ? "bg-white/20 text-white"
                            : "bg-slate-900/10 text-slate-800"
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                          t.isDark
                            ? "bg-slate-900/60 text-teal-200"
                            : "bg-white/80 text-slate-700"
                        }`}
                      >
                        {t.isDark ? "Dark 3D" : "Light 3D"}
                      </span>
                      {shouldAnimate && (
                        <span className="rounded-full bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                          LIVE
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-1.5 text-sm font-extrabold leading-tight ${
                        t.isDark ? "text-white" : "text-slate-900"
                      }`}
                    >
                      {t.label}
                    </p>
                  </div>

                  {active ? (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-500 text-white shadow shrink-0">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  ) : null}
                </div>

                <div className="mt-3 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <p
                      className={`text-[11px] font-medium leading-snug ${
                        t.isDark ? "text-slate-100/90" : "text-slate-700"
                      }`}
                    >
                      {t.description}
                    </p>
                    <p
                      className={`mt-0.5 text-[10px] font-bold ${
                        t.isDark ? "text-teal-200/85" : "text-teal-800"
                      }`}
                    >
                      Inspired by {t.inspiredBy}
                    </p>
                  </div>
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewId(t.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.stopPropagation();
                        setPreviewId(t.id);
                      }
                    }}
                    title="Preview full screen"
                    className={`shrink-0 rounded-lg p-1.5 transition ${
                      t.isDark
                        ? "bg-white/15 text-white hover:bg-white/25"
                        : "bg-slate-900/10 text-slate-800 hover:bg-slate-900/20"
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            </div>
          );
        })}
      </div>

      {/* Custom Background Upload / URL */}
      <div className="border-t border-slate-200/70 pt-3 space-y-2.5">
        <p className="text-xs font-bold text-slate-700">Or use a custom background photo</p>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            placeholder="https://example.com/your-shop-background.jpg"
            value={bgUrl}
            onChange={(e) => setBgUrl(e.target.value)}
          />
          <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0 min-h-[44px]">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUpload}
              disabled={uploading || !isWritable}
            />
            <ImagePlus className="h-4 w-4 text-teal-700" />
            <span>{uploading ? "Uploading..." : "Upload Photo"}</span>
          </label>
          {bgUrl && (
            <Button
              variant="outline"
              onClick={() => setBgUrl("")}
              title="Clear custom image"
            >
              <Trash2 className="h-4 w-4 text-red-600" />
            </Button>
          )}
        </div>
      </div>

      {err && <p className="text-xs font-medium text-red-600">{err}</p>}
      {msg && <p className="text-xs font-semibold text-teal-700">{msg}</p>}

      <Button onClick={handleSave} disabled={saving || uploading || !isWritable}>
        {saving ? "Saving..." : "Apply 3D Background"}
      </Button>

      {/* Full-Screen Live Preview Modal */}
      {previewTheme && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundImage: previewTheme.background }}
        >
          <Animated3DBackground preset={previewTheme.id} animate />
          <div className="relative z-10 w-full max-w-md card-3d rounded-3xl p-6 text-center space-y-4">
            <button
              type="button"
              onClick={() => setPreviewId(null)}
              className="absolute right-3 top-3 rounded-xl p-2 text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-teal-800">
              <Sparkles className="h-3 w-3" /> Live 60fps 3D Preview
            </span>
            <div>
              <h4 className="text-xl font-black text-slate-900">{previewTheme.label}</h4>
              <p className="mt-1 text-xs text-slate-600">
                {previewTheme.description} · Inspired by {previewTheme.inspiredBy}
              </p>
            </div>
            <p className="text-[11px] text-slate-500">
              Move your mouse or finger across the screen to see subtle interactive depth!
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setPreviewId(null)}
              >
                Close
              </Button>
              <Button
                className="flex-1"
                onClick={() => {
                  setPreset(previewTheme.id);
                  setBgUrl("");
                  setPreviewId(null);
                }}
              >
                Select This Theme
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
