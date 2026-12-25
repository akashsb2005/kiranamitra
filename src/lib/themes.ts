import type React from "react";

export interface ShopThemePreset {
  id: string;
  label: string;
  description: string;
  /** CSS background value for the main canvas */
  background: string;
  /** Subtle swatch preview classes / CSS */
  isDark: boolean;
  orbA: string;
  orbB: string;
  accentHex: string;
}

export const SHOP_THEMES: ReadonlyArray<ShopThemePreset> = [
  {
    id: "fresh_teal",
    label: "Fresh Teal 3D",
    description: "Clean modern grocery glow",
    background:
      "radial-gradient(at 10% 15%, rgba(20, 184, 166, 0.16) 0px, transparent 48%), radial-gradient(at 90% 85%, rgba(245, 158, 11, 0.14) 0px, transparent 45%), linear-gradient(135deg, #f0fdfa 0%, #f8fafc 50%, #ecfeff 100%)",
    isDark: false,
    orbA: "rgba(13, 148, 136, 0.22)",
    orbB: "rgba(245, 158, 11, 0.18)",
    accentHex: "#0f766e",
  },
  {
    id: "saffron_sunrise",
    label: "Saffron Sunrise",
    description: "Warm festive Indian market vibe",
    background:
      "radial-gradient(at 15% 10%, rgba(251, 146, 60, 0.22) 0px, transparent 50%), radial-gradient(at 85% 90%, rgba(250, 204, 21, 0.18) 0px, transparent 48%), linear-gradient(135deg, #fff7ed 0%, #fefce8 55%, #fffbeb 100%)",
    isDark: false,
    orbA: "rgba(234, 88, 12, 0.2)",
    orbB: "rgba(245, 158, 11, 0.22)",
    accentHex: "#c2410c",
  },
  {
    id: "emerald_garden",
    label: "Emerald Organic",
    description: "Fresh vegetables & organic feel",
    background:
      "radial-gradient(at 20% 20%, rgba(16, 185, 129, 0.2) 0px, transparent 48%), radial-gradient(at 80% 80%, rgba(132, 204, 22, 0.16) 0px, transparent 46%), linear-gradient(135deg, #ecfdf5 0%, #f7fee7 50%, #f0fdf4 100%)",
    isDark: false,
    orbA: "rgba(5, 150, 105, 0.2)",
    orbB: "rgba(101, 163, 13, 0.18)",
    accentHex: "#047857",
  },
  {
    id: "royal_aurora",
    label: "Royal Indigo 3D",
    description: "Sleek modern fintech aesthetic",
    background:
      "radial-gradient(at 12% 18%, rgba(99, 102, 241, 0.22) 0px, transparent 48%), radial-gradient(at 88% 82%, rgba(236, 72, 153, 0.14) 0px, transparent 48%), linear-gradient(135deg, #eef2ff 0%, #f8fafc 50%, #fdf2f8 100%)",
    isDark: false,
    orbA: "rgba(79, 70, 229, 0.2)",
    orbB: "rgba(219, 39, 119, 0.15)",
    accentHex: "#4338ca",
  },
  {
    id: "midnight_glass",
    label: "Midnight 3D Glass",
    description: "Premium dark aurora theme",
    background:
      "radial-gradient(at 15% 15%, rgba(20, 184, 166, 0.28) 0px, transparent 45%), radial-gradient(at 85% 25%, rgba(99, 102, 241, 0.28) 0px, transparent 45%), radial-gradient(at 50% 90%, rgba(245, 158, 11, 0.16) 0px, transparent 45%), linear-gradient(135deg, #020617 0%, #0f172a 55%, #111827 100%)",
    isDark: true,
    orbA: "rgba(45, 212, 191, 0.22)",
    orbB: "rgba(129, 140, 248, 0.24)",
    accentHex: "#14b8a6",
  },
  {
    id: "minimal_slate",
    label: "Minimal Clean",
    description: "Ultra-simple light workspace",
    background: "linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)",
    isDark: false,
    orbA: "rgba(148, 163, 184, 0.12)",
    orbB: "rgba(148, 163, 184, 0.08)",
    accentHex: "#334155",
  },
];

export function getShopTheme(presetId?: string | null): ShopThemePreset {
  return SHOP_THEMES.find((t) => t.id === presetId) ?? SHOP_THEMES[0];
}

export function getThemeBackgroundStyle(
  presetId?: string | null,
  customBgUrl?: string | null
): React.CSSProperties {
  const theme = getShopTheme(presetId);
  if (customBgUrl && /^https?:\/\//i.test(customBgUrl.trim())) {
    const safeUrl = customBgUrl.trim().replace(/"/g, "%22");
    return {
      backgroundImage: `linear-gradient(${
        theme.isDark ? "rgba(2,6,23,0.68), rgba(15,23,42,0.72)" : "rgba(248,250,252,0.76), rgba(255,255,255,0.82)"
      }), url("${safeUrl}")`,
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundAttachment: "fixed",
    };
  }
  return {
    backgroundImage: theme.background,
    backgroundAttachment: "fixed",
  };
}
