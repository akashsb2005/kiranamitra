export type DemoAudience = "INTRO" | "OWNER" | "CUSTOMER";

export interface DemoChapter {
  id: string;
  number: string;
  audience: DemoAudience;
  durationSec: number;
  title: string;
  tagline: string;
  narration: string;
  highlights: string[];
  accent: string;
  accentSoft: string;
  scene:
    | "intro"
    | "onboarding"
    | "products"
    | "billing"
    | "batches"
    | "qr_poster"
    | "customer_browse"
    | "customer_portal"
    | "owner_orders"
    | "dual_bills"
    | "udhaar_reports"
    | "themes_cta";
}

export const DEMO_CHAPTERS: ReadonlyArray<DemoChapter> = [
  {
    id: "intro",
    number: "01",
    audience: "INTRO",
    durationSec: 11,
    title: "One App for Every Shop & Wholesale Trade",
    tagline: "Complete Owner + Customer Digital Counter",
    narration:
      "Welcome to KiranaMitra! One smart app built for Grocery, Wholesale Spices, Stationery, Dry Fruits, Textiles, Bakery, Furniture, and Gift shops — covering both your owner counter and your customer online ordering.",
    highlights: [
      "16+ Retail & Wholesale shop types",
      "Works on Android APK, iPhone & Desktop",
      "English & ಕನ್ನಡ support · ₹299/month",
    ],
    accent: "#14b8a6",
    accentSoft: "rgba(20, 184, 166, 0.22)",
    scene: "intro",
  },
  {
    id: "onboarding",
    number: "02",
    audience: "OWNER",
    durationSec: 12,
    title: "Instant Signup & Choose Your Shop Type",
    tagline: "Zero email verification delays · Ready in 60 seconds",
    narration:
      "Sign up directly with your email and password — no waiting for email links. Pick your exact business type, like Wholesale Stationery or Spice Merchant, and KiranaMitra automatically sets up your starter categories and preferred units.",
    highlights: [
      "Direct email & password login (stays signed in!)",
      "Pick from 16 shop categories + Custom type",
      "Auto-creates starter categories & 10-min free trial",
    ],
    accent: "#06b6d4",
    accentSoft: "rgba(6, 182, 212, 0.22)",
    scene: "onboarding",
  },
  {
    id: "products",
    number: "03",
    audience: "OWNER",
    durationSec: 13,
    title: "Add Products, Barcodes & 21 Units",
    tagline: "Live profit margin preview before you save",
    narration:
      "Tap Add Product, scan any barcode with your phone camera, add optional Brand and GST HSN Code, and choose from 21 units like box, carton, sack, quintal, ream, or kilograms. See your exact profit per unit immediately.",
    highlights: [
      "Phone camera barcode scanner",
      "21 units: pcs, kg, box, carton, sack, quintal, ream",
      "Brand, HSN Code, GST %, buy & sell price margin",
    ],
    accent: "#10b981",
    accentSoft: "rgba(16, 185, 129, 0.22)",
    scene: "products",
  },
  {
    id: "billing",
    number: "04",
    audience: "OWNER",
    durationSec: 13,
    title: "Fast Counter Billing (Online & Offline)",
    tagline: "Works even when internet drops",
    narration:
      "At the counter, search or scan items in one tap. Support loose weight and buy-by-rupees, choose Cash, UPI, Udhaar, or Split payment, link any customer to save their purchase in their portal, and print a clean GST receipt — even offline.",
    highlights: [
      "Cash, UPI, Udhaar & Split payments",
      "Optional customer link on Cash/UPI bills too",
      "Automatic offline sync & printable receipt",
    ],
    accent: "#f59e0b",
    accentSoft: "rgba(245, 158, 11, 0.22)",
    scene: "billing",
  },
  {
    id: "batches",
    number: "05",
    audience: "OWNER",
    durationSec: 12,
    title: "Multi-Price Stock-In & Expiry Alerts",
    tagline: "Same product, different purchase prices — zero confusion",
    narration:
      "Bought the same item at two different wholesale prices? Stock-In keeps every batch separate with its own cost price, selling price, and expiry date, selling oldest stock first automatically so you never mix up profits.",
    highlights: [
      "Separate batch cost & selling prices",
      "FIFO oldest-batch-first auto deduction",
      "Expiry & low-stock alerts before you lose money",
    ],
    accent: "#6366f1",
    accentSoft: "rgba(99, 102, 241, 0.22)",
    scene: "batches",
  },
  {
    id: "qr_poster",
    number: "06",
    audience: "OWNER",
    durationSec: 10,
    title: "Your Printable Shop QR Code Poster",
    tagline: "Turn every counter into a 24×7 digital store",
    narration:
      "Open Settings and print your shop QR poster. Paste it on your counter, delivery bag, or share your shop link on WhatsApp. Customers scan with any camera — no app download required for them.",
    highlights: [
      "One-click printable A4 QR poster",
      "Direct shop link: /s/your-shop-name",
      "Zero app install needed for customers",
    ],
    accent: "#14b8a6",
    accentSoft: "rgba(20, 184, 166, 0.22)",
    scene: "qr_poster",
  },
  {
    id: "customer_browse",
    number: "07",
    audience: "CUSTOMER",
    durationSec: 14,
    title: "Customer Side: Scan, Order & 3 Pay Choices",
    tagline: "UPI + screenshot proof, Cash in shop, or Pay Later",
    narration:
      "On the customer side, they scan your QR, see live stock, prices, and GST breakdown, and choose one of three payment options: Pay Now by UPI with optional payment screenshot upload, Pay Cash in Shop, or Pay Later to their Ledger.",
    highlights: [
      "Live price & GST preview before checkout",
      "3 choices: UPI, Cash in Shop, or Pay Later (Ledger)",
      "Upload UPI screenshot directly to owner portal",
    ],
    accent: "#8b5cf6",
    accentSoft: "rgba(139, 92, 246, 0.22)",
    scene: "customer_browse",
  },
  {
    id: "customer_portal",
    number: "08",
    audience: "CUSTOMER",
    durationSec: 13,
    title: "Customer Portal: @username & Live Tracking",
    tagline: "Every online AND offline customer gets a portal automatically",
    narration:
      "Every customer — even offline walk-in or phone-order buyers — automatically gets a unique username. They can track live order status, view all past bills, payments, and pending balance. Owner cost and profit are never shown to customers.",
    highlights: [
      "Auto-assigned @username for online & offline buyers",
      "Live order tracker: Accepted → Ready → Completed",
      "Zero buy price or profit ever exposed to customers",
    ],
    accent: "#ec4899",
    accentSoft: "rgba(236, 72, 153, 0.22)",
    scene: "customer_portal",
  },
  {
    id: "owner_orders",
    number: "09",
    audience: "OWNER",
    durationSec: 13,
    title: "Live Orders, Phone Orders & Screenshot Check",
    tagline: "Take orders for customers without smartphones too",
    narration:
      "Back on the owner side, new QR orders alert you live. Customers without smartphones can call or walk in — tap New Phone or Walk-in Order to enter it into the exact same pipeline. Review private UPI payment screenshots securely before confirming.",
    highlights: [
      "Instant QR order alerts with sound & badge",
      "+ New Phone / Walk-in Order for offline customers",
      "Private, owner-only UPI payment screenshot viewer",
    ],
    accent: "#0ea5e9",
    accentSoft: "rgba(14, 165, 233, 0.22)",
    scene: "owner_orders",
  },
  {
    id: "dual_bills",
    number: "10",
    audience: "OWNER",
    durationSec: 13,
    title: "Complete Order → Auto Stock + Dual Bills",
    tagline: "1 shareable Customer Bill + 1 private Owner Profit Bill",
    narration:
      "Stock deducts automatically without double counting. When you click Complete and Generate Bills, KiranaMitra creates two bills: a clean Customer Bill with previous plus new balance to send on WhatsApp, and your private Owner Profit Bill showing exact profit on every item.",
    highlights: [
      "Auto stock deduction + movement log updated",
      "Customer Bill: items, GST, Prev → New Balance",
      "Owner Profit Bill: cost, sell, margin % & net profit",
    ],
    accent: "#10b981",
    accentSoft: "rgba(16, 185, 129, 0.22)",
    scene: "dual_bills",
  },
  {
    id: "udhaar_reports",
    number: "11",
    audience: "OWNER",
    durationSec: 14,
    title: "Udhaar 360° Hub & Transparent Profit Reports",
    tagline: "Every rupee, every customer, every timestamp",
    narration:
      "Open Udhaar to see live total pending balance across all customers instantly. Tap any name for their complete timeline of bills, orders, and payments with optimistic one-tap payment recording. In Reports, filter by any date range, catch below-cost Loss Alerts, inspect the stock log, and share KiranaMitra with friends.",
    highlights: [
      "Live Total Balance Due + Customer 360° timeline",
      "Exact Ordered At / Updated At timestamps",
      "Date-range profit, Loss Alerts & Excel/CSV exports",
    ],
    accent: "#f59e0b",
    accentSoft: "rgba(245, 158, 11, 0.22)",
    scene: "udhaar_reports",
  },
  {
    id: "themes_cta",
    number: "12",
    audience: "INTRO",
    durationSec: 12,
    title: "Top 10 3D Animated Backgrounds & Start Free",
    tagline: "Make your shop & website look truly world-class",
    narration:
      "Choose from ten smooth 3D animated backgrounds like Liquid Silk, Aurora Borealis, Cosmic Galaxy, and Royal Saffron — updating both your owner workspace and customer storefront instantly. Start your free trial today at kiranamitra-omega.vercel.app!",
    highlights: [
      "10 GPU-friendly 60fps 3D themes + custom photo",
      "₹299/month per shop · 10-minute free trial",
      "Visit kiranamitra-omega.vercel.app/login?mode=signup",
    ],
    accent: "#a855f7",
    accentSoft: "rgba(168, 85, 247, 0.22)",
    scene: "themes_cta",
  },
];

export const TOTAL_DEMO_SECONDS = DEMO_CHAPTERS.reduce((s, c) => s + c.durationSec, 0);
