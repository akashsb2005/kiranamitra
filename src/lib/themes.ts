import type React from "react";

export type Animation3DType =
  | "silk_waves"
  | "aurora_borealis"
  | "liquid_chrome"
  | "cosmic_galaxy"
  | "neural_net"
  | "cyber_grid"
  | "prism_beams"
  | "ocean_caustics"
  | "floating_spheres"
  | "saffron_lotus";

export interface ShopThemePreset {
  id: string;
  label: string;
  tagline: string;
  description: string;
  inspiredBy: string;
  animationType: Animation3DType;
  /** Instant CSS fallback gradient before canvas paints */
  background: string;
  isDark: boolean;
  orbA: string;
  orbB: string;
  accentHex: string;
  /** Whether to show in the curated Top 10 3D picker */
  featured?: boolean;
}

/**
 * Top 10 World-Class 3D Animated Backgrounds
 * Curated from leading modern web aesthetics (Apple, Stripe, Linear, Vercel,
 * React Bits & Vanta.js) — built with a zero-dependency 60fps Canvas engine
 * optimized for Indian 4G networks & Android WebView APKs.
 */
export const SHOP_THEMES: ReadonlyArray<ShopThemePreset> = [
  {
    id: "silk_waves",
    label: "Liquid Silk 3D",
    tagline: "Luxury Satin Mesh",
    description: "Flowing translucent 3D silk ribbons with specular sheen",
    inspiredBy: "Apple & React Bits Silk",
    animationType: "silk_waves",
    background:
      "radial-gradient(at 20% 20%, rgba(20, 184, 166, 0.35) 0px, transparent 52%), radial-gradient(at 80% 80%, rgba(99, 102, 241, 0.32) 0px, transparent 52%), linear-gradient(135deg, #06131f 0%, #0b2434 50%, #10172f 100%)",
    isDark: true,
    orbA: "rgba(45, 212, 191, 0.28)",
    orbB: "rgba(129, 140, 248, 0.26)",
    accentHex: "#0d9488",
    featured: true,
  },
  {
    id: "aurora_borealis",
    label: "Aurora Borealis 3D",
    tagline: "Northern Lights",
    description: "Glowing curtains of emerald, cyan & violet light",
    inspiredBy: "Linear & Vercel Shaders",
    animationType: "aurora_borealis",
    background:
      "radial-gradient(at 15% 15%, rgba(16, 185, 129, 0.32) 0px, transparent 48%), radial-gradient(at 85% 20%, rgba(139, 92, 246, 0.34) 0px, transparent 48%), linear-gradient(180deg, #030712 0%, #061a24 55%, #090d1f 100%)",
    isDark: true,
    orbA: "rgba(16, 185, 129, 0.3)",
    orbB: "rgba(139, 92, 246, 0.28)",
    accentHex: "#10b981",
    featured: true,
  },
  {
    id: "liquid_chrome",
    label: "Liquid Chrome 3D",
    tagline: "Mercury Iridescence",
    description: "Morphing metallic fluid blobs with prismatic reflections",
    inspiredBy: "React Bits Liquid Chrome",
    animationType: "liquid_chrome",
    background:
      "radial-gradient(at 30% 25%, rgba(56, 189, 248, 0.28) 0px, transparent 50%), radial-gradient(at 75% 75%, rgba(232, 121, 249, 0.24) 0px, transparent 50%), linear-gradient(135deg, #0a0f1c 0%, #141b2d 55%, #0f172a 100%)",
    isDark: true,
    orbA: "rgba(56, 189, 248, 0.26)",
    orbB: "rgba(232, 121, 249, 0.22)",
    accentHex: "#0ea5e9",
    featured: true,
  },
  {
    id: "cosmic_galaxy",
    label: "Cosmic Galaxy 3D",
    tagline: "Starfield Warp",
    description: "3D flying starfield gliding through rotating nebula clouds",
    inspiredBy: "Three.js Galaxy",
    animationType: "cosmic_galaxy",
    background:
      "radial-gradient(at 50% 45%, rgba(124, 58, 237, 0.32) 0px, transparent 55%), radial-gradient(at 20% 80%, rgba(14, 165, 233, 0.24) 0px, transparent 50%), linear-gradient(135deg, #02030a 0%, #09061a 55%, #050a18 100%)",
    isDark: true,
    orbA: "rgba(167, 139, 250, 0.28)",
    orbB: "rgba(56, 189, 248, 0.25)",
    accentHex: "#7c3aed",
    featured: true,
  },
  {
    id: "neural_net",
    label: "Neural Net 3D",
    tagline: "Interactive Mesh",
    description: "Glowing 3D particle nodes linked with live energy lines",
    inspiredBy: "Vanta.js NET",
    animationType: "neural_net",
    background:
      "radial-gradient(at 15% 25%, rgba(45, 212, 191, 0.22) 0px, transparent 52%), radial-gradient(at 85% 75%, rgba(59, 130, 246, 0.25) 0px, transparent 52%), linear-gradient(135deg, #040c18 0%, #0a192f 60%, #071222 100%)",
    isDark: true,
    orbA: "rgba(45, 212, 191, 0.26)",
    orbB: "rgba(59, 130, 246, 0.26)",
    accentHex: "#06b6d4",
    featured: true,
  },
  {
    id: "cyber_grid",
    label: "Holo Horizon 3D",
    tagline: "Infinite Grid",
    description: "Receding 3D perspective floor flowing to a radiant sun",
    inspiredBy: "Synthwave / Tron 3D",
    animationType: "cyber_grid",
    background:
      "radial-gradient(at 50% 42%, rgba(244, 63, 94, 0.34) 0px, transparent 48%), radial-gradient(at 50% 60%, rgba(168, 85, 247, 0.28) 0px, transparent 55%), linear-gradient(180deg, #0b0618 0%, #1c0b30 55%, #090412 100%)",
    isDark: true,
    orbA: "rgba(244, 63, 94, 0.26)",
    orbB: "rgba(168, 85, 247, 0.28)",
    accentHex: "#e11d48",
    featured: true,
  },
  {
    id: "prism_beams",
    label: "Prism Beams 3D",
    tagline: "Volumetric Light",
    description: "Diagonal glossy light beams with soft optical bloom",
    inspiredBy: "Stripe & React Bits Beams",
    animationType: "prism_beams",
    background:
      "radial-gradient(at 10% 10%, rgba(99, 102, 241, 0.3) 0px, transparent 48%), radial-gradient(at 88% 82%, rgba(20, 184, 166, 0.26) 0px, transparent 50%), linear-gradient(135deg, #070b1a 0%, #111633 50%, #091d26 100%)",
    isDark: true,
    orbA: "rgba(99, 102, 241, 0.28)",
    orbB: "rgba(20, 184, 166, 0.24)",
    accentHex: "#4f46e5",
    featured: true,
  },
  {
    id: "ocean_caustics",
    label: "Ocean Waves 3D",
    tagline: "Deep Fluid Mesh",
    description: "Layered 3D sinusoidal wave crests with sunlit reflections",
    inspiredBy: "Vanta.js WAVES",
    animationType: "ocean_caustics",
    background:
      "radial-gradient(at 30% 15%, rgba(56, 189, 248, 0.32) 0px, transparent 50%), radial-gradient(at 80% 90%, rgba(15, 118, 110, 0.34) 0px, transparent 50%), linear-gradient(180deg, #022038 0%, #053554 55%, #02182b 100%)",
    isDark: true,
    orbA: "rgba(56, 189, 248, 0.28)",
    orbB: "rgba(20, 184, 166, 0.26)",
    accentHex: "#0284c7",
    featured: true,
  },
  {
    id: "floating_spheres",
    label: "Pearl Glass 3D",
    tagline: "Light Spatial Orbs",
    description: "Bright frosted 3D glass spheres drifting on soft pearl",
    inspiredBy: "Apple visionOS Light",
    animationType: "floating_spheres",
    background:
      "radial-gradient(at 15% 15%, rgba(20, 184, 166, 0.18) 0px, transparent 48%), radial-gradient(at 85% 20%, rgba(99, 102, 241, 0.16) 0px, transparent 48%), radial-gradient(at 50% 90%, rgba(244, 114, 182, 0.14) 0px, transparent 50%), linear-gradient(135deg, #f8fafc 0%, #eef6ff 50%, #f0fdfa 100%)",
    isDark: false,
    orbA: "rgba(13, 148, 136, 0.2)",
    orbB: "rgba(99, 102, 241, 0.18)",
    accentHex: "#0f766e",
    featured: true,
  },
  {
    id: "saffron_lotus",
    label: "Royal Saffron 3D",
    tagline: "Festive Gold Silk",
    description: "Warm floating golden bokeh & sunlit saffron silk waves",
    inspiredBy: "Festive Indian Luxury",
    animationType: "saffron_lotus",
    background:
      "radial-gradient(at 15% 12%, rgba(251, 146, 60, 0.24) 0px, transparent 50%), radial-gradient(at 85% 88%, rgba(250, 204, 21, 0.24) 0px, transparent 50%), linear-gradient(135deg, #fff7ed 0%, #fefce8 55%, #fff1f2 100%)",
    isDark: false,
    orbA: "rgba(234, 88, 12, 0.2)",
    orbB: "rgba(245, 158, 11, 0.22)",
    accentHex: "#c2410c",
    featured: true,
  },
];

