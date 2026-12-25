"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ImagePlus, Palette, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { compressProductImage } from "@/lib/image-compress";
import { SHOP_THEMES } from "@/lib/themes";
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
  const [preset, setPreset] = useState(initialPreset || "fresh_teal");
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
      setMsg("Background saved! Applied to your workspace & QR storefront.");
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

  return (
    <section className="card-3d rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
          <Palette className="h-4 w-4" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Website Background &amp; 3D Theme
          </h3>
          <p className="text-[11px] text-slate-500">
            Updates both your owner dashboard and your public customer QR website.
          </p>
        </div>
      </div>

      {/* Preset swatches */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {SHOP_THEMES.map((t) => {
          const active = preset === t.id && !bgUrl.trim();
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setPreset(t.id);
                setBgUrl("");
              }}
              className={`group relative overflow-hidden rounded-xl border-2 p-3 text-left transition min-h-[78px] ${
                active
                  ? "border-teal-600 ring-2 ring-teal-500/30"
                  : "border-slate-200 hover:border-slate-300"
              }`}
              style={{ backgroundImage: t.background }}
            >
              <div className="flex items-start justify-between gap-1">
                <span
                  className={`text-xs font-extrabold ${
                    t.isDark ? "text-white" : "text-slate-900"
                  }`}
                >
                  {t.label}
                </span>
                {active && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-white shrink-0">
                    <Check className="h-3 w-3" />
                  </span>
                )}
              </div>
              <p
                className={`mt-1 text-[10px] leading-tight ${
                  t.isDark ? "text-slate-300" : "text-slate-600"
                }`}
              >
                {t.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Custom Background Upload / URL */}
      <div className="border-t border-slate-200/70 pt-3 space-y-2.5">
        <p className="text-xs font-bold text-slate-700">Or use a custom background image</p>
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
        {saving ? "Saving..." : "Apply Background Theme"}
      </Button>
    </section>
  );
}
