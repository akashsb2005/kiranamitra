import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Isolated Platform Admin Android App (separate package ID & WebView storage).
 * Never mixes cookies or sessions with the shop-owner app (in.kiranamitra.app).
 * Only for the platform admin — do not share publicly with shop owners.
 */
const config: CapacitorConfig = {
  appId: "in.kiranamitra.admin",
  appName: "KM Admin",
  webDir: "www",
  server: {
    url: "https://kiranamitra-omega.vercel.app/admin/login",
    cleartext: false,
    errorPath: "index.html",
    allowNavigation: ["kiranamitra-omega.vercel.app", "*.supabase.co"],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    StatusBar: {
      backgroundColor: "#020617",
      style: "LIGHT",
      overlaysWebView: false,
    },
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: "#020617",
      androidScaleType: "CENTER_CROP",
      showSpinner: true,
      spinnerColor: "#2dd4bf",
    },
  },
};

export default config;