// Backward-compatibility map for earlier preset IDs stored in DB
const LEGACY_THEME_MAP: Record<string, string> = {
  fresh_teal: "floating_spheres",
  saffron_sunrise: "saffron_lotus",
  emerald_garden: "aurora_borealis",
  royal_aurora: "prism_beams",
  midnight_glass: "silk_waves",
  minimal_slate: "floating_spheres",
};

export const FEATURED_3D_THEMES = SHOP_THEMES.filter((t) => t.featured);

export function getShopTheme(presetId?: string | null): ShopThemePreset {
  if (!presetId) return SHOP_THEMES[0];
  const direct = SHOP_THEMES.find((t) => t.id === presetId);
  if (direct) return direct;
  const mappedId = LEGACY_THEME_MAP[presetId];
  if (mappedId) {
    return SHOP_THEMES.find((t) => t.id === mappedId) ?? SHOP_THEMES[0];
  }
  return SHOP_THEMES[0];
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
        theme.isDark
          ? "rgba(2,6,23,0.68), rgba(15,23,42,0.72)"
          : "rgba(248,250,252,0.76), rgba(255,255,255,0.82)"
      }), url("${safeUrl}")`,
      backgroundSize: "cover",
      backgroundPosition: "center",
    };
  }
  return {
    backgroundImage: theme.background,
  };
}
