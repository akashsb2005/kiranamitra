import type { ProductUnit } from "@/types/database";

export type BusinessGroup =
  | "Retail Food & Daily Needs"
  | "Wholesale & Bulk Trade"
  | "Home, Lifestyle & Gifts"
  | "Custom";

export interface BusinessTypeConfig {
  id: string;
  group: BusinessGroup;
  label: string;
  shortLabel: string;
  description: string;
  isWholesale: boolean;
  supportsLooseWeight: boolean;
  supportsIotScale: boolean;
  /** Preferred units shown at the top of the unit dropdown */
  preferredUnits: ReadonlyArray<ProductUnit>;
  /** Starter categories auto-created on onboarding if opted in */
  starterCategories: ReadonlyArray<string>;
}

export const ALL_PRODUCT_UNITS: ReadonlyArray<ProductUnit> = [
  "pcs",
  "kg",
  "g",
  "l",
  "ml",
  "pack",
  "dozen",
  "box",
  "carton",
  "bag",
  "sack",
  "quintal",
  "tin",
  "jar",
  "bottle",
  "bundle",
  "ream",
  "set",
  "pair",
  "meter",
  "ft",
] as const;

export const UNIT_LABELS: Record<ProductUnit, string> = {
  pcs: "Piece (pcs)",
  kg: "Kilogram (kg)",
  g: "Gram (g)",
  l: "Litre (L)",
  ml: "Millilitre (ml)",
  pack: "Pack",
  dozen: "Dozen (12)",
  box: "Box",
  carton: "Carton / Case",
  bag: "Bag",
  sack: "Sack / Gunny Bag",
  quintal: "Quintal (100 kg)",
  tin: "Tin",
  jar: "Jar",
  bottle: "Bottle",
  bundle: "Bundle",
  ream: "Ream (500 sheets)",
  set: "Set",
  pair: "Pair",
  meter: "Meter (m)",
  ft: "Foot (ft)",
};

