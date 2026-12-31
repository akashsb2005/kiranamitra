export type DemoAudience = "START" | "OWNER" | "CUSTOMER";
export type DemoLang = "en" | "kn" | "both";

export interface DemoChapter {
  id: string;
  number: string;
  audience: DemoAudience;
  durationSec: number;
  titleEn: string;
  titleKn: string;
  whereToTapEn: string;
  whereToTapKn: string;
  narrationEn: string;
  narrationKn: string;
  stepsEn: string[];
  stepsKn: string[];
  accent: string;
  accentSoft: string;
  scene:
    | "apk_download"
    | "apk_install"
    | "first_open_lang"
    | "create_account"
    | "signin_remember"
    | "onboarding"
    | "dashboard"
    | "products_add"
    | "products_barcode"
    | "stock_in_batches"
    | "stock_tabs_out"
    | "billing_cart"
    | "billing_pay_history"
    | "qr_poster"
    | "customer_scan"
    | "customer_pay"
    | "customer_portal"
    | "owner_qr_orders"
    | "owner_phone_orders"
    | "dual_bills"
    | "udhaar_360"
    | "reports_settings";
}

export const DEMO_CHAPTERS: ReadonlyArray<DemoChapter> = [
  {
    id: "apk_download",
    number: "01",
    audience: "START",
    durationSec: 12,
    titleEn: "Download the KiranaMitra APK",
    titleKn: "ಕಿರಾಣಿಮಿತ್ರ APK ಫೈಲ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ",
    whereToTapEn: "Open WhatsApp link → Tap 'Download APK'",
    whereToTapKn: "WhatsApp ಲಿಂಕ್ ತೆರೆಯಿರಿ → 'Download APK' ಒತ್ತಿ",
    narrationEn:
      "First, tap the KiranaMitra APK link sent to you on WhatsApp. Your phone downloads the file safely. If Chrome asks 'File might be harmful', tap 'Download anyway' — it is normal for apps outside the Play Store.",
    narrationKn:
      "ಮೊದಲು WhatsApp ನಲ್ಲಿ ಬಂದ ಕಿರಾಣಿಮಿತ್ರ APK ಲಿಂಕ್ ಒತ್ತಿ. ಫೈಲ್ ಡೌನ್‌ಲೋಡ್ ಆಗುತ್ತದೆ. ಕ್ರೋಮ್ 'Download anyway' ಕೇಳಿದರೆ ಚಿಂತೆ ಬೇಡ, ಅದನ್ನು ಒತ್ತಿ — ಪ್ಲೇ ಸ್ಟೋರ್ ಹೊರಗಿನ ಆಪ್‌ಗೆ ಇದು ಸಾಮಾನ್ಯ.",
    stepsEn: [
      "1. Tap the APK link on WhatsApp / browser",
      "2. Tap 'Download anyway' if prompted",
      "3. Wait until download reaches 100%",
    ],
    stepsKn: [
      "1. WhatsApp ನಲ್ಲಿ ಬಂದ APK ಲಿಂಕ್ ಒತ್ತಿ",
      "2. ಕೇಳಿದರೆ 'Download anyway' ಒತ್ತಿ",
      "3. ಡೌನ್‌ಲೋಡ್ 100% ಮುಗಿಯುವವರೆಗೆ ಕಾಯಿರಿ",
    ],
    accent: "#10b981",
    accentSoft: "rgba(16, 185, 129, 0.24)",
    scene: "apk_download",
  },
  {
    id: "apk_install",
    number: "02",
    audience: "START",
    durationSec: 12,
    titleEn: "Install the App on Your Android Phone",
    titleKn: "ಆಂಡ್ರಾಯ್ಡ್ ಫೋನ್‌ನಲ್ಲಿ ಆಪ್ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ",
    whereToTapEn: "Tap downloaded APK → Settings → Allow → Install",
    whereToTapKn: "ಡೌನ್‌ಲೋಡ್ ಆದ APK ಒತ್ತಿ → Allow → Install ಒತ್ತಿ",
    narrationEn:
      "Pull down the top notification bar and tap the downloaded KiranaMitra APK file. If Android asks permission, turn ON 'Allow from this source', go back, and tap 'Install'. Then tap 'Open' — the icon stays on your home screen!",
    narrationKn:
      "ಫೋನ್ ಮೇಲ್ಭಾಗ ಎಳೆದು ಡೌನ್‌ಲೋಡ್ ಆದ APK ಫೈಲ್ ಒತ್ತಿ. 'Allow from this source' ಆನ್ ಮಾಡಿ, ಹಿಂದೆ ಬಂದು 'Install' ಒತ್ತಿ. ನಂತರ 'Open' ಒತ್ತಿದರೆ ಆಪ್ ನಿಮ್ಮ ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ ಇರುತ್ತದೆ!",
    stepsEn: [
      "1. Tap KiranaMitra-Release.apk from Downloads",
      "2. Turn ON 'Allow from this source' (first time)",
      "3. Tap 'Install', then tap 'Open'",
    ],
    stepsKn: [
      "1. Downloads ನಿಂದ KiranaMitra APK ಒತ್ತಿ",
      "2. 'Allow from this source' ಆನ್ ಮಾಡಿ",
      "3. 'Install' ಒತ್ತಿ, ನಂತರ 'Open' ಒತ್ತಿ",
    ],
    accent: "#14b8a6",
    accentSoft: "rgba(20, 184, 166, 0.24)",
    scene: "apk_install",
  },
  {
    id: "first_open_lang",
    number: "03",
    audience: "START",
    durationSec: 11,
    titleEn: "First Open: Choose English or ಕನ್ನಡ",
    titleKn: "ಮೊದಲ ಬಾರಿ ತೆರೆದಾಗ: ಭಾಷೆ ಆರಿಸಿ",
    whereToTapEn: "Top-right corner → Tap 'EN' or 'ಕನ್ನಡ'",
    whereToTapKn: "ಮೇಲಿನ ಬಲಭಾಗ → 'EN' ಅಥವಾ 'ಕನ್ನಡ' ಒತ್ತಿ",
    narrationEn:
      "When KiranaMitra opens, look at the top-right corner. You can switch between English and Kannada anytime in one tap. Every screen, menu, and button changes to your comfortable language immediately.",
    narrationKn:
      "ಕಿರಾಣಿಮಿತ್ರ ತೆರೆದ ತಕ್ಷಣ ಮೇಲಿನ ಬಲಭಾಗದಲ್ಲಿ 'EN' ಮತ್ತು 'ಕನ್ನಡ' ಬಟನ್ ಇರುತ್ತದೆ. 1 ಟ್ಯಾಪ್‌ನಲ್ಲಿ ನಿಮಗೆ ಸುಲಭವಾದ ಭಾಷೆಯನ್ನು ಯಾವಾಗ ಬೇಕಾದರೂ ಬದಲಾಯಿಸಬಹುದು!",
    stepsEn: [
      "1. Tap the KiranaMitra icon on your phone",
      "2. Pick English or ಕನ್ನಡ at top-right",
      "3. Tap 'Start 3-day free trial'",
    ],
    stepsKn: [
      "1. ಫೋನ್‌ನಲ್ಲಿ ಕಿರಾಣಿಮಿತ್ರ ಐಕಾನ್ ಒತ್ತಿ",
      "2. ಮೇಲೆ ಬಲಭಾಗದಲ್ಲಿ ಕನ್ನಡ / English ಆರಿಸಿ",
      "3. 'Start 3-day free trial' ಒತ್ತಿ",
    ],
    accent: "#06b6d4",
    accentSoft: "rgba(6, 182, 212, 0.24)",
    scene: "first_open_lang",
  },
  {
    id: "create_account",
    number: "04",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "Create Your New Owner Account",
    titleKn: "ಹೊಸ ಮಾಲೀಕರ ಖಾತೆ ತೆರೆಯಿರಿ",
    whereToTapEn: "Login page → 'Sign Up' tab → Fill 3 boxes → Submit",
    whereToTapKn: "ಲಾಗಿನ್ ಪುಟ → 'Sign Up' ಟ್ಯಾಬ್ → 3 ಬಾಕ್ಸ್ ತುಂಬಿ",
    narrationEn:
      "On the Sign Up tab, enter just three things: your Full Name, your Email address, and a simple Password you remember. No waiting for email links! Tap Create Account and it takes you straight to Shop Setup.",
    narrationKn:
      "Sign Up ಟ್ಯಾಬ್‌ನಲ್ಲಿ ಕೇವಲ 3 ವಿಷಯ ಹಾಕಿ: ನಿಮ್ಮ ಹೆಸರು, ಇಮೇಲ್ ಮತ್ತು ನೆನಪಿಟ್ಟುಕೊಳ್ಳುವ ಸುಲಭ ಪಾಸ್‌ವರ್ಡ್. ಇಮೇಲ್ ಲಿಂಕ್‌ಗಾಗಿ ಕಾಯಬೇಕಿಲ್ಲ! Create Account ಒತ್ತಿದರೆ ನೇರವಾಗಿ ಅಂಗಡಿ ಸೆಟಪ್‌ಗೆ ಹೋಗುತ್ತದೆ.",
    stepsEn: [
      "1. Enter Full Name (e.g. Ramesh Shetty)",
      "2. Enter Email & a simple Password",
      "3. Tap 'Create Account' — instant entry!",
    ],
    stepsKn: [
      "1. ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು ಬರೆಯಿರಿ",
      "2. ಇಮೇಲ್ ಮತ್ತು ಸುಲಭ ಪಾಸ್‌ವರ್ಡ್ ಹಾಕಿ",
      "3. 'Create Account' ಒತ್ತಿ — ತಕ್ಷಣ ಒಳಗೆ!",
    ],
    accent: "#0ea5e9",
    accentSoft: "rgba(14, 165, 233, 0.24)",
    scene: "create_account",
  },
  {
    id: "signin_remember",
    number: "05",
    audience: "OWNER",
    durationSec: 11,
    titleEn: "Returning Owners: Sign In Once",
    titleKn: "ಹಳೆ ಮಾಲೀಕರು: ಒಮ್ಮೆ ಲಾಗಿನ್ ಮಾಡಿದರೆ ಸಾಕು",
    whereToTapEn: "Login page → 'Sign In' tab → Email + Password",
    whereToTapKn: "ಲಾಗಿನ್ ಪುಟ → 'Sign In' ಟ್ಯಾಬ್ → ಇಮೇಲ್ + ಪಾಸ್‌ವರ್ಡ್",
    narrationEn:
      "Already have an account? Tap the Sign In tab, enter your email and password, and you jump straight into your Dashboard — it never asks you to fill shop details again. Closing the app keeps you signed in automatically!",
    narrationKn:
      "ಈಗಾಗಲೇ ಖಾತೆ ಇದ್ದರೆ 'Sign In' ಒತ್ತಿ, ಇಮೇಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ಹಾಕಿ. ನೇರವಾಗಿ ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯುತ್ತದೆ — ಅಂಗಡಿ ವಿವರ ಮತ್ತೆ ಕೇಳುವುದಿಲ್ಲ. ಆಪ್ ಮುಚ್ಚಿದರೂ ಲಾಗ್‌ಔಟ್ ಆಗುವುದಿಲ್ಲ!",
    stepsEn: [
      "1. Enter your registered Email & Password",
      "2. Goes directly to your own Dashboard",
      "3. App remembers login for 1 full year",
    ],
    stepsKn: [
      "1. ನಿಮ್ಮ ಇಮೇಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ಹಾಕಿ",
      "2. ನೇರವಾಗಿ ನಿಮ್ಮದೇ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯುತ್ತದೆ",
      "3. ಆಪ್ ಮುಚ್ಚಿದರೂ ಲಾಗಿನ್ ಸೇವ್ ಆಗಿರುತ್ತದೆ",
    ],
    accent: "#6366f1",
    accentSoft: "rgba(99, 102, 241, 0.24)",
    scene: "signin_remember",
  },
  {
    id: "onboarding",
    number: "06",
    audience: "OWNER",
    durationSec: 13,
    titleEn: "First-Time Shop Setup (All Fields)",
    titleKn: "ಮೊದಲ ಬಾರಿ ಅಂಗಡಿ ಮಾಹಿತಿ ತುಂಬಿ",
    whereToTapEn: "Onboarding → Shop Name, Type, Link, Phone & UPI",
    whereToTapKn: "ಸೆಟಪ್ → ಹೆಸರು, ಅಂಗಡಿ ಪ್ರಕಾರ, ಲಿಂಕ್, ಫೋನ್, UPI",
    narrationEn:
      "Type your Shop Name (and optional Kannada name). Pick your Shop Type — like Grocery, Wholesale Spice, Wholesale Stationery, Textiles, Dairy, Bakery, Furniture, or Gifts — and starter categories are added automatically! Enter Phone, optional UPI ID, City & Address, then tap Create Shop.",
    narrationKn:
      "ಅಂಗಡಿ ಹೆಸರು (ಬೇಕಿದ್ದರೆ ಕನ್ನಡದಲ್ಲೂ) ಬರೆಯಿರಿ. ಕಿರಾಣಿ, ಹೋಲ್‌ಸೇಲ್ ಮಸಾಲೆ, ಸ್ಟೇಷನರಿ, ಬಟ್ಟೆ, ಡೇರಿ, ಬೇಕರಿ ಅಥವಾ ಫರ್ನಿಚರ್ — ನಿಮ್ಮ ಅಂಗಡಿ ಪ್ರಕಾರ ಆರಿಸಿ. ಫೋನ್, UPI, ಊರು ಹಾಕಿ 'Create Shop' ಒತ್ತಿ!",
    stepsEn: [
      "1. Pick from 16 shop types (+ Custom option)",
      "2. Keep 'Auto-add starter categories' ticked",
      "3. Add 10-digit Phone & optional UPI ID",
    ],
    stepsKn: [
      "1. 16 ಅಂಗಡಿ ಪ್ರಕಾರಗಳಲ್ಲಿ ನಿಮ್ಮದನ್ನು ಆರಿಸಿ",
      "2. 'Auto-add starter categories' ಟಿಕ್ ಇಡಿ",
      "3. ಫೋನ್ ನಂಬರ್ ಮತ್ತು UPI ಐಡಿ ಹಾಕಿ ಸೇವ್ ಮಾಡಿ",
    ],
    accent: "#14b8a6",
    accentSoft: "rgba(20, 184, 166, 0.24)",
    scene: "onboarding",
  },
  {
    id: "dashboard",
    number: "07",
    audience: "OWNER",
    durationSec: 13,
    titleEn: "Dashboard Screen & Every Menu Icon",
    titleKn: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಮತ್ತು ಎಲ್ಲಾ ಮೆನು ಬಟನ್‌ಗಳು",
    whereToTapEn: "4 KPI Cards + 6 Quick Buttons + Bottom / Left Menu",
    whereToTapKn: "4 ಮಾಹಿತಿ ಕಾರ್ಡ್‌ಗಳು + 6 ಬಟನ್‌ಗಳು + ಕೆಳಗಿನ / ಎಡ ಮೆನು",
    narrationEn:
      "Your Dashboard shows 4 live numbers: Total Products, Low Stock Items, Expiring Items (30 days), and Stock Cost Value. Below are 6 quick buttons: Billing, Orders, Receive Stock, Add Product, Udhaar, and Shop QR. Use the bottom bar on phone or left menu on computer!",
    narrationKn:
      "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ 4 ಮುಖ್ಯ ಸಂಖ್ಯೆ ಕಾಣಿಸುತ್ತವೆ: ಒಟ್ಟು ಸಾಮಾನು, ಕಡಿಮೆ ಸ್ಟಾಕ್, ಎಕ್ಸ್‌ಪೈರಿ ಆಗಲಿರುವವು, ಮತ್ತು ಸ್ಟಾಕ್ ಬೆಲೆ. ಕೆಳಗೆ 6 ಶಾರ್ಟ್‌ಕಟ್ ಬಟನ್ ಇವೆ: ಬಿಲ್ಲಿಂಗ್, ಆರ್ಡರ್, ಸ್ಟಾಕ್, ಪ್ರಾಡಕ್ಟ್, ಉಧಾರ್ ಮತ್ತು ಶಾಪ್ QR!",
    stepsEn: [
      "1. Top 4 cards: Products, Low Stock, Expiring, Value",
      "2. Phone bottom bar: Home · Billing · Orders · Products · Udhaar",
      "3. Top bar: Alert Bell + English / ಕನ್ನಡ switch",
    ],
    stepsKn: [
      "1. 4 ಕಾರ್ಡ್‌ಗಳು: ಸಾಮಾನು, ಕಡಿಮೆ ಸ್ಟಾಕ್, ಎಕ್ಸ್‌ಪೈರಿ, ಬೆಲೆ",
      "2. ಫೋನ್ ಕೆಳಗಿನ ಬಾರ್: Home · Billing · Orders · Products · Udhaar",
      "3. ಮೇಲ್ಭಾಗದಲ್ಲಿ: ಅಲರ್ಟ್ ಗಂಟೆ + ಭಾಷೆ ಬದಲಾವಣೆ",
    ],
    accent: "#10b981",
    accentSoft: "rgba(16, 185, 129, 0.24)",
    scene: "dashboard",
  },
  {
    id: "products_add",
    number: "08",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "Add Product: Name, Category & 21 Units",
    titleKn: "ಹೊಸ ಸಾಮಾನು ಸೇರಿಸಿ: ಹೆಸರು, ವಿಭಾಗ, 21 ಯೂನಿಟ್",
    whereToTapEn: "Products → Top-right '+ Add Product'",
    whereToTapKn: "Products → ಮೇಲ್ಭಾಗದ '+ Add Product' ಒತ್ತಿ",
    narrationEn:
      "Tap Products, then tap Add Product. Type the item name in English and Kannada. Add optional Brand and GST HSN Code, pick its category, and choose from 21 units — your shop's common units like box, carton, sack, quintal, or ream appear right at the top!",
    narrationKn:
      "Products ಒತ್ತಿ '+ Add Product' ಒತ್ತಿ. ಸಾಮಾನಿನ ಹೆಸರು, ಬ್ರ್ಯಾಂಡ್, HSN ಕೋಡ್ ಮತ್ತು ಕ್ಯಾಟಗರಿ ಹಾಕಿ. 21 ಯೂನಿಟ್‌ಗಳಲ್ಲಿ (ಪೀಸ್, ಕೆಜಿ, ಬಾಕ್ಸ್, ಕಾರ್ಟನ್, ಚೀಲ, ಕ್ವಿಂಟಾಲ್, ರೀಮ್) ನಿಮ್ಮ ಅಂಗಡಿಗೆ ಬೇಕಾದ್ದು ಮೊದಲೇ ಮೇಲೆ ಕಾಣಿಸುತ್ತದೆ!",
    stepsEn: [
      "1. Enter Name, Category, optional Brand & HSN",
      "2. Pick Unit (your shop's units appear first!)",
      "3. Tap 'Save & Add Next' to add fast",
    ],
    stepsKn: [
      "1. ಹೆಸರು, ಕ್ಯಾಟಗರಿ, ಬ್ರ್ಯಾಂಡ್, HSN ಹಾಕಿ",
      "2. ಯೂನಿಟ್ ಆರಿಸಿ (ನಿಮ್ಮ ಅಂಗಡಿಯ ಯೂನಿಟ್ ಮೊದಲೇ ಇವೆ)",
      "3. ಹಲವು ಸೇರಿಸಲು 'Save & Add Next' ಒತ್ತಿ",
    ],
    accent: "#059669",
    accentSoft: "rgba(5, 150, 105, 0.24)",
    scene: "products_add",
  },
  {
    id: "products_barcode",
    number: "09",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "Barcode Scan, Prices & Live Profit Box",
    titleKn: "ಬಾರ್‌ಕೋಡ್ ಸ್ಕ್ಯಾನ್, ಬೆಲೆ ಮತ್ತು ಲಾಭದ ಲೆಕ್ಕ",
    whereToTapEn: "Inside Add Product → Tap 'Scan' next to Barcode",
    whereToTapKn: "Add Product ಒಳಗೆ → Barcode ಪಕ್ಕ 'Scan' ಒತ್ತಿ",
    narrationEn:
      "Tap Scan and point your phone camera at any barcode — it fills automatically! Now enter Buy Price, Sell Price, MRP, and GST percent. The green preview box immediately shows your exact profit and margin percent per unit before you save.",
    narrationKn:
      "ಬಾರ್‌ಕೋಡ್ ಪಕ್ಕ 'Scan' ಒತ್ತಿ ಪ್ಯಾಕೆಟ್‌ಗೆ ಕ್ಯಾಮೆರಾ ತೋರಿಸಿ — ನಂಬರ್ ತಾನಾಗಿಯೇ ಬರುತ್ತದೆ! ಖರೀದಿ ಬೆಲೆ, ಮಾರಾಟ ಬೆಲೆ ಮತ್ತು GST ಹಾಕಿದರೆ ಹಸಿರು ಬಾಕ್ಸ್‌ನಲ್ಲಿ ಪ್ರತಿ ಸಾಮಾನಿನ ನಿಜವಾದ ಲಾಭ ತಕ್ಷಣ ಕಾಣಿಸುತ್ತದೆ.",
    stepsEn: [
      "1. Scan with phone camera (or USB scanner)",
      "2. Enter Buy Price, Sell Price, MRP & GST %",
      "3. Check green 'Est. Profit / unit' box",
    ],
    stepsKn: [
      "1. ಫೋನ್ ಕ್ಯಾಮೆರಾದಿಂದ ಬಾರ್‌ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ",
      "2. ಖರೀದಿ ಬೆಲೆ, ಮಾರಾಟ ಬೆಲೆ, GST ಹಾಕಿ",
      "3. ಹಸಿರು ಬಾಕ್ಸ್‌ನಲ್ಲಿ ಲಾಭ ಮತ್ತು ಮಾರ್ಜಿನ್ ನೋಡಿ",
    ],
    accent: "#10b981",
    accentSoft: "rgba(16, 185, 129, 0.24)",
    scene: "products_barcode",
  },
  {
    id: "stock_in_batches",
    number: "10",
    audience: "OWNER",
    durationSec: 13,
    titleEn: "Stock-In: Two Different Buying Prices",
    titleKn: "ಸ್ಟಾಕ್-ಇನ್: ಒಂದೇ ಸಾಮಾನಿಗೆ ಬೇರೆ ಬೇರೆ ಬೆಲೆ",
    whereToTapEn: "Menu → Stock In / Out → '+ Stock In'",
    whereToTapKn: "ಮೆನು → Stock In / Out → '+ Stock In' ಒತ್ತಿ",
    narrationEn:
      "Bought the same product twice at different rates? Open Stock In / Out and tap + Stock In. Enter supplier, quantity, cost price, new selling price, batch label, and expiry date. Old stock sells first automatically — zero confusion in profits!",
    narrationKn:
      "ಒಂದೇ ಸಾಮಾನನ್ನು ಬೇರೆ ಬೇರೆ ಬೆಲೆಗೆ ತಂದಿದ್ದೀರಾ? Stock In / Out ನಲ್ಲಿ '+ Stock In' ಒತ್ತಿ. ಸಪ್ಲೈಯರ್, ಪ್ರಮಾಣ, ಖರೀದಿ ಬೆಲೆ, ಮಾರಾಟ ಬೆಲೆ ಮತ್ತು ಎಕ್ಸ್‌ಪೈರಿ ಹಾಕಿ. ಹಳೆ ಬ್ಯಾಚ್ ಮೊದಲು ಮಾರಾಟವಾಗುತ್ತದೆ!",
    stepsEn: [
      "1. Tap '+ Stock In' and select the product",
      "2. Enter new Qty, Cost, Sell Price & Expiry",
      "3. Oldest batch sells first automatically (FIFO)",
    ],
    stepsKn: [
      "1. '+ Stock In' ಒತ್ತಿ ಸಾಮಾನು ಆರಿಸಿ",
      "2. ಹೊಸ ಪ್ರಮಾಣ, ಬೆಲೆ ಮತ್ತು ಎಕ್ಸ್‌ಪೈರಿ ಹಾಕಿ",
      "3. ಹಳೆ ಬ್ಯಾಚ್ ಮೊದಲು ತಾನಾಗಿಯೇ ಮಾರಾಟವಾಗುತ್ತದೆ",
    ],
    accent: "#6366f1",
    accentSoft: "rgba(99, 102, 241, 0.24)",
    scene: "stock_in_batches",
  },
  {
    id: "stock_tabs_out",
    number: "11",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "Stock In / Out Tabs: History, Expiry & Outgoing",
    titleKn: "ಸ್ಟಾಕ್ ಟ್ಯಾಬ್‌ಗಳು: ಹಿಸ್ಟರಿ, ಎಕ್ಸ್‌ಪೈರಿ ಮತ್ತು ಔಟ್‌ಗೋಯಿಂಗ್",
    whereToTapEn: "Stock In / Out → Tabs: History | Expiry | Movements",
    whereToTapKn: "Stock In / Out → History | Expiry | Movements",
    narrationEn:
      "Inside Stock In / Out, check 3 tabs: History shows every purchase lot, Expiry warns you about items expiring soon, and Movements lists every single stock change with exact time. Use Outgoing Stock for broken packets or items given without a bill.",
    narrationKn:
      "Stock In / Out ಒಳಗೆ 3 ಟ್ಯಾಬ್ ಇವೆ: History (ಖರೀದಿ ಲಾಟ್‌ಗಳು), Expiry (ಬೇಗ ಎಕ್ಸ್‌ಪೈರಿ ಆಗುವವು), Movements (ಪ್ರತಿ ಸ್ಟಾಕ್ ಬದಲಾವಣೆ). ಒಡೆದ ಪ್ಯಾಕೆಟ್ ಅಥವಾ ಬಿಲ್ ಇಲ್ಲದೆ ಕೊಟ್ಟಿದ್ದನ್ನು Outgoing ನಲ್ಲಿ ಸೇರಿಸಿ.",
    stepsEn: [
      "1. History tab: all incoming batches & costs",
      "2. Expiry tab: sell expiring stock first",
      "3. Movements tab: exact time & stock-after log",
    ],
    stepsKn: [
      "1. History: ಎಲ್ಲಾ ಖರೀದಿ ಲಾಟ್‌ಗಳ ಪಟ್ಟಿ",
      "2. Expiry: ಎಕ್ಸ್‌ಪೈರಿ ಹತ್ತಿರ ಇರುವ ಸಾಮಾನು",
      "3. Movements: ನಿಖರ ಸಮಯದೊಂದಿಗೆ ಸ್ಟಾಕ್ ಲೆಕ್ಕ",
    ],
    accent: "#f97316",
    accentSoft: "rgba(249, 115, 22, 0.24)",
    scene: "stock_tabs_out",
  },
  {
    id: "billing_cart",
    number: "12",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "Counter Billing: Add Items & Loose Weight",
    titleKn: "ಕೌಂಟರ್ ಬಿಲ್ಲಿಂಗ್: ಸಾಮಾನು ಮತ್ತು ಲೂಸ್ ತೂಕ",
    whereToTapEn: "Bottom bar → Billing → Search / Scan → Tap item",
    whereToTapKn: "ಕೆಳಗಿನ ಬಾರ್ → Billing → ಹುಡುಕಿ / ಸ್ಕ್ಯಾನ್ ಮಾಡಿ",
    narrationEn:
      "When a customer is at your counter, tap Billing. Search or scan barcodes. For loose items, enter exact weight or just type '₹50' and the app calculates grams automatically! Even if your internet goes off, billing keeps working smoothly.",
    narrationKn:
      "ಗ್ರಾಹಕರು ಕೌಂಟರ್‌ಗೆ ಬಂದಾಗ Billing ಒತ್ತಿ. ಬಾರ್‌ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಅಥವಾ ಹೆಸರು ಹುಡುಕಿ. ಲೂಸ್ ಸಾಮಾನಿಗೆ ₹50 ಹಾಕಿದರೆ ತಾನಾಗಿಯೇ ಗ್ರಾಂ ಲೆಕ್ಕ ಹಾಕುತ್ತದೆ! ಇಂಟರ್‌ನೆಟ್ ಹೋದರೂ ಬಿಲ್ ನಿಲ್ಲುವುದಿಲ್ಲ.",
    stepsEn: [
      "1. Scan barcode or type 2 letters to search",
      "2. Loose items: sell by weight OR by ₹ amount",
      "3. Works 100% offline & syncs later",
    ],
    stepsKn: [
      "1. ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಅಥವಾ ಹೆಸರು ಹುಡುಕಿ ಸೇರಿಸಿ",
      "2. ಲೂಸ್ ಸಾಮಾನಿಗೆ ತೂಕ ಅಥವಾ ₹ ಮೊತ್ತ ಹಾಕಿ",
      "3. ಇಂಟರ್‌ನೆಟ್ ಇಲ್ಲದಿದ್ದರೂ ಬಿಲ್ ಆಗುತ್ತದೆ",
    ],
    accent: "#f59e0b",
    accentSoft: "rgba(245, 158, 11, 0.24)",
    scene: "billing_cart",
  },
  {
    id: "billing_pay_history",
    number: "13",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "Counter Payment, Link Customer & Bill History",
    titleKn: "ಪಾವತಿ ವಿಧಾನ, ಗ್ರಾಹಕರ ಜೋಡಣೆ ಮತ್ತು ಹಳೆ ಬಿಲ್",
    whereToTapEn: "Billing → Cash / UPI / Udhaar / Split → Complete Bill",
    whereToTapKn: "Billing → Cash / UPI / Udhaar / Split → Complete",
    narrationEn:
      "Choose Cash, UPI, Udhaar, or Split (part paid now, rest to Udhaar). Optionally select the customer even on Cash or UPI so every purchase saves in their Customer Portal! Tap Complete Bill to print receipt, and reprint old bills anytime in Bill History.",
    narrationKn:
      "Cash, UPI, Udhaar ಅಥವಾ Split ಆರಿಸಿ. ನಗದು/UPI ಗೂ ಗ್ರಾಹಕರ ಹೆಸರು ಆರಿಸಿದರೆ ಅವರ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಸೇವ್ ಆಗುತ್ತದೆ! 'Complete Bill' ಒತ್ತಿ ರಸೀದಿ ಪ್ರಿಂಟ್ ಮಾಡಿ. ಹಳೆ ಬಿಲ್ Bill History ನಲ್ಲಿ ಸಿಗುತ್ತವೆ.",
    stepsEn: [
      "1. Pick Cash, UPI, Udhaar, or Split payment",
      "2. Optional customer link saves to Portal!",
      "3. Print receipt or check Bill History anytime",
    ],
    stepsKn: [
      "1. ನಗದು, UPI, ಉಧಾರ್ ಅಥವಾ Split ಆರಿಸಿ",
      "2. ಗ್ರಾಹಕರ ಹೆಸರು ಜೋಡಿಸಿ ಪೋರ್ಟಲ್‌ಗೆ ಸೇರಿಸಿ",
      "3. ರಸೀದಿ ಪ್ರಿಂಟ್ ಮಾಡಿ / Bill History ನೋಡಿ",
    ],
    accent: "#eab308",
    accentSoft: "rgba(234, 179, 8, 0.24)",
    scene: "billing_pay_history",
  },
  {
    id: "qr_poster",
    number: "14",
    audience: "OWNER",
    durationSec: 11,
    titleEn: "Print Your Shop QR Code Poster",
    titleKn: "ನಿಮ್ಮ ಅಂಗಡಿಯ QR ಕೋಡ್ ಪೋಸ್ಟರ್ ಪ್ರಿಂಟ್ ಮಾಡಿ",
    whereToTapEn: "Settings → 'Printable Shop QR Poster' (/settings/qr)",
    whereToTapKn: "Settings → 'Printable Shop QR Poster' ಒತ್ತಿ",
    narrationEn:
      "Open Settings and tap Printable Shop QR Poster. Print it on A4 paper and paste it at your counter, or share your shop link on WhatsApp. Customers scan with their normal camera — no app download needed for them!",
    narrationKn:
      "Settings ಒಳಗೆ 'Printable Shop QR Poster' ಒತ್ತಿ. A4 ಪ್ರಿಂಟ್ ತೆಗೆದು ಕೌಂಟರ್ ಮೇಲೆ ಅಂಟಿಸಿ ಅಥವಾ WhatsApp ನಲ್ಲಿ ಶೇರ್ ಮಾಡಿ. ಗ್ರಾಹಕರಿಗೆ ಯಾವುದೇ ಆಪ್ ಡೌನ್‌ಲೋಡ್ ಬೇಕಿಲ್ಲ!",
    stepsEn: [
      "1. Dashboard → 'Shop QR' or Settings → QR Poster",
      "2. Print A4 poster & stick on counter",
      "3. Share /s/your-shop link on WhatsApp",
    ],
    stepsKn: [
      "1. Dashboard ನಲ್ಲಿ 'Shop QR' ಒತ್ತಿ",
      "2. A4 ಪ್ರಿಂಟ್ ತೆಗೆದು ಕೌಂಟರ್ ಮೇಲೆ ಅಂಟಿಸಿ",
      "3. WhatsApp ಗ್ರೂಪ್‌ನಲ್ಲಿ ಲಿಂಕ್ ಕಳಿಸಿ",
    ],
    accent: "#14b8a6",
    accentSoft: "rgba(20, 184, 166, 0.24)",
    scene: "qr_poster",
  },
  {
    id: "customer_scan",
    number: "15",
    audience: "CUSTOMER",
    durationSec: 11,
    titleEn: "Customer Side: Scan QR & Browse Shop",
    titleKn: "ಗ್ರಾಹಕರ ಬದಿ: QR ಸ್ಕ್ಯಾನ್ ಮತ್ತು ಸಾಮಾನು ಆರಿಸಿ",
    whereToTapEn: "Phone camera scans QR → Tap '+ Add' → 'View Cart'",
    whereToTapKn: "ಫೋನ್ ಕ್ಯಾಮೆರಾ QR ಸ್ಕ್ಯಾನ್ → '+ Add' → 'View Cart'",
    narrationEn:
      "When a customer scans your QR, your website opens directly in their browser with your 3D background. They see live in-stock items, price, and GST — tap + Add and pick Store Pickup or Home Delivery.",
    narrationKn:
      "ಗ್ರಾಹಕರು QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿದಾಗ ನಿಮ್ಮ ಅಂಗಡಿ 3D ಬ್ಯಾಕ್‌ಗ್ರೌಂಡ್‌ನೊಂದಿಗೆ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ತೆರೆಯುತ್ತದೆ. ಸ್ಟಾಕ್, ಬೆಲೆ, GST ನೋಡಿ '+ Add' ಒತ್ತಿ ಪಿಕಪ್ ಅಥವಾ ಹೋಮ್ ಡೆಲಿವರಿ ಆರಿಸುತ್ತಾರೆ.",
    stepsEn: [
      "1. Works in any browser — zero app install",
      "2. Shows live stock, selling price & GST",
      "3. Choose Store Pickup or Home Delivery",
    ],
    stepsKn: [
      "1. ಯಾವುದೇ ಆಪ್ ಬೇಡ, ಬ್ರೌಸರ್‌ನಲ್ಲಿ ತೆರೆಯುತ್ತದೆ",
      "2. ಲೈವ್ ಸ್ಟಾಕ್, ಬೆಲೆ ಮತ್ತು GST ಕಾಣಿಸುತ್ತದೆ",
      "3. ಅಂಗಡಿ ಪಿಕಪ್ ಅಥವಾ ಹೋಮ್ ಡೆಲಿವರಿ ಆಯ್ಕೆ",
    ],
    accent: "#8b5cf6",
    accentSoft: "rgba(139, 92, 246, 0.24)",
    scene: "customer_scan",
  },
  {
    id: "customer_pay",
    number: "16",
    audience: "CUSTOMER",
    durationSec: 13,
    titleEn: "Customer Side: 3 Payment Choices + Proof",
    titleKn: "ಗ್ರಾಹಕರ ಬದಿ: 3 ಪಾವತಿ ಆಯ್ಕೆಗಳು + ಸ್ಕ್ರೀನ್‌ಶಾಟ್",
    whereToTapEn: "Checkout → UPI / Cash in Shop / Pay Later",
    whereToTapKn: "ಚೆಕ್‌ಔಟ್ → UPI / Cash / Pay Later ಆರಿಸಿ",
    narrationEn:
      "Customers see the exact GST total and previous balance, then pick 1 of 3 choices: Pay Now by UPI and upload their payment screenshot privately to you, Pay Cash in Shop, or Pay Later to add to their Ledger.",
    narrationKn:
      "ಗ್ರಾಹಕರಿಗೆ GST ಒಟ್ಟು ಮೊತ್ತ ಮತ್ತು ಹಳೆ ಬಾಕಿ ಕಾಣುತ್ತದೆ. 3 ಆಯ್ಕೆಗಳಿವೆ: 1) ಈಗಲೇ UPI + ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಅಪ್‌ಲೋಡ್, 2) ಅಂಗಡಿಯಲ್ಲಿ ನಗದು, 3) ಆಮೇಲೆ ಕೊಡುವ ಉಧಾರ್ (Ledger).",
    stepsEn: [
      "1. UPI: upload screenshot (only owner sees it!)",
      "2. Cash in Shop: pay at pickup counter",
      "3. Pay Later: adds to Ledger (registered users)",
    ],
    stepsKn: [
      "1. UPI ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಮಾಲೀಕರಿಗೆ ಮಾತ್ರ ಕಾಣುತ್ತದೆ",
      "2. ನಗದು: ಅಂಗಡಿಗೆ ಬಂದಾಗ ಪಾವತಿ ಮಾಡಿ",
      "3. ಉಧಾರ್: ಲೆಡ್ಜರ್ ಖಾತೆಗೆ ಸೇರುತ್ತದೆ",
    ],
    accent: "#a855f7",
    accentSoft: "rgba(168, 85, 247, 0.24)",
    scene: "customer_pay",
  },
  {
    id: "customer_portal",
    number: "17",
    audience: "CUSTOMER",
    durationSec: 13,
    titleEn: "Customer Portal: @username & Live Tracker",
    titleKn: "ಗ್ರಾಹಕರ ಪೋರ್ಟಲ್: @username ಮತ್ತು ಲೈವ್ ಟ್ರ್ಯಾಕರ್",
    whereToTapEn: "Storefront top → Tap 'My Account' (/s/shop/account)",
    whereToTapKn: "ಮೇಲ್ಭಾಗದಲ್ಲಿ 'My Account' ಒತ್ತಿ",
    narrationEn:
      "Every customer — online AND offline — automatically gets a unique username like @ramesh_9845. Inside My Account they track live order status, past bills, payments, and balance. Owner's buy price and profit are NEVER shown!",
    narrationKn:
      "ಆನ್‌ಲೈನ್ ಮತ್ತು ಆಫ್‌ಲೈನ್ — ಪ್ರತಿಯೊಬ್ಬ ಗ್ರಾಹಕರಿಗೂ @ramesh_9845 ರೀತಿ ಯೂಸರ್‌ನೇಮ್ ತಾನಾಗಿಯೇ ಸಿಗುತ್ತದೆ. ಲೈವ್ ಆರ್ಡರ್ ಸ್ಟೇಟಸ್, ಬಿಲ್, ಬಾಕಿ ನೋಡಬಹುದು. ಮಾಲೀಕರ ಖರೀದಿ ಬೆಲೆ/ಲಾಭ ಎಂದಿಗೂ ಕಾಣಿಸಲ್ಲ!",
    stepsEn: [
      "1. Auto @username for every buyer (online & offline)",
      "2. Live order tracker: Placed → Accepted → Ready",
      "3. Zero buy price or profit ever visible",
    ],
    stepsKn: [
      "1. ಆನ್‌ಲೈನ್/ಆಫ್‌ಲೈನ್ ಎಲ್ಲರಿಗೂ @username",
      "2. ಲೈವ್ ಸ್ಟೇಟಸ್: ಬಂತು → ಒಪ್ಪಿದೆವು → ರೆಡಿ",
      "3. ಖರೀದಿ ಬೆಲೆ/ಲಾಭ ಪೂರ್ತಿ ರಹಸ್ಯವಾಗಿರುತ್ತದೆ",
    ],
    accent: "#ec4899",
    accentSoft: "rgba(236, 72, 153, 0.24)",
    scene: "customer_portal",
  },
  {
    id: "owner_qr_orders",
    number: "18",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "Owner Orders: Live Alert & Screenshot Check",
    titleKn: "ಆರ್ಡರ್ ಡೆಸ್ಕ್: ಲೈವ್ ಅಲರ್ಟ್ ಮತ್ತು ಸ್ಕ್ರೀನ್‌ಶಾಟ್",
    whereToTapEn: "Orders → 'View Payment Screenshot' → Mark Paid → Ready",
    whereToTapKn: "Orders → 'View Screenshot' → Mark Paid → Ready",
    narrationEn:
      "Open Orders whenever a new order alert rings. If the customer sent a UPI screenshot, tap View Payment Screenshot, verify money actually reached your bank app, then tap Mark Paid, Accept, and Ready! The customer sees every update live.",
    narrationKn:
      "ಹೊಸ ಆರ್ಡರ್ ಬಂದಾಗ Orders ತೆರೆಯಿರಿ. UPI ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಇದ್ದರೆ ತೆರೆದು ನಿಮ್ಮ ಬ್ಯಾಂಕ್ ಆಪ್‌ನಲ್ಲಿ ಹಣ ಬಂದಿದೆಯೇ ಚೆಕ್ ಮಾಡಿ Mark Paid, Accept ಮತ್ತು Ready ಒತ್ತಿ! ಗ್ರಾಹಕರ ಫೋನ್‌ನಲ್ಲಿ ತಕ್ಷಣ ಅಪ್‌ಡೇಟ್ ಆಗುತ್ತದೆ.",
    stepsEn: [
      "1. Always verify UPI in your bank app first!",
      "2. Screenshots are private to owner only",
      "3. Customer sees status change immediately",
    ],
    stepsKn: [
      "1. UPI ಹಣ ಬ್ಯಾಂಕ್ ಆಪ್‌ನಲ್ಲಿ ಚೆಕ್ ಮಾಡಿದ ಮೇಲೆಯೇ Paid ಒತ್ತಿ",
      "2. ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಮಾಲೀಕರಿಗೆ ಮಾತ್ರ ಕಾಣಿಸುತ್ತದೆ",
      "3. ಗ್ರಾಹಕರಿಗೆ ಲೈವ್ ಸ್ಟೇಟಸ್ ತಕ್ಷಣ ತಲುಪುತ್ತದೆ",
    ],
    accent: "#0284c7",
    accentSoft: "rgba(2, 132, 199, 0.24)",
    scene: "owner_qr_orders",
  },
  {
    id: "owner_phone_orders",
    number: "19",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "Phone Call & Walk-in Orders (No Smartphone)",
    titleKn: "ಸ್ಮಾರ್ಟ್‌ಫೋನ್ ಇಲ್ಲದವರಿಗೆ ಫೋನ್ / ವಾಕ್-ಇನ್ ಆರ್ಡರ್",
    whereToTapEn: "Orders → '+ New Phone / Walk-in Order'",
    whereToTapKn: "Orders → '+ New Phone / Walk-in Order' ಒತ್ತಿ",
    narrationEn:
      "Customer has no smartphone? Just tap + New Phone / Walk-in Order inside Orders! Pick Phone Call or Walk-in, enter name and mobile, add items, and save. Stock deducts instantly and their portal @username is created automatically.",
    narrationKn:
      "ಗ್ರಾಹಕರ ಬಳಿ ಸ್ಮಾರ್ಟ್‌ಫೋನ್ ಇಲ್ಲವೇ? Orders ಒಳಗೆ '+ New Phone / Walk-in Order' ಒತ್ತಿ! ಫೋನ್ ಕಾಲ್ ಅಥವಾ ವಾಕ್-ಇನ್ ಆರಿಸಿ, ಹೆಸರು ಮತ್ತು ನಂಬರ್ ಹಾಕಿ, ಸಾಮಾನು ಸೇರಿಸಿ ಸೇವ್ ಮಾಡಿ. ಸ್ಟಾಕ್ ಕಡಿಮೆ ಆಗಿ ಪೋರ್ಟಲ್ ಖಾತೆ ತಾನಾಗಿಯೇ ಆಗುತ್ತದೆ.",
    stepsEn: [
      "1. Pick 'Phone Call Order' or 'Walk-in Shop Order'",
      "2. Works even if QR online orders are paused",
      "3. Auto-adds customer to Customer Portal",
    ],
    stepsKn: [
      "1. ಫೋನ್ ಕಾಲ್ ಅಥವಾ ವಾಕ್-ಇನ್ ಆರ್ಡರ್ ಆರಿಸಿ",
      "2. QR ಆರ್ಡರ್ ನಿಲ್ಲಿಸಿದ್ದರೂ ಇದು ಕೆಲಸ ಮಾಡುತ್ತದೆ",
      "3. ಗ್ರಾಹಕರು ತಾನಾಗಿಯೇ ಪೋರ್ಟಲ್‌ಗೆ ಸೇರುತ್ತಾರೆ",
    ],
    accent: "#0d9488",
    accentSoft: "rgba(13, 148, 136, 0.24)",
    scene: "owner_phone_orders",
  },
  {
    id: "dual_bills",
    number: "20",
    audience: "OWNER",
    durationSec: 13,
    titleEn: "Complete Order → Auto Stock + Dual Bills",
    titleKn: "ಆರ್ಡರ್ ಮುಗಿಸಿ → ಆಟೋ ಸ್ಟಾಕ್ + 2 ಬಿಲ್‌ಗಳು",
    whereToTapEn: "Orders → Tap 'Complete & Generate Bills'",
    whereToTapKn: "Orders → 'Complete & Generate Bills' ಒತ್ತಿ",
    narrationEn:
      "Hand over the items and tap Complete & Generate Bills. Stock updates with zero double deduction. You get 2 tabs: Customer Bill (with previous + new balance to share on WhatsApp) and Owner Profit Bill (private: cost, sell, GST & net profit per item!).",
    narrationKn:
      "ಸಾಮಾನು ಕೊಟ್ಟ ಮೇಲೆ 'Complete & Generate Bills' ಒತ್ತಿ. 2 ಬಿಲ್‌ಗಳು ಸಿಗುತ್ತವೆ: 1) ಹಳೆ ಮತ್ತು ಹೊಸ ಬಾಕಿ ಇರುವ ಗ್ರಾಹಕರ ಬಿಲ್ (WhatsApp ಕಳಿಸಿ). 2) ನಿಮ್ಮ ಖಾಸಗಿ ಲಾಭದ ಬಿಲ್ (ಖರೀದಿ, ಮಾರಾಟ, GST ಮತ್ತು ಲಾಭ!).",
    stepsEn: [
      "1. Customer Bill: safe to print / WhatsApp",
      "2. Owner Profit Bill: private exact profit/item",
      "3. Pay Later updates Udhaar ledger atomically",
    ],
    stepsKn: [
      "1. ಗ್ರಾಹಕರ ಬಿಲ್: WhatsApp / ಪ್ರಿಂಟ್ ಕಳಿಸಿ",
      "2. ಲಾಭದ ಬಿಲ್: ಪ್ರತಿ ಸಾಮಾನಿನ ಖಾಸಗಿ ಲಾಭ",
      "3. Pay Later ಇದ್ದರೆ ಉಧಾರ್ ಲೆಕ್ಕ ತಾನಾಗಿಯೇ ಅಪ್‌ಡೇಟ್",
    ],
    accent: "#10b981",
    accentSoft: "rgba(16, 185, 129, 0.24)",
    scene: "dual_bills",
  },
  {
    id: "udhaar_360",
    number: "21",
    audience: "OWNER",
    durationSec: 14,
    titleEn: "Udhaar 360°: Live Total & Full History",
    titleKn: "ಉಧಾರ್ 360°: ಒಟ್ಟು ಬಾಕಿ ಮತ್ತು ಪೂರ್ತಿ ಇತಿಹಾಸ",
    whereToTapEn: "Bottom bar → Udhaar → Tap any customer name",
    whereToTapKn: "ಕೆಳಗಿನ ಬಾರ್ → Udhaar → ಯಾವುದೇ ಗ್ರಾಹಕರ ಹೆಸರು ಒತ್ತಿ",
    narrationEn:
      "Open Udhaar to see live Total Present Balance Due across ALL customers right on top. Tap any customer for 4 tabs: All History (bills, orders & payments together), Pay & Ledger, Bills, and Orders. Record Cash/UPI payment for instant update, send WhatsApp reminder, or Share Portal!",
    narrationKn:
      "Udhaar ಒತ್ತಿದರೆ ಮೇಲೆಯೇ ಎಲ್ಲಾ ಗ್ರಾಹಕರಿಂದ ಬರಬೇಕಾದ ಒಟ್ಟು ಬಾಕಿ ಕಾಣಿಸುತ್ತದೆ. ಯಾರ ಹೆಸರಾದರೂ ಒತ್ತಿ 4 ಟ್ಯಾಬ್ ನೋಡಿ: ಪೂರ್ತಿ ಇತಿಹಾಸ, ಪಾವತಿ/ಲೆಡ್ಜರ್, ಬಿಲ್ ಮತ್ತು ಆರ್ಡರ್. 1 ಟ್ಯಾಪ್‌ನಲ್ಲಿ WhatsApp ರಿಮೈಂಡರ್ ಕಳಿಸಿ!",
    stepsEn: [
      "1. Top hero card: live Total Due (all customers)",
      "2. Tap name → All History · Pay · Bills · Orders",
      "3. One-tap WhatsApp Reminder & Share Portal",
    ],
    stepsKn: [
      "1. ಮೇಲೆ: ಎಲ್ಲಾ ಗ್ರಾಹಕರ ಒಟ್ಟು ಲೈವ್ ಬಾಕಿ",
      "2. ಹೆಸರು ಒತ್ತಿ: ಇತಿಹಾಸ · ಪಾವತಿ · ಬಿಲ್ · ಆರ್ಡರ್",
      "3. WhatsApp ರಿಮೈಂಡರ್ ಮತ್ತು ಪೋರ್ಟಲ್ ಲಿಂಕ್ ಶೇರ್",
    ],
    accent: "#f43f5e",
    accentSoft: "rgba(244, 63, 94, 0.24)",
    scene: "udhaar_360",
  },
  {
    id: "reports_settings",
    number: "22",
    audience: "OWNER",
    durationSec: 14,
    titleEn: "Reports, Loss Alert, Staff, UPI Plan & 3D Themes",
    titleKn: "ರಿಪೋರ್ಟ್ಸ್, ನಷ್ಟದ ಎಚ್ಚರಿಕೆ, ಸಿಬ್ಬಂದಿ, 3D ಥೀಮ್",
    whereToTapEn: "Menu → Reports   |   Menu → Settings",
    whereToTapKn: "ಮೆನು → Reports   |   ಮೆನು → Settings",
    narrationEn:
      "In Reports, pick Today, 1 Month, 1 Year, or Custom dates to see exact profit per customer, Stock Log with timestamps, red Loss Alerts, CSV export, and Refer on WhatsApp. In Settings, add Staff, renew ₹199/mo (only ₹6/day — less than a cup of tea!) by UPI QR, link optional IoT alert scale, and pick from 10 3D animated backgrounds!",
    narrationKn:
      "Reports ನಲ್ಲಿ ಯಾವುದೇ ದಿನಾಂಕ ಆರಿಸಿ ಪ್ರತಿ ಗ್ರಾಹಕರ ಲಾಭ, ಸ್ಟಾಕ್ ಲಾಗ್, ಕೆಂಪು Loss Alert ಮತ್ತು Excel/CSV ಪಡೆಯಿರಿ. Settings ನಲ್ಲಿ ಸಿಬ್ಬಂದಿ ಸೇರಿಸಿ, ₹199/ತಿಂಗಳು (ದಿನಕ್ಕೆ ಕೇವಲ ₹6 — ಚಹಾಗಿಂತಲೂ ಕಡಿಮೆ!) UPI QR ನವೀಕರಣ ಮಾಡಿ ಮತ್ತು 10 ಅದ್ಭುತ 3D ಬ್ಯಾಕ್‌ಗ್ರೌಂಡ್ ಆರಿಸಿ!",
    stepsEn: [
      "1. Reports: Profit, Customers, Stock Log & Loss Alert",
      "2. Settings: Staff, ₹199/mo (only ₹6/day ☕) & IoT",
      "3. Top 10 live 3D Themes + Refer on WhatsApp!",
    ],
    stepsKn: [
      "1. Reports: ಲಾಭ, ಗ್ರಾಹಕರು, ಸ್ಟಾಕ್ ಲಾಗ್, Loss Alert",
      "2. Settings: ಸಿಬ್ಬಂದಿ, ₹199/ತಿಂಗಳು (ದಿನಕ್ಕೆ ₹6 ☕), IoT",
      "3. 10 ಲೈವ್ 3D ಥೀಮ್‌ಗಳು + WhatsApp ಶೇರ್!",
    ],
    accent: "#a855f7",
    accentSoft: "rgba(168, 85, 247, 0.24)",
    scene: "reports_settings",
  },
];

export const TOTAL_DEMO_SECONDS = DEMO_CHAPTERS.reduce((s, c) => s + c.durationSec, 0);
