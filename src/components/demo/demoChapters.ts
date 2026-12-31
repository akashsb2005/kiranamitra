export type DemoAudience = "INTRO" | "OWNER" | "CUSTOMER";
export type DemoLang = "en" | "kn" | "both";

export interface DemoChapter {
  id: string;
  number: string;
  audience: DemoAudience;
  durationSec: number;
  titleEn: string;
  titleKn: string;
  taglineEn: string;
  taglineKn: string;
  whereToTapEn: string;
  whereToTapKn: string;
  narrationEn: string;
  narrationKn: string;
  highlightsEn: string[];
  highlightsKn: string[];
  accent: string;
  accentSoft: string;
  scene:
    | "intro"
    | "login"
    | "onboarding"
    | "dashboard_nav"
    | "products_add"
    | "products_price"
    | "stock_in_batches"
    | "stock_adjust"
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
    | "reports_profit"
    | "settings_themes_cta";
}

export const DEMO_CHAPTERS: ReadonlyArray<DemoChapter> = [
  {
    id: "intro",
    number: "01",
    audience: "INTRO",
    durationSec: 12,
    titleEn: "Welcome! What Is KiranaMitra?",
    titleKn: "ಸ್ವಾಗತ! ಕಿರಾಣಿಮಿತ್ರ ಅಂದರೆ ಏನು?",
    taglineEn: "Your simple digital notebook, biller & online shop",
    taglineKn: "ನಿಮ್ಮ ಸರಳ ಡಿಜಿಟಲ್ ಪುಸ್ತಕ, ಬಿಲ್ಲಿಂಗ್ ಮತ್ತು ಆನ್‌ಲೈನ್ ಅಂಗಡಿ",
    whereToTapEn: "Open the KiranaMitra App or Website",
    whereToTapKn: "ಕಿರಾಣಿಮಿತ್ರ ಆಪ್ ಅಥವಾ ವೆಬ್‌ಸೈಟ್ ತೆರೆಯಿರಿ",
    narrationEn:
      "No computer training needed! KiranaMitra turns your normal phone into a full shop counter. It remembers your stock, makes bills, tracks customer dues, shows your real profit, and takes online orders too.",
    narrationKn:
      "ಯಾವುದೇ ಕಂಪ್ಯೂಟರ್ ಕಲಿತಿರಬೇಕಾಗಿಲ್ಲ! ನಿಮ್ಮ ಸಾಧಾರಣ ಫೋನನ್ನೇ ಪೂರ್ತಿ ಅಂಗಡಿ ಕೌಂಟರ್ ಮಾಡುತ್ತದೆ. ಸ್ಟಾಕ್, ಬಿಲ್, ಉಧಾರ್ ಲೆಕ್ಕ, ನಿಜವಾದ ಲಾಭ ಮತ್ತು ಆನ್‌ಲೈನ್ ಆರ್ಡರ್ ಎಲ್ಲವೂ ಒಂದೇ ಕಡೆ ಇರುತ್ತದೆ.",
    highlightsEn: [
      "Works for Grocery, Spices, Stationery, Textiles & 16+ shops",
      "Simple big buttons — works on any Android phone",
      "Both English & Kannada · Only ₹299/month",
    ],
    highlightsKn: [
      "ಕಿರಾಣಿ, ಮಸಾಲೆ, ಸ್ಟೇಷನರಿ, ಬಟ್ಟೆ ಸೇರಿ 16+ ಅಂಗಡಿಗಳಿಗೆ",
      "ದೊಡ್ಡ ಮತ್ತು ಸರಳ ಬಟನ್‌ಗಳು — ಯಾವುದೇ ಆಂಡ್ರಾಯ್ಡ್ ಫೋನ್‌ನಲ್ಲಿ",
      "ಕನ್ನಡ ಮತ್ತು ಇಂಗ್ಲಿಷ್ ಎರಡೂ ಇದೆ · ತಿಂಗಳಿಗೆ ₹299 ಮಾತ್ರ",
    ],
    accent: "#14b8a6",
    accentSoft: "rgba(20, 184, 166, 0.22)",
    scene: "intro",
  },
  {
    id: "login",
    number: "02",
    audience: "OWNER",
    durationSec: 11,
    titleEn: "How to Sign Up & Sign In",
    titleKn: "ಹೊಸ ಖಾತೆ ತೆರೆಯುವುದು ಮತ್ತು ಲಾಗಿನ್",
    taglineEn: "Use your email and password once — stays signed in",
    taglineKn: "ಒಮ್ಮೆ ಇಮೇಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ಹಾಕಿ — ಲಾಗ್‌ಔಟ್ ಆಗುವುದಿಲ್ಲ",
    whereToTapEn: "Home screen → Tap 'Start Free Trial' or 'Shop Owner Login'",
    whereToTapKn: "ಮುಖಪುಟ → 'Start Free Trial' ಅಥವಾ 'Login' ಒತ್ತಿ",
    narrationEn:
      "Open the app and type your email and a simple password. No waiting for email links! You go straight inside. Even if you close the app and come back tomorrow, it remembers you and opens your shop directly.",
    narrationKn:
      "ಆಪ್ ತೆರೆದು ನಿಮ್ಮ ಇಮೇಲ್ ಮತ್ತು ಸುಲಭ ಪಾಸ್‌ವರ್ಡ್ ಹಾಕಿ. ಇಮೇಲ್ ಲಿಂಕ್‌ಗಾಗಿ ಕಾಯಬೇಕಿಲ್ಲ, ತಕ್ಷಣ ಒಳಗೆ ಹೋಗಬಹುದು. ಆಪ್ ಮುಚ್ಚಿ ನಾಳೆ ಮತ್ತೆ ತೆರೆದರೂ ನಿಮ್ಮ ಅಂಗಡಿ ನೇರವಾಗಿ ತೆರೆಯುತ್ತದೆ.",
    highlightsEn: [
      "No email verification link wait",
      "Old owners go straight to their Dashboard",
      "Never mixes two different shops on one phone",
    ],
    highlightsKn: [
      "ಇಮೇಲ್ ವೆರಿಫಿಕೇಶನ್ ಲಿಂಕ್‌ಗಾಗಿ ಕಾಯುವ ಅವಶ್ಯಕತೆ ಇಲ್ಲ",
      "ಹಳೆ ಮಾಲೀಕರು ನೇರವಾಗಿ ತಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಹೋಗುತ್ತಾರೆ",
      "ಒಂದೇ ಫೋನ್‌ನಲ್ಲಿ ಬೇರೆ ಅಂಗಡಿಗಳ ಡೇಟಾ ಮಿಕ್ಸ್ ಆಗುವುದಿಲ್ಲ",
    ],
    accent: "#06b6d4",
    accentSoft: "rgba(6, 182, 212, 0.22)",
    scene: "login",
  },
  {
    id: "onboarding",
    number: "03",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "First-Time Shop Setup (60 Seconds)",
    titleKn: "ಮೊದಲ ಬಾರಿ ಅಂಗಡಿ ಮಾಹಿತಿ ಸೇರಿಸಿ",
    taglineEn: "Pick your shop type — categories create automatically",
    taglineKn: "ನಿಮ್ಮ ಅಂಗಡಿ ಪ್ರಕಾರ ಆರಿಸಿ — ವಿಭಾಗಗಳು ತಾನಾಗಿಯೇ ಬರುತ್ತವೆ",
    whereToTapEn: "Setup form → Fill name, phone, UPI & pick Shop Type",
    whereToTapKn: "ಸೆಟಪ್ ಫಾರ್ಮ್ → ಹೆಸರು, ಫೋನ್, UPI ಮತ್ತು ಅಂಗಡಿ ಪ್ರಕಾರ",
    narrationEn:
      "Type your shop name, mobile number, and UPI ID if you have one. Then choose your shop type, like Grocery, Wholesale Spice, or Stationery. Keep the starter categories box ticked, and tap Create Shop!",
    narrationKn:
      "ನಿಮ್ಮ ಅಂಗಡಿ ಹೆಸರು, ಮೊಬೈಲ್ ನಂಬರ್ ಮತ್ತು UPI ಐಡಿ ಇದ್ದರೆ ಹಾಕಿ. ನಂತರ ಕಿರಾಣಿ, ಹೋಲ್‌ಸೇಲ್ ಮಸಾಲೆ ಅಥವಾ ಸ್ಟೇಷನರಿ ರೀತಿ ನಿಮ್ಮ ಅಂಗಡಿ ಪ್ರಕಾರ ಆರಿಸಿ. ಸ್ಟಾರ್ಟರ್ ಕ್ಯಾಟಗರಿ ಟಿಕ್ ಇಟ್ಟು ಸೇವ್ ಒತ್ತಿ!",
    highlightsEn: [
      "16 shop types: Retail, Wholesale, Dairy, Bakery, Furniture & more",
      "Choose 'Custom' if your shop is different",
      "Gets a ready QR link: /s/your-shop-name",
    ],
    highlightsKn: [
      "16 ಅಂಗಡಿ ಪ್ರಕಾರಗಳು: ಕಿರಾಣಿ, ಹೋಲ್‌ಸೇಲ್, ಡೇರಿ, ಬೇಕರಿ, ಫರ್ನಿಚರ್",
      "ಬೇರೆ ಅಂಗಡಿ ಇದ್ದರೆ 'Custom' ಆರಿಸಿ",
      "ನಿಮ್ಮದೇ QR ಲಿಂಕ್ ರೆಡಿ ಆಗುತ್ತದೆ: /s/your-shop-name",
    ],
    accent: "#0ea5e9",
    accentSoft: "rgba(14, 165, 233, 0.22)",
    scene: "onboarding",
  },
  {
    id: "dashboard_nav",
    number: "04",
    audience: "OWNER",
    durationSec: 13,
    titleEn: "Your Home Screen & Every Menu Button",
    titleKn: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಮತ್ತು ಪ್ರತಿಯೊಂದು ಮೆನು ಬಟನ್",
    taglineEn: "See today's business at a glance — jump anywhere in 1 tap",
    taglineKn: "ಇವತ್ತಿನ ವ್ಯಾಪಾರ ಒಂದೇ ನೋಟದಲ್ಲಿ — 1 ಟ್ಯಾಪ್‌ನಲ್ಲಿ ಎಲ್ಲಿಗೂ ಹೋಗಿ",
    whereToTapEn: "Bottom bar (phone) or Left menu (computer) + Top Bell icon",
    whereToTapKn: "ಕೆಳಗಿನ ಬಾರ್ (ಫೋನ್) / ಎಡ ಮೆನು (ಕಂಪ್ಯೂಟರ್) + ಮೇಲಿನ ಗಂಟೆ",
    narrationEn:
      "When you open your shop, you see today's total sales, today's profit, pending orders, and low stock count. On phone, the bottom bar has Home, Billing, Orders, Products, and Udhaar. On top right, tap the Bell for alerts or switch English and Kannada anytime.",
    narrationKn:
      "ಅಂಗಡಿ ತೆರೆದ ತಕ್ಷಣ ಇವತ್ತಿನ ಮಾರಾಟ, ಇವತ್ತಿನ ಲಾಭ, ಹೊಸ ಆರ್ಡರ್ ಮತ್ತು ಕಡಿಮೆ ಸ್ಟಾಕ್ ಕಾಣಿಸುತ್ತದೆ. ಫೋನ್‌ನಲ್ಲಿ ಕೆಳಗೆ ಹೋಮ್, ಬಿಲ್ಲಿಂಗ್, ಆರ್ಡರ್, ಪ್ರಾಡಕ್ಟ್ ಮತ್ತು ಉಧಾರ್ ಬಟನ್ ಇರುತ್ತವೆ. ಮೇಲೆ ಗಂಟೆ ಐಕಾನ್ ಒತ್ತಿದರೆ ಅಲರ್ಟ್ ಕಾಣಿಸುತ್ತದೆ.",
    highlightsEn: [
      "Phone bottom bar: Home · Billing · Orders · Products · Udhaar",
      "Full menu adds: Stock-In · Reports · Settings · IoT Scale",
      "Top bar: Alert Bell + English / ಕನ್ನಡ language switch",
    ],
    highlightsKn: [
      "ಫೋನ್ ಕೆಳಗಿನ ಬಾರ್: ಹೋಮ್ · ಬಿಲ್ಲಿಂಗ್ · ಆರ್ಡರ್ · ಪ್ರಾಡಕ್ಟ್ · ಉಧಾರ್",
      "ಪೂರ್ತಿ ಮೆನು: ಸ್ಟಾಕ್-ಇನ್ · ರಿಪೋರ್ಟ್ · ಸೆಟ್ಟಿಂಗ್ಸ್ · ಸ್ಕೇಲ್",
      "ಮೇಲೆ: ಅಲರ್ಟ್ ಗಂಟೆ + ಕನ್ನಡ / English ಬದಲಾಯಿಸುವ ಬಟನ್",
    ],
    accent: "#14b8a6",
    accentSoft: "rgba(20, 184, 166, 0.22)",
    scene: "dashboard_nav",
  },
  {
    id: "products_add",
    number: "05",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "How to Add a New Product",
    titleKn: "ಹೊಸ ಸಾಮಾನು (ಪ್ರಾಡಕ್ಟ್) ಸೇರಿಸುವುದು ಹೇಗೆ",
    taglineEn: "Name, category, brand, HSN & 21 shop units",
    taglineKn: "ಹೆಸರು, ವಿಭಾಗ, ಬ್ರ್ಯಾಂಡ್, HSN ಮತ್ತು 21 ಅಳತೆಗಳು",
    whereToTapEn: "Menu → Products → Top-right '+ Add Product' button",
    whereToTapKn: "ಮೆನು → Products → ಮೇಲ್ಭಾಗದ '+ Add Product' ಒತ್ತಿ",
    narrationEn:
      "Tap Products, then tap Add Product. Type the item name in English and Kannada if you like. Pick its category, add optional Brand and GST HSN Code, and choose any unit from 21 choices — piece, kg, gram, litre, box, carton, sack, quintal, or ream.",
    narrationKn:
      "Products ಒತ್ತಿ, ನಂತರ '+ Add Product' ಒತ್ತಿ. ಸಾಮಾನಿನ ಹೆಸರು ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಬರೆಯಿರಿ. ಕ್ಯಾಟಗರಿ, ಬ್ರ್ಯಾಂಡ್ ಮತ್ತು HSN ಕೋಡ್ ಹಾಕಿ. ಪೀಸ್, ಕೆಜಿ, ಬಾಕ್ಸ್, ಕಾರ್ಟನ್, ಚೀಲ, ಕ್ವಿಂಟಾಲ್ ಅಥವಾ ರೀಮ್ — 21 ಯೂನಿಟ್‌ಗಳಲ್ಲಿ ಆರಿಸಿ.",
    highlightsEn: [
      "Upload a clear product photo (auto-compressed fast)",
      "Toggle 'Show in QR Catalog' for online orders",
      "Tap 'Save & Add Next' to add many items fast!",
    ],
    highlightsKn: [
      "ಸಾಮಾನಿನ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ (ಬೇಗ ಲೋಡ್ ಆಗುತ್ತದೆ)",
      "ಆನ್‌ಲೈನ್ ಆರ್ಡರ್‌ಗಾಗಿ 'Show in QR Catalog' ಆನ್ ಇಡಿ",
      "ಹಲವು ಸಾಮಾನು ಬೇಗ ಸೇರಿಸಲು 'Save & Add Next' ಒತ್ತಿ!",
    ],
    accent: "#10b981",
    accentSoft: "rgba(16, 185, 129, 0.22)",
    scene: "products_add",
  },
  {
    id: "products_price",
    number: "06",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "Barcode Scan, Prices & Live Profit",
    titleKn: "ಬಾರ್‌ಕೋಡ್ ಸ್ಕ್ಯಾನ್, ಬೆಲೆ ಮತ್ತು ಲಾಭ",
    taglineEn: "Know your exact profit on every item before saving",
    taglineKn: "ಸೇವ್ ಮಾಡುವ ಮೊದಲೇ ಪ್ರತಿಯೊಂದು ಸಾಮಾನಿನ ಲಾಭ ನೋಡಿ",
    whereToTapEn: "Inside Add Product → Tap 'Scan' next to Barcode box",
    whereToTapKn: "Add Product ಒಳಗೆ → Barcode ಪಕ್ಕದ 'Scan' ಒತ್ತಿ",
    narrationEn:
      "Don't type long numbers! Tap Scan and point your phone camera at the packet's barcode — it fills automatically. Now enter your Buy Price, Sell Price, MRP, and GST percent. The green box instantly shows how many rupees profit you make on each piece!",
    narrationKn:
      "ಉದ್ದ ನಂಬರ್ ಟೈಪ್ ಮಾಡಬೇಡಿ! 'Scan' ಒತ್ತಿ ಪ್ಯಾಕೆಟ್ ಮೇಲಿನ ಬಾರ್‌ಕೋಡ್ ತೋರಿಸಿ — ತಾನಾಗಿಯೇ ಬರುತ್ತದೆ. ನಿಮ್ಮ ಖರೀದಿ ಬೆಲೆ, ಮಾರಾಟ ಬೆಲೆ ಮತ್ತು GST ಹಾಕಿ. ಕೆಳಗಿನ ಹಸಿರು ಬಾಕ್ಸ್‌ನಲ್ಲಿ ಪ್ರತಿ ಸಾಮಾನಿನ ನಿಜವಾದ ಲಾಭ ತಕ್ಷಣ ಕಾಣಿಸುತ್ತದೆ!",
    highlightsEn: [
      "Works with phone camera OR USB/Bluetooth scanner",
      "Live profit & margin % preview box",
      "Supports 0%, 5%, 12%, 18% & 28% GST rates",
    ],
    highlightsKn: [
      "ಫೋನ್ ಕ್ಯಾಮೆರಾ ಅಥವಾ USB/Bluetooth ಸ್ಕ್ಯಾನರ್ ಎರಡೂ ಕೆಲಸ ಮಾಡುತ್ತದೆ",
      "ಪ್ರತಿ ಸಾಮಾನಿನ ಲಾಭ ಮತ್ತು ಮಾರ್ಜಿನ್ % ತಕ್ಷಣ ಕಾಣಿಸುತ್ತದೆ",
      "0%, 5%, 12%, 18% ಮತ್ತು 28% GST ಸಪೋರ್ಟ್ ಇದೆ",
    ],
    accent: "#059669",
    accentSoft: "rgba(5, 150, 105, 0.22)",
    scene: "products_price",
  },
  {
    id: "stock_in_batches",
    number: "07",
    audience: "OWNER",
    durationSec: 13,
    titleEn: "Stock-In: Same Item, Two Different Prices",
    titleKn: "ಸ್ಟಾಕ್-ಇನ್: ಒಂದೇ ಸಾಮಾನು, ಬೇರೆ ಬೇರೆ ಬೆಲೆ",
    taglineEn: "Old batch sells first — zero mix-up in profit!",
    taglineKn: "ಹಳೆ ಸ್ಟಾಕ್ ಮೊದಲು ಮಾರಾಟವಾಗುತ್ತದೆ — ಲಾಭದಲ್ಲಿ ತಪ್ಪಾಗಲ್ಲ!",
    whereToTapEn: "Menu → Stock-In → Select product → Enter qty, cost & expiry",
    whereToTapKn: "ಮೆನು → Stock-In → ಸಾಮಾನು ಆರಿಸಿ → ಪ್ರಮಾಣ, ಬೆಲೆ ಮತ್ತು ಎಕ್ಸ್‌ಪೈರಿ ಹಾಕಿ",
    narrationEn:
      "Suppose last week you bought almonds for ₹680, and today the wholesale price became ₹740. Go to Stock-In and add the new lot with its new price and expiry date. KiranaMitra keeps both lots separate and automatically sells the old cheaper batch first!",
    narrationKn:
      "ಕಳೆದ ವಾರ ಬಾದಾಮಿ ₹680 ಕ್ಕೆ ತಂದಿದ್ದೀರಿ, ಇವತ್ತು ₹740 ಆಯ್ತು ಅಂದುಕೊಳ್ಳಿ. Stock-In ನಲ್ಲಿ ಹೊಸ ಬೆಲೆ ಮತ್ತು ಎಕ್ಸ್‌ಪೈರಿ ದಿನಾಂಕ ಹಾಕಿ ಸೇರಿಸಿ. ಎರಡೂ ಲಾಟ್ ಬೇರೆ ಬೇರೆಯಾಗಿಯೇ ಇರುತ್ತವೆ ಮತ್ತು ಹಳೆ ಸ್ಟಾಕ್ ಮೊದಲು ಮಾರಾಟವಾಗುತ್ತದೆ!",
    highlightsEn: [
      "No price confusion between old & new purchases",
      "Automatic FIFO (First-In, First-Out) selling",
      "Add supplier name & bill note for records",
    ],
    highlightsKn: [
      "ಹಳೆ ಮತ್ತು ಹೊಸ ಖರೀದಿ ಬೆಲೆಗಳ ನಡುವೆ ಗೊಂದಲ ಇಲ್ಲ",
      "ಹಳೆ ಸ್ಟಾಕ್ ಮೊದಲು ತಾನಾಗಿಯೇ ಕಡಿಮೆ ಆಗುತ್ತದೆ",
      "ಸಪ್ಲೈಯರ್ ಹೆಸರು ಮತ್ತು ನೋಟ್ ಬರೆದಿಡಬಹುದು",
    ],
    accent: "#6366f1",
    accentSoft: "rgba(99, 102, 241, 0.22)",
    scene: "stock_in_batches",
  },
  {
    id: "stock_adjust",
    number: "08",
    audience: "OWNER",
    durationSec: 11,
    titleEn: "Manual Stock Fix, Outgoing & Expiry Alerts",
    titleKn: "ಸ್ಟಾಕ್ ಬದಲಾವಣೆ ಮತ್ತು ಎಕ್ಸ್‌ಪೈರಿ ಎಚ್ಚರಿಕೆ",
    taglineEn: "Record damaged, returned, or sample items honestly",
    taglineKn: "ಹಾಳಾದ, ವಾಪಸ್ ಆದ ಅಥವಾ ಖಾಲಿ ಆಗುವ ಸಾಮಾನುಗಳ ಲೆಕ್ಕ",
    whereToTapEn: "Products → Tap stock number → Adjust   |   Stock-In → Outgoing",
    whereToTapKn: "Products → ಸ್ಟಾಕ್ ಸಂಖ್ಯೆ ಒತ್ತಿ → Adjust   |   Stock-In → Outgoing",
    narrationEn:
      "If a packet breaks or expires, or a regular takes something without a bill, you can adjust the stock count in two taps. Whenever stock drops below your low level, or a product is close to expiring, KiranaMitra warns you immediately.",
    narrationKn:
      "ಯಾವುದಾದರೂ ಪ್ಯಾಕೆಟ್ ಒಡೆದು ಹೋದರೆ ಅಥವಾ ಹಾಳಾದರೆ, 2 ಟ್ಯಾಪ್‌ನಲ್ಲಿ ಸ್ಟಾಕ್ ಸರಿ ಮಾಡಬಹುದು. ಸ್ಟಾಕ್ ಕಡಿಮೆ ಆದಾಗ ಅಥವಾ ಎಕ್ಸ್‌ಪೈರಿ ಹತ್ತಿರ ಬಂದಾಗ ಆಪ್ ತಾನಾಗಿಯೇ ನಿಮಗೆ ಎಚ್ಚರಿಕೆ ಕೊಡುತ್ತದೆ.",
    highlightsEn: [
      "Every stock change saves exact date, time & reason",
      "Low-stock red badge appears on Dashboard",
      "Catch expiring packets before losing money",
    ],
    highlightsKn: [
      "ಪ್ರತಿ ಬದಲಾವಣೆಯ ಸಮಯ ಮತ್ತು ಕಾರಣ ಸೇವ್ ಆಗುತ್ತದೆ",
      "ಕಡಿಮೆ ಸ್ಟಾಕ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ ಕೆಂಪು ಬ್ಯಾಡ್ಜ್ ತೋರಿಸುತ್ತದೆ",
      "ನಷ್ಟ ಆಗುವ ಮೊದಲೇ ಎಕ್ಸ್‌ಪೈರಿ ಸಾಮಾನು ಮಾರಬಹುದು",
    ],
    accent: "#f97316",
    accentSoft: "rgba(249, 115, 22, 0.22)",
    scene: "stock_adjust",
  },
  {
    id: "billing_cart",
    number: "09",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "Fast Counter Billing (Step-by-Step)",
    titleKn: "ಕೌಂಟರ್‌ನಲ್ಲಿ ವೇಗವಾಗಿ ಬಿಲ್ ಮಾಡುವುದು",
    taglineEn: "Search, scan, loose weight & 'Give for ₹50'",
    taglineKn: "ಹುಡುಕಿ, ಸ್ಕ್ಯಾನ್ ಮಾಡಿ, ತೂಕ ಅಥವಾ '₹50 ಕ್ಕೆ ಕೊಡು'",
    whereToTapEn: "Bottom bar → Billing → Search / Scan → Tap item to add",
    whereToTapKn: "ಕೆಳಗಿನ ಬಾರ್ → Billing → ಹುಡುಕಿ / ಸ್ಕ್ಯಾನ್ → ಸಾಮಾನು ಒತ್ತಿ",
    narrationEn:
      "When a customer stands at your counter, open Billing. Scan the barcode or type two letters of the item name. If they ask for ₹50 worth of sugar or rice, just enter ₹50 and the exact grams calculate automatically! Add a discount if needed.",
    narrationKn:
      "ಗ್ರಾಹಕರು ಕೌಂಟರ್‌ಗೆ ಬಂದಾಗ Billing ತೆರೆಯಿರಿ. ಬಾರ್‌ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ಅಥವಾ ಹೆಸರಿನ 2 ಅಕ್ಷರ ಟೈಪ್ ಮಾಡಿ. '₹50 ಕ್ಕೆ ಸಕ್ಕರೆ ಕೊಡಿ' ಅಂದರೆ ₹50 ಹಾಕಿದರೆ ತಾನಾಗಿಯೇ ತೂಕ ಲೆಕ್ಕ ಹಾಕುತ್ತದೆ!",
    highlightsEn: [
      "Tap + / − to change quantity instantly",
      "Buy-by-₹ calculator for loose items",
      "Works 100% offline if mobile data goes down!",
    ],
    highlightsKn: [
      "ಪ್ರಮಾಣ ಬದಲಿಸಲು + / − ಬಟನ್ ಒತ್ತಿ",
      "ಲೂಸ್ ಸಾಮಾನುಗಳಿಗೆ '₹ ಮೊತ್ತದಿಂದ ತೂಕ' ಲೆಕ್ಕ",
      "ಇಂಟರ್‌ನೆಟ್ ಹೋದರೂ ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿ ಬಿಲ್ ಆಗುತ್ತದೆ!",
    ],
    accent: "#f59e0b",
    accentSoft: "rgba(245, 158, 11, 0.22)",
    scene: "billing_cart",
  },
  {
    id: "billing_pay_history",
    number: "10",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "Payment Choice, Receipt & Bill History",
    titleKn: "ಹಣದ ವಿಧಾನ, ರಸೀದಿ ಮತ್ತು ಹಳೆ ಬಿಲ್‌ಗಳು",
    taglineEn: "Cash, UPI, Udhaar, or Split — reprint any old bill",
    taglineKn: "ನಗದು, UPI, ಉಧಾರ್ ಅಥವಾ ಅರ್ಧ-ಅರ್ಧ — ಹಳೆ ಬಿಲ್ ಮತ್ತೆ ಪ್ರಿಂಟ್",
    whereToTapEn: "Billing → Pick Cash/UPI/Udhaar/Split → Complete Bill",
    whereToTapKn: "Billing → Cash/UPI/Udhaar/Split ಆರಿಸಿ → Complete Bill",
    narrationEn:
      "Pick how the customer pays: Cash, UPI, Udhaar, or Split if they pay half now and half later. You can also link the customer's name even for Cash or UPI so it saves in their portal! Tap Complete Bill to print or share, and find every old bill inside Bill History.",
    narrationKn:
      "ಗ್ರಾಹಕರು ಹೇಗೆ ಹಣ ಕೊಡುತ್ತಾರೆ ಆರಿಸಿ: ನಗದು, UPI, ಉಧಾರ್ ಅಥವಾ ಅರ್ಧ-ಅರ್ಧ. ನಗದು/UPI ಗೂ ಗ್ರಾಹಕರ ಹೆಸರು ಜೋಡಿಸಿದರೆ ಅವರ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಸೇವ್ ಆಗುತ್ತದೆ. Complete Bill ಒತ್ತಿದರೆ ರಸೀದಿ ರೆಡಿ, ಹಳೆ ಬಿಲ್‌ಗಳು Bill History ನಲ್ಲಿ ಸಿಗುತ್ತವೆ.",
    highlightsEn: [
      "Split payment auto-adds remaining amount to Udhaar",
      "Link any customer even on Cash/UPI counter sales",
      "Thermal / A4 printable receipt & Bill History search",
    ],
    highlightsKn: [
      "ಅರ್ಧ-ಅರ್ಧ ಹಣ ಕೊಟ್ಟರೆ ಉಳಿದದ್ದು ತಾನಾಗಿಯೇ ಉಧಾರ್‌ಗೆ ಸೇರುತ್ತದೆ",
      "ನಗದು/UPI ಬಿಲ್‌ಗಳನ್ನೂ ಗ್ರಾಹಕರ ಖಾತೆಗೆ ಸೇರಿಸಬಹುದು",
      "ರಸೀದಿ ಪ್ರಿಂಟ್ ಮಾಡಿ ಮತ್ತು ಹಳೆ ಬಿಲ್‌ಗಳನ್ನು ಹುಡುಕಿ",
    ],
    accent: "#eab308",
    accentSoft: "rgba(234, 179, 8, 0.22)",
    scene: "billing_pay_history",
  },
  {
    id: "qr_poster",
    number: "11",
    audience: "OWNER",
    durationSec: 10,
    titleEn: "Print Your Shop QR Code Poster",
    titleKn: "ನಿಮ್ಮ ಅಂಗಡಿಯ QR ಕೋಡ್ ಪೋಸ್ಟರ್ ಪ್ರಿಂಟ್ ಮಾಡಿ",
    taglineEn: "Paste at counter or share link on WhatsApp",
    taglineKn: "ಕೌಂಟರ್ ಮೇಲೆ ಅಂಟಿಸಿ ಅಥವಾ WhatsApp ನಲ್ಲಿ ಕಳಿಸಿ",
    whereToTapEn: "Settings → Top banner 'Printable Shop QR Poster'",
    whereToTapKn: "Settings → ಮೇಲಿನ 'Printable Shop QR Poster' ಒತ್ತಿ",
    narrationEn:
      "Go to Settings and tap Printable Shop QR Poster. Print it and stick it right on your counter, or share your shop link in customer WhatsApp groups. Customers just scan and order — they do NOT need to download any app!",
    narrationKn:
      "Settings ಗೆ ಹೋಗಿ 'Printable Shop QR Poster' ಒತ್ತಿ. ಇದನ್ನು ಪ್ರಿಂಟ್ ಮಾಡಿ ಕೌಂಟರ್ ಮೇಲೆ ಅಂಟಿಸಿ ಅಥವಾ WhatsApp ಗ್ರೂಪ್‌ನಲ್ಲಿ ಶೇರ್ ಮಾಡಿ. ಗ್ರಾಹಕರು ಯಾವುದೇ ಆಪ್ ಡೌನ್‌ಲೋಡ್ ಮಾಡದೇ ಆರ್ಡರ್ ಮಾಡಬಹುದು!",
    highlightsEn: [
      "Clean A4 poster ready for any printer",
      "Share your /s/your-shop link on WhatsApp Status",
      "Pause online orders anytime from Settings",
    ],
    highlightsKn: [
      "ಯಾವುದೇ ಪ್ರಿಂಟರ್‌ನಲ್ಲಿ A4 ಪೋಸ್ಟರ್ ಪ್ರಿಂಟ್ ಮಾಡಬಹುದು",
      "ನಿಮ್ಮ ಶಾಪ್ ಲಿಂಕ್ WhatsApp ಸ್ಟೇಟಸ್‌ನಲ್ಲಿ ಹಾಕಿ",
      "ಬೇಕಾದಾಗ Settings ನಿಂದ ಆನ್‌ಲೈನ್ ಆರ್ಡರ್ ನಿಲ್ಲಿಸಬಹುದು",
    ],
    accent: "#14b8a6",
    accentSoft: "rgba(20, 184, 166, 0.22)",
    scene: "qr_poster",
  },
  {
    id: "customer_scan",
    number: "12",
    audience: "CUSTOMER",
    durationSec: 11,
    titleEn: "Customer Side: Scan & Pick Items",
    titleKn: "ಗ್ರಾಹಕರ ಬದಿ: QR ಸ್ಕ್ಯಾನ್ ಮತ್ತು ಸಾಮಾನು ಆರಿಸಿ",
    taglineEn: "No app download — works straight in phone browser",
    taglineKn: "ಆಪ್ ಡೌನ್‌ಲೋಡ್ ಬೇಡ — ನೇರವಾಗಿ ಫೋನ್ ಬ್ರೌಸರ್‌ನಲ್ಲಿ",
    whereToTapEn: "Customer scans QR → Tap '+' on items → Tap 'View Cart'",
    whereToTapKn: "ಗ್ರಾಹಕರು QR ಸ್ಕ್ಯಾನ್ → '+' ಒತ್ತಿ → 'View Cart' ಒತ್ತಿ",
    narrationEn:
      "Now let's see what your customer sees! They scan your QR with their phone camera. Your shop opens instantly with your chosen 3D theme. They see live in-stock items, selling price, and GST — then tap plus to add items to their cart.",
    narrationKn:
      "ಈಗ ಗ್ರಾಹಕರಿಗೆ ಏನು ಕಾಣುತ್ತದೆ ನೋಡೋಣ! ಅವರು QR ಸ್ಕ್ಯಾನ್ ಮಾಡಿದ ತಕ್ಷಣ ನಿಮ್ಮ ಅಂಗಡಿ 3D ಥೀಮ್‌ನೊಂದಿಗೆ ತೆರೆಯುತ್ತದೆ. ಸ್ಟಾಕ್ ಇರುವ ಸಾಮಾನು, ಬೆಲೆ ಮತ್ತು GST ನೋಡಿ '+' ಒತ್ತಿ ಬುಟ್ಟಿಗೆ ಸೇರಿಸುತ್ತಾರೆ.",
    highlightsEn: [
      "Choose Store Pickup or Home Delivery",
      "Live Subtotal, GST & Grand Total shown upfront",
      "Shows customer's previous pending balance if logged in",
    ],
    highlightsKn: [
      "ಅಂಗಡಿಯಿಂದ ತೆಗೆದುಕೊಳ್ಳುವುದು ಅಥವಾ ಹೋಮ್ ಡೆಲಿವರಿ ಆಯ್ಕೆ",
      "ಒಟ್ಟು ಮೊತ್ತ ಮತ್ತು GST ಮೊದಲೇ ಸ್ಪಷ್ಟವಾಗಿ ಕಾಣುತ್ತದೆ",
      "ಲಾಗಿನ್ ಇದ್ದರೆ ಹಳೆ ಉಧಾರ್ ಬಾಕಿಯೂ ಕಾಣುತ್ತದೆ",
    ],
    accent: "#8b5cf6",
    accentSoft: "rgba(139, 92, 246, 0.22)",
    scene: "customer_scan",
  },
  {
    id: "customer_pay",
    number: "13",
    audience: "CUSTOMER",
    durationSec: 13,
    titleEn: "Customer Side: 3 Easy Payment Choices",
    titleKn: "ಗ್ರಾಹಕರ ಬದಿ: ಹಣ ಪಾವತಿಗೆ 3 ಸುಲಭ ಆಯ್ಕೆಗಳು",
    taglineEn: "Pay UPI + upload screenshot, Cash, or Pay Later",
    taglineKn: "UPI ಸ್ಕ್ರೀನ್‌ಶಾಟ್, ನಗದು, ಅಥವಾ ಆಮೇಲೆ ಕೊಡುವ ಉಧಾರ್",
    whereToTapEn: "Checkout → Pick UPI / Cash in Shop / Pay Later → Place Order",
    whereToTapKn: "ಚೆಕ್‌ಔಟ್ → UPI / Cash / Pay Later ಆರಿಸಿ → Place Order",
    narrationEn:
      "At checkout, customers get three clear choices. Option 1: Pay Now by UPI and upload their payment screenshot straight to you. Option 2: Pay Cash in Shop when picking up. Option 3: Pay Later and add to their Ledger balance.",
    narrationKn:
      "ಚೆಕ್‌ಔಟ್‌ನಲ್ಲಿ 3 ಸುಲಭ ಆಯ್ಕೆ ಇರುತ್ತವೆ. 1: ಈಗಲೇ UPI ಮಾಡಿ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡುವುದು. 2: ಅಂಗಡಿಗೆ ಬಂದು ನಗದು ಕೊಡುವುದು. 3: ಈಗ ತೆಗೆದುಕೊಂಡು ಉಧಾರ್ ಖಾತೆಗೆ ಸೇರಿಸುವುದು.",
    highlightsEn: [
      "UPI screenshot goes privately to owner ONLY",
      "Never marks paid automatically until owner confirms!",
      "Pay Later requires customer's registered account",
    ],
    highlightsKn: [
      "UPI ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಕೇವಲ ಅಂಗಡಿ ಮಾಲೀಕರಿಗೆ ಮಾತ್ರ ಕಾಣಿಸುತ್ತದೆ",
      "ಮಾಲೀಕರು ಚೆಕ್ ಮಾಡಿ OK ಅಂದ ನಂತರವೇ Paid ಆಗುತ್ತದೆ",
      "Pay Later ಆಯ್ಕೆಗೆ ಗ್ರಾಹಕರ ಖಾತೆ ಬೇಕು",
    ],
    accent: "#a855f7",
    accentSoft: "rgba(168, 85, 247, 0.22)",
    scene: "customer_pay",
  },
  {
    id: "customer_portal",
    number: "14",
    audience: "CUSTOMER",
    durationSec: 13,
    titleEn: "Customer Portal: @username & Live Tracking",
    titleKn: "ಗ್ರಾಹಕರ ಪೋರ್ಟಲ್: @username ಮತ್ತು ಲೈವ್ ಸ್ಟೇಟಸ್",
    taglineEn: "Every online AND offline customer gets a portal automatically",
    taglineKn: "ಆನ್‌ಲೈನ್ ಮತ್ತು ಆಫ್‌ಲೈನ್ ಇಬ್ಬರಿಗೂ ತಾನಾಗಿಯೇ ಖಾತೆ",
    whereToTapEn: "Storefront top → Tap 'My Account' (or open /s/shop/account)",
    whereToTapKn: "ಮೇಲ್ಭಾಗದಲ್ಲಿ 'My Account' ಒತ್ತಿ (/s/shop/account)",
    narrationEn:
      "Every customer — even someone who only bought offline — automatically gets a unique username like @ramesh_9845. Inside My Account they can track live order status, see every past bill, check payments, and see their exact due balance. Your buy price and profit are NEVER shown!",
    narrationKn:
      "ಆನ್‌ಲೈನ್ ಅಥವಾ ಆಫ್‌ಲೈನ್ — ಪ್ರತಿಯೊಬ್ಬ ಗ್ರಾಹಕರಿಗೂ @ramesh_9845 ರೀತಿಯ ವಿಶೇಷ ಯೂಸರ್‌ನೇಮ್ ಸಿಗುತ್ತದೆ. ಅವರು ಆರ್ಡರ್ ಸ್ಟೇಟಸ್, ಹಳೆ ಬಿಲ್ ಮತ್ತು ಉಧಾರ್ ಬಾಕಿ ನೋಡಬಹುದು. ಆದರೆ ನಿಮ್ಮ ಖರೀದಿ ಬೆಲೆ ಮತ್ತು ಲಾಭ ಎಂದಿಗೂ ಕಾಣಿಸುವುದಿಲ್ಲ!",
    highlightsEn: [
      "Live status: Placed → Accepted → Ready → Completed",
      "All past bills show Previous + New Balance clearly",
      "100% private: zero buy price or profit exposed",
    ],
    highlightsKn: [
      "ಲೈವ್ ಸ್ಟೇಟಸ್: ಬಂತು → ಒಪ್ಪಿದೆವು → ರೆಡಿ → ಮುಗಿಯಿತು",
      "ಬಿಲ್‌ನಲ್ಲಿ ಹಳೆ ಬಾಕಿ + ಹೊಸ ಬಾಕಿ ಸ್ಪಷ್ಟವಾಗಿ ಇರುತ್ತದೆ",
      "ಪೂರ್ತಿ ಸುರಕ್ಷಿತ: ಖರೀದಿ ಬೆಲೆ ಅಥವಾ ಲಾಭ ಕಾಣಿಸಲ್ಲ",
    ],
    accent: "#ec4899",
    accentSoft: "rgba(236, 72, 153, 0.22)",
    scene: "customer_portal",
  },
  {
    id: "owner_qr_orders",
    number: "15",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "Owner Side: Accepting Online QR Orders",
    titleKn: "ಮಾಲೀಕರ ಬದಿ: ಆನ್‌ಲೈನ್ QR ಆರ್ಡರ್ ನೋಡುವುದು",
    taglineEn: "Live sound alert & private UPI screenshot check",
    taglineKn: "ಲೈವ್ ಸೌಂಡ್ ಅಲರ್ಟ್ ಮತ್ತು UPI ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಚೆಕ್",
    whereToTapEn: "Bottom bar → Orders → Tap 'View Payment Screenshot' → Accept",
    whereToTapKn: "ಕೆಳಗಿನ ಬಾರ್ → Orders → 'View Screenshot' → Accept ಒತ್ತಿ",
    narrationEn:
      "When a customer orders online, your Orders tab alerts you immediately with a badge. If they uploaded a UPI screenshot, tap View Payment Screenshot, verify the money actually arrived in your bank app, and then tap Mark Paid, Accept, and Ready!",
    narrationKn:
      "ಗ್ರಾಹಕರು ಆರ್ಡರ್ ಮಾಡಿದ ತಕ್ಷಣ ನಿಮ್ಮ Orders ಟ್ಯಾಬ್‌ನಲ್ಲಿ ಅಲರ್ಟ್ ಬರುತ್ತದೆ. ಅವರು UPI ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಕಳಿಸಿದ್ದರೆ ತೆರೆದು ನೋಡಿ, ನಿಮ್ಮ ಬ್ಯಾಂಕ್‌ನಲ್ಲಿ ಹಣ ಬಂದಿದೆಯೇ ಖಚಿತಪಡಿಸಿಕೊಂಡು Mark Paid, Accept ಮತ್ತು Ready ಒತ್ತಿ!",
    highlightsEn: [
      "Live badge + sound alert when new order arrives",
      "Screenshots stay private inside owner portal only",
      "Customer sees every status update automatically",
    ],
    highlightsKn: [
      "ಹೊಸ ಆರ್ಡರ್ ಬಂದ ತಕ್ಷಣ ಲೈವ್ ಅಲರ್ಟ್ ಮತ್ತು ಶಬ್ದ",
      "ಸ್ಕ್ರೀನ್‌ಶಾಟ್‌ಗಳು ಕೇವಲ ಮಾಲೀಕರಿಗೆ ಮಾತ್ರ ಕಾಣಿಸುತ್ತವೆ",
      "ನೀವು ಅಪ್‌ಡೇಟ್ ಮಾಡಿದ ತಕ್ಷಣ ಗ್ರಾಹಕರಿಗೆ ಕಾಣಿಸುತ್ತದೆ",
    ],
    accent: "#0284c7",
    accentSoft: "rgba(2, 132, 199, 0.22)",
    scene: "owner_qr_orders",
  },
  {
    id: "owner_phone_orders",
    number: "16",
    audience: "OWNER",
    durationSec: 12,
    titleEn: "Orders for Customers Without Smartphones",
    titleKn: "ಸ್ಮಾರ್ಟ್‌ಫೋನ್ ಇಲ್ಲದವರಿಗೆ ಫೋನ್ / ಅಂಗಡಿ ಆರ್ಡರ್",
    taglineEn: "Phone calls & walk-ins use the exact same pipeline",
    taglineKn: "ಫೋನ್ ಕಾಲ್ ಅಥವಾ ಅಂಗಡಿ ಆರ್ಡರ್ ಒಂದೇ ಸಿಸ್ಟಮ್‌ನಲ್ಲಿ",
    whereToTapEn: "Orders → Top button '+ New Phone / Walk-in Order'",
    whereToTapKn: "Orders → ಮೇಲಿನ '+ New Phone / Walk-in Order' ಒತ್ತಿ",
    narrationEn:
      "Many regular customers don't have smartphones — they just call you or visit the shop. Tap New Phone or Walk-in Order, pick the customer or type their name and number, add items, and save! Stock deducts and their portal @username is created automatically.",
    narrationKn:
      "ಸ್ಮಾರ್ಟ್‌ಫೋನ್ ಇಲ್ಲದ ಗ್ರಾಹಕರು ಫೋನ್ ಮಾಡಿ ಆರ್ಡರ್ ಕೊಟ್ಟರೆ, '+ New Phone / Walk-in Order' ಒತ್ತಿ. ಹೆಸರು, ನಂಬರ್ ಮತ್ತು ಸಾಮಾನು ಸೇರಿಸಿ ಸೇವ್ ಮಾಡಿ. ಸ್ಟಾಕ್ ಕಡಿಮೆ ಆಗುತ್ತದೆ ಮತ್ತು ಅವರಿಗೂ @username ತಾನಾಗಿಯೇ ಸಿಗುತ್ತದೆ!",
    highlightsEn: [
      "Works even when online QR ordering is paused",
      "Pick Phone Call or Walk-in Shop Order",
      "Auto-adds offline customer to Customer Portal",
    ],
    highlightsKn: [
      "ಆನ್‌ಲೈನ್ ಆರ್ಡರ್ ನಿಲ್ಲಿಸಿದ್ದರೂ ಇದು ಕೆಲಸ ಮಾಡುತ್ತದೆ",
      "ಫೋನ್ ಕಾಲ್ ಅಥವಾ ವಾಕ್-ಇನ್ ಆರ್ಡರ್ ಆಯ್ಕೆ ಇದೆ",
      "ಆಫ್‌ಲೈನ್ ಗ್ರಾಹಕರು ತಾನಾಗಿಯೇ ಪೋರ್ಟಲ್‌ಗೆ ಸೇರುತ್ತಾರೆ",
    ],
    accent: "#0d9488",
    accentSoft: "rgba(13, 148, 136, 0.22)",
    scene: "owner_phone_orders",
  },
  {
    id: "dual_bills",
    number: "17",
    audience: "OWNER",
    durationSec: 13,
    titleEn: "Complete Order → Auto Stock + Dual Bills",
    titleKn: "ಆರ್ಡರ್ ಪೂರ್ಣ → ಆಟೋ ಸ್ಟಾಕ್ + 2 ಬಿಲ್‌ಗಳು",
    taglineEn: "1 Customer Bill to share + 1 Private Profit Bill for you",
    taglineKn: "1 ಗ್ರಾಹಕರಿಗೆ ಕಳಿಸುವ ಬಿಲ್ + 1 ನಿಮ್ಮ ಖಾಸಗಿ ಲಾಭದ ಬಿಲ್",
    whereToTapEn: "Orders → Tap 'Complete & Generate Bills'",
    whereToTapKn: "Orders → 'Complete & Generate Bills' ಒತ್ತಿ",
    narrationEn:
      "When the order is handed over, tap Complete and Generate Bills. Stock updates automatically with zero double deduction. You instantly get two tabs: Bill 1 is the clean Customer Bill with previous plus new balance to share on WhatsApp. Bill 2 is your private Owner Profit Bill showing exact profit on every item!",
    narrationKn:
      "ಸಾಮಾನು ಕೊಟ್ಟ ನಂತರ 'Complete & Generate Bills' ಒತ್ತಿ. ಸ್ಟಾಕ್ ಸರಿಯಾಗಿ ಕಡಿಮೆ ಆಗುತ್ತದೆ. ತಕ್ಷಣ 2 ಬಿಲ್ ಸಿಗುತ್ತವೆ: 1) ಹಳೆ ಮತ್ತು ಹೊಸ ಬಾಕಿ ಇರುವ ಗ್ರಾಹಕರ ಬಿಲ್ (WhatsApp ಕಳಿಸಲು). 2) ನಿಮ್ಮ ಖಾಸಗಿ ಲಾಭದ ಬಿಲ್!",
    highlightsEn: [
      "Customer Bill: items, GST, Prev → New Balance",
      "Owner Profit Bill: buy, sell, margin % & net profit",
      "Udhaar ledger updates automatically on Pay Later",
    ],
    highlightsKn: [
      "ಗ್ರಾಹಕರ ಬಿಲ್: ಸಾಮಾನು, GST, ಹಳೆ → ಹೊಸ ಬಾಕಿ",
      "ಲಾಭದ ಬಿಲ್: ಖರೀದಿ, ಮಾರಾಟ, ಮಾರ್ಜಿನ್ % ಮತ್ತು ಲಾಭ",
      "Pay Later ಇದ್ದರೆ ಉಧಾರ್ ಲೆಕ್ಕ ತಾನಾಗಿಯೇ ಅಪ್‌ಡೇಟ್",
    ],
    accent: "#10b981",
    accentSoft: "rgba(16, 185, 129, 0.22)",
    scene: "dual_bills",
  },
  {
    id: "udhaar_360",
    number: "18",
    audience: "OWNER",
    durationSec: 14,
    titleEn: "Udhaar 360°: Live Balances & Full History",
    titleKn: "ಉಧಾರ್ 360°: ಲೈವ್ ಬಾಕಿ ಮತ್ತು ಪೂರ್ತಿ ಇತಿಹಾಸ",
    taglineEn: "Every customer's purchases, payments & dues in one tap",
    taglineKn: "ಪ್ರತಿ ಗ್ರಾಹಕರ ಖರೀದಿ, ಪಾವತಿ ಮತ್ತು ಬಾಕಿ ಒಂದೇ ಟ್ಯಾಪ್‌ನಲ್ಲಿ",
    whereToTapEn: "Bottom bar → Udhaar → Tap any customer row",
    whereToTapKn: "ಕೆಳಗಿನ ಬಾರ್ → Udhaar → ಯಾವುದೇ ಗ್ರಾಹಕರ ಹೆಸರು ಒತ್ತಿ",
    narrationEn:
      "Tap Udhaar to immediately see the total pending money from ALL customers at the very top. Below it, tap any customer to open their complete timeline — every bill, order, payment, and adjustment with exact date and time. Record payments in Cash or UPI with instant live balance updates and send WhatsApp reminders in one tap!",
    narrationKn:
      "Udhaar ಒತ್ತಿದ ತಕ್ಷಣ ಮೇಲ್ಭಾಗದಲ್ಲಿ ಎಲ್ಲಾ ಗ್ರಾಹಕರಿಂದ ಬರಬೇಕಾದ ಒಟ್ಟು ಬಾಕಿ ಕಾಣಿಸುತ್ತದೆ. ಕೆಳಗೆ ಯಾರ ಹೆಸರಾದರೂ ಒತ್ತಿದರೆ ಅವರ ಪೂರ್ತಿ ಬಿಲ್, ಆರ್ಡರ್ ಮತ್ತು ಹಣದ ಇತಿಹಾಸ ಬರುತ್ತದೆ. ನಗದು/UPI ಪಾವತಿ ಸೇರಿಸಿ, 1 ಟ್ಯಾಪ್‌ನಲ್ಲಿ WhatsApp ರಿಮೈಂಡರ್ ಕಳಿಸಿ!",
    highlightsEn: [
      "Top banner shows live Total Due across ALL customers",
      "4 tabs: All History · Pay & Ledger · Bills · Orders",
      "1-tap WhatsApp Reminder & Share Portal button",
    ],
    highlightsKn: [
      "ಮೇಲೆ ಎಲ್ಲಾ ಗ್ರಾಹಕರ ಒಟ್ಟು ಲೈವ್ ಬಾಕಿ ಕಾಣಿಸುತ್ತದೆ",
      "4 ಟ್ಯಾಬ್‌ಗಳು: ಪೂರ್ತಿ ಇತಿಹಾಸ · ಪಾವತಿ · ಬಿಲ್ · ಆರ್ಡರ್",
      "1 ಟ್ಯಾಪ್‌ನಲ್ಲಿ WhatsApp ರಿಮೈಂಡರ್ ಮತ್ತು ಪೋರ್ಟಲ್ ಲಿಂಕ್",
    ],
    accent: "#f43f5e",
    accentSoft: "rgba(244, 63, 94, 0.22)",
    scene: "udhaar_360",
  },
  {
    id: "reports_profit",
    number: "19",
    audience: "OWNER",
    durationSec: 13,
    titleEn: "Reports: Profit, Loss Alert, Stock Log & Export",
    titleKn: "ರಿಪೋರ್ಟ್ಸ್: ಲಾಭ, ನಷ್ಟದ ಎಚ್ಚರಿಕೆ ಮತ್ತು ಸ್ಟಾಕ್ ಲಾಗ್",
    taglineEn: "Any date range — complete transparency for every rupee",
    taglineKn: "ಯಾವುದೇ ದಿನಾಂಕ ಆರಿಸಿ — ಪ್ರತಿ ರೂಪಾಯಿಯ ಪೂರ್ತಿ ಲೆಕ್ಕ",
    whereToTapEn: "Menu → Reports → Pick Date Range → Customers / Stock Log",
    whereToTapKn: "ಮೆನು → Reports → ದಿನಾಂಕ ಆರಿಸಿ → Customers / Stock Log",
    narrationEn:
      "Open Reports to pick Today, 1 Month, 1 Year, or any custom date and time. See total sales, GST, cost, and net profit. Check the Customers tab for profit per customer, Stock Log for every item movement with exact time, and watch for red Loss Alerts so you never sell below cost. Export to Excel or CSV anytime!",
    narrationKn:
      "Reports ನಲ್ಲಿ ಇವತ್ತು, 1 ತಿಂಗಳು, 1 ವರ್ಷ ಅಥವಾ ಯಾವುದೇ ದಿನಾಂಕ ಆರಿಸಿ ಒಟ್ಟು ಮಾರಾಟ, GST ಮತ್ತು ಲಾಭ ನೋಡಿ. Customers ಟ್ಯಾಬ್‌ನಲ್ಲಿ ಪ್ರತಿ ಗ್ರಾಹಕರ ಲಾಭ, Stock Log ನಲ್ಲಿ ಪ್ರತಿ ಸ್ಟಾಕ್ ಬದಲಾವಣೆ, ಮತ್ತು ನಷ್ಟ ತಡೆಯಲು ಕೆಂಪು Loss Alert ಸಿಗುತ್ತದೆ!",
    highlightsEn: [
      "Exact Ordered At & Updated At timestamps everywhere",
      "Red Loss Alert highlights any bill sold below cost",
      "Export saved history + Refer friends on WhatsApp!",
    ],
    highlightsKn: [
      "ಪ್ರತಿ ಆರ್ಡರ್ ಮತ್ತು ಅಪ್‌ಡೇಟ್ ಆದ ನಿಖರ ಸಮಯ ಇರುತ್ತದೆ",
      "ಖರೀದಿಗಿಂತ ಕಡಿಮೆ ಬೆಲೆಗೆ ಮಾರಿದರೆ ಕೆಂಪು ಎಚ್ಚರಿಕೆ",
      "Excel/CSV ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ ಮತ್ತು ಸ್ನೇಹಿತರಿಗೆ ಶೇರ್ ಮಾಡಿ!",
    ],
    accent: "#f59e0b",
    accentSoft: "rgba(245, 158, 11, 0.22)",
    scene: "reports_profit",
  },
  {
    id: "settings_themes_cta",
    number: "20",
    audience: "INTRO",
    durationSec: 13,
    titleEn: "Settings, Staff, 10 3D Themes & Start Free!",
    titleKn: "ಸೆಟ್ಟಿಂಗ್ಸ್, ಸಿಬ್ಬಂದಿ, 10 3D ಥೀಮ್‌ಗಳು ಮತ್ತು ಶುರು ಮಾಡಿ!",
    taglineEn: "Full control in your hands — ₹299/month per shop",
    taglineKn: "ಪೂರ್ತಿ ನಿಯಂತ್ರಣ ನಿಮ್ಮ ಕೈಯಲ್ಲಿ — ತಿಂಗಳಿಗೆ ₹299 ಮಾತ್ರ",
    whereToTapEn: "Menu → Settings → Themes / Staff / Plan Renewal / IoT Scale",
    whereToTapKn: "ಮೆನು → Settings → 3D ಥೀಮ್ / ಸಿಬ್ಬಂದಿ / ಪ್ಲಾನ್ / ಸ್ಕೇಲ್",
    narrationEn:
      "Inside Settings, add staff helpers, switch your shop type, toggle GST-inclusive prices, or renew ₹299 per month using UPI QR. Make your shop shine with 10 smooth 3D animated backgrounds like Liquid Silk, Aurora Borealis, and Royal Saffron. Grocery and wholesale shops can also link an IoT weight scale for low-stock alerts only. Start free today!",
    narrationKn:
      "Settings ನಲ್ಲಿ ಸಿಬ್ಬಂದಿ ಸೇರಿಸಿ, ಅಂಗಡಿ ಪ್ರಕಾರ ಬದಲಿಸಿ, ಮತ್ತು UPI QR ಮೂಲಕ ₹299/ತಿಂಗಳು ನವೀಕರಿಸಿ. Liquid Silk, Aurora Borealis, Royal Saffron ರೀತಿಯ 10 ಅದ್ಭುತ 3D ಬ್ಯಾಕ್‌ಗ್ರೌಂಡ್ ಆರಿಸಿ. ಇಂದೇ ಉಚಿತವಾಗಿ ಶುರು ಮಾಡಿ!",
    highlightsEn: [
      "10 live 60fps 3D themes + custom photo upload",
      "Staff accounts, UPI renewal & optional IoT alert scale",
      "Start now: kiranamitra-omega.vercel.app/login?mode=signup",
    ],
    highlightsKn: [
      "10 ಲೈವ್ 3D ಥೀಮ್‌ಗಳು ಮತ್ತು ನಿಮ್ಮದೇ ಫೋಟೋ ಆಯ್ಕೆ",
      "ಸಿಬ್ಬಂದಿ ಲಾಗಿನ್, UPI ನವೀಕರಣ ಮತ್ತು IoT ಅಲರ್ಟ್ ಸ್ಕೇಲ್",
      "ಈಗಲೇ ಶುರು ಮಾಡಿ: kiranamitra-omega.vercel.app",
    ],
    accent: "#a855f7",
    accentSoft: "rgba(168, 85, 247, 0.22)",
    scene: "settings_themes_cta",
  },
];

export const TOTAL_DEMO_SECONDS = DEMO_CHAPTERS.reduce((s, c) => s + c.durationSec, 0);