export const BUSINESS_TYPES: ReadonlyArray<BusinessTypeConfig> = [
  // Retail Food & Daily Needs
  {
    id: "grocery",
    group: "Retail Food & Daily Needs",
    label: "Grocery / Kirana / General Store",
    shortLabel: "Grocery / Kirana",
    description: "Daily essentials, loose weighing, expiry batches & fast billing",
    isWholesale: false,
    supportsLooseWeight: true,
    supportsIotScale: true,
    preferredUnits: ["pcs", "kg", "g", "l", "ml", "pack", "dozen", "bottle", "jar"],
    starterCategories: ["Grains & Rice", "Pulses & Dals", "Oils & Ghee", "Snacks & Beverages", "Dairy", "Household"],
  },
  {
    id: "supermarket",
    group: "Retail Food & Daily Needs",
    label: "Supermarket / Mini-Mart / Provision Store",
    shortLabel: "Supermarket",
    description: "Barcode-first checkout, multi-aisle categories & GST invoicing",
    isWholesale: false,
    supportsLooseWeight: true,
    supportsIotScale: true,
    preferredUnits: ["pcs", "pack", "bottle", "box", "kg", "g", "l", "ml", "dozen"],
    starterCategories: ["Staples", "Beverages", "Personal Care", "Home Cleaning", "Bakery & Snacks", "Frozen & Dairy"],
  },
  {
    id: "fruits_veg",
    group: "Retail Food & Daily Needs",
    label: "Fruits, Vegetables & Organic Store",
    shortLabel: "Fruits & Veg",
    description: "Fresh loose weight selling, buy-by-₹ & daily stock updates",
    isWholesale: false,
    supportsLooseWeight: true,
    supportsIotScale: true,
    preferredUnits: ["kg", "g", "bundle", "pcs", "dozen", "pack", "bag"],
    starterCategories: ["Fresh Vegetables", "Seasonal Fruits", "Leafy Greens", "Exotic Produce", "Organic"],
  },
  {
    id: "dairy",
    group: "Retail Food & Daily Needs",
    label: "Dairy, Milk Parlour & Ice Cream Shop",
    shortLabel: "Dairy & Parlour",
    description: "Daily milk regulars, litres/packs & monthly customer Udhaar",
    isWholesale: false,
    supportsLooseWeight: false,
    supportsIotScale: false,
    preferredUnits: ["l", "ml", "pack", "pcs", "kg", "g", "box", "bottle"],
    starterCategories: ["Milk & Curd", "Paneer & Butter", "Ghee", "Ice Creams", "Flavoured Drinks"],
  },
  {
    id: "bakery_sweets",
    group: "Retail Food & Daily Needs",
    label: "Bakery, Cake & Sweet Shop (Mithai)",
    shortLabel: "Bakery & Sweets",
    description: "Fresh cakes, sweets, gift boxes, pre-orders & expiry tracking",
    isWholesale: false,
    supportsLooseWeight: true,
    supportsIotScale: true,
    preferredUnits: ["kg", "g", "pcs", "box", "pack", "dozen"],
    starterCategories: ["Cakes & Pastries", "Indian Sweets", "Breads & Buns", "Cookies & Rusks", "Savouries & Mixtures"],
  },
  {
    id: "dry_fruits",
    group: "Retail Food & Daily Needs",
    label: "Dry Fruits, Nuts & Dates Store",
    shortLabel: "Dry Fruits",
    description: "Premium nuts, loose weighing, jars & festive gift hampers",
    isWholesale: false,
    supportsLooseWeight: true,
    supportsIotScale: true,
    preferredUnits: ["kg", "g", "pack", "jar", "box", "tin"],
    starterCategories: ["Almonds & Cashews", "Dates & Figs", "Raisins & Berries", "Seeds & Mixes", "Gift Hampers"],
  },
  {
    id: "spice_retail",
    group: "Retail Food & Daily Needs",
    label: "Spice & Masala Retail Store",
    shortLabel: "Spice & Masala",
    description: "Whole & ground spices, loose weight & freshness batches",
    isWholesale: false,
    supportsLooseWeight: true,
    supportsIotScale: true,
    preferredUnits: ["kg", "g", "pack", "jar", "box", "bag"],
    starterCategories: ["Whole Spices", "Ground Masalas", "Blended Masalas", "Chilli & Turmeric", "Pickles & Papad"],
  },

  // Wholesale & Bulk Trade
  {
    id: "wholesale_grocery",
    group: "Wholesale & Bulk Trade",
    label: "Wholesale Grocery / FMCG Distributor",
    shortLabel: "Wholesale FMCG",
    description: "Carton/case/bag billing, B2B retailer credit ledger & GST HSN",
    isWholesale: true,
    supportsLooseWeight: false,
    supportsIotScale: true,
    preferredUnits: ["carton", "box", "bag", "sack", "dozen", "pack", "tin", "kg", "pcs"],
    starterCategories: ["Bulk Staples", "FMCG Cartons", "Oils & Tins", "Biscuits & Snacks", "Soaps & Detergents"],
  },
  {
    id: "wholesale_spice",
    group: "Wholesale & Bulk Trade",
    label: "Wholesale Spice & Dry Fruits Merchant",
    shortLabel: "Wholesale Spices",
    description: "Sack/bag/kg lots, multi-price batches & merchant ledger",
    isWholesale: true,
    supportsLooseWeight: true,
    supportsIotScale: true,
    preferredUnits: ["sack", "bag", "kg", "quintal", "box", "carton", "g", "tin"],
    starterCategories: ["Whole Spices (Bulk)", "Chillies & Turmeric", "Masala Powders", "Dry Fruits (Bulk)", "Seeds & Herbs"],
  },
  {
    id: "wholesale_stationery",
    group: "Wholesale & Bulk Trade",
    label: "Wholesale Stationery & Office Supplies",
    shortLabel: "Wholesale Stationery",
    description: "Reams, bundles, boxes & dozens for schools, offices & dealers",
    isWholesale: true,
    supportsLooseWeight: false,
    supportsIotScale: false,
    preferredUnits: ["box", "dozen", "bundle", "ream", "carton", "pack", "set", "pcs"],
    starterCategories: ["Notebooks & Registers", "Pens & Markers", "Copier Paper", "Files & Folders", "Art & School Kits"],
  },
  {
    id: "wholesale_clothing",
    group: "Wholesale & Bulk Trade",
    label: "Wholesale Clothing, Textile & Garment Depot",
    shortLabel: "Wholesale Textile",
    description: "Sets, bundles, pcs & meters with dealer credit accounts",
    isWholesale: true,
    supportsLooseWeight: false,
    supportsIotScale: false,
    preferredUnits: ["set", "bundle", "pcs", "meter", "box", "pair", "pack"],
    starterCategories: ["Sarees & Dress Materials", "Men's Wear", "Women's Wear", "Kids Wear", "Innerwear & Hosiery", "Fabrics"],
  },
  {
    id: "wholesale_cosmetics",
    group: "Wholesale & Bulk Trade",
    label: "Wholesale Cosmetics & Fancy Store Supplier",
    shortLabel: "Wholesale Cosmetics",
    description: "Dozen, box & pack wholesale rates with brand & MRP tracking",
    isWholesale: true,
    supportsLooseWeight: false,
    supportsIotScale: false,
    preferredUnits: ["dozen", "box", "carton", "pack", "pcs", "set", "bottle", "jar"],
    starterCategories: ["Skincare", "Haircare", "Makeup & Colour", "Fragrances", "Imitation Jewellery", "Salon Supplies"],
  },
  {
    id: "grain_oil_mill",
    group: "Wholesale & Bulk Trade",
    label: "Grain, Rice, Pulse & Edible Oil Mill / Mandi",
    shortLabel: "Grain & Oil Mandi",
    description: "Bags, quintals, tins & bulk rate changes with trader ledger",
    isWholesale: true,
    supportsLooseWeight: true,
    supportsIotScale: true,
    preferredUnits: ["bag", "sack", "quintal", "kg", "tin", "l", "carton", "jar"],
    starterCategories: ["Rice Varieties", "Wheat & Flours", "Toor & Dals", "Millets", "Edible Oil Tins", "Jaggery & Sugar"],
  },

  // Home, Lifestyle & Gifts
  {
    id: "furniture_decor",
    group: "Home, Lifestyle & Gifts",
    label: "Furniture, Mattresses & Home Decor",
    shortLabel: "Furniture & Decor",
    description: "High-value items, staged balance payments & delivery tracking",
    isWholesale: false,
    supportsLooseWeight: false,
    supportsIotScale: false,
    preferredUnits: ["pcs", "set", "pair", "ft", "meter", "box"],
    starterCategories: ["Sofas & Seating", "Beds & Mattresses", "Tables & Wardrobes", "Office Furniture", "Home Decor"],
  },
  {
    id: "gifts_pooja",
    group: "Home, Lifestyle & Gifts",
    label: "Gift, Toy, Pooja & Festival Items Store",
    shortLabel: "Gifts & Pooja",
    description: "Seasonal & festival stock, gift sets, toys & quick billing",
    isWholesale: false,
    supportsLooseWeight: false,
    supportsIotScale: false,
    preferredUnits: ["pcs", "set", "box", "pack", "dozen", "bottle", "bundle"],
    starterCategories: ["Pooja Essentials", "Idols & Brassware", "Gift Items", "Toys & Games", "Festival Decor"],
  },

  // Custom Catch-All
  {
    id: "custom",
    group: "Custom",
    label: "Other / Custom Shop Type",
    shortLabel: "Custom Shop",
    description: "Enter your own shop category & unlock all 21 units",
    isWholesale: false,
    supportsLooseWeight: true,
    supportsIotScale: true,
    preferredUnits: ["pcs", "pack", "box", "dozen", "kg", "g", "l", "set"],
    starterCategories: ["General Items", "Fast Moving", "Premium Items"],
  },
];

export const BUSINESS_GROUPS: ReadonlyArray<BusinessGroup> = [
  "Retail Food & Daily Needs",
  "Wholesale & Bulk Trade",
  "Home, Lifestyle & Gifts",
  "Custom",
];

export function getBusinessType(id?: string | null): BusinessTypeConfig {
  return BUSINESS_TYPES.find((b) => b.id === id) ?? BUSINESS_TYPES[0];
}

export function getOrderedUnitsForShop(businessTypeId?: string | null): ProductUnit[] {
  const cfg = getBusinessType(businessTypeId);
  const preferred = new Set<ProductUnit>(cfg.preferredUnits);
  return [
    ...cfg.preferredUnits,
    ...ALL_PRODUCT_UNITS.filter((u) => !preferred.has(u)),
  ];
}
