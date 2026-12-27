import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Wraps the live production HTTPS KiranaMitra web app so Android & iOS
 * apps automatically get every new feature & bugfix immediately without
 * re-submitting to Play Store / App Store for minor updates.
 *
 * All native permissions (camera barcode scanning, UPI intents, WhatsApp,
 * vibration, notifications, offline fallback) are configured natively.
 */
const config: CapacitorConfig = {
  appId: "in.kiranamitra.app",
  appName: "KiranaMitra",
  webDir: "www",
  server: {
    url: "https://kiranamitra-omega.vercel.app",
    cleartext: false,
    errorPath: "index.html",
    allowNavigation: [
      "kiranamitra-omega.vercel.app",
      "*.supabase.co",
      "checkout.razorpay.com",
      "api.razorpay.com",
    ],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: "automatic",
    allowsLinkPreview: false,
    scrollEnabled: true,
  },
  plugins: {
    StatusBar: {
      backgroundColor: "#0f766e",
      style: "DARK",
      overlaysWebView: false,
    },
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: "#0f766e",
      androidScaleType: "CENTER_CROP",
      showSpinner: true,
      spinnerColor: "#ffffff",
    },
  },
};

export default config;
