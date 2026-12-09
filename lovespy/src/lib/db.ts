import { isPublicKey, isCollectionKey, LEGACY_PRIVATE_KEYS } from "./storeKeys";
import { DEFAULT_SITE_INFO, withSiteDefaults, SiteInfo } from "./siteInfo";


// ==========================================
// SEED IN-MEMORY DATABASE FALLBACKS
// ==========================================
export interface ProductType {
  id: string;
  name: string;
  slug: string;
  price: number;
  rating: number;
  is_hamper_item: boolean;
  category: string;
  image: string;
  desc: string;
  tags: string[];
  stock: number;
  trendingOrder?: number;
  crossedPrice?: number;
  originalPrice?: number;
  discountPercentage?: number;
  shortDescription?: string;
  gallery?: string[];
  weight?: string;
  dimensions?: string;
  includes?: string;
  deliveryInfo?: string;
  highlights?: string;
  features?: string;
  careInstructions?: string;
  customNotes?: string;
  availability?: "in-stock" | "out-of-stock" | "pre-order";
  costPrice?: number;
  lowStockAlert?: number;
  videoUrl?: string;
  material?: string;
  metaTitle?: string;
  metaDesc?: string;
  metaKeywords?: string;
  status?: "draft" | "published" | "out-of-stock";
}

export type Product = ProductType;

export interface Order {
  id: string;
  orderNumber: string;
  date: string;
  total: number;
  status: "pending" | "confirmed" | "packed" | "shipped" | "out_for_delivery" | "delivered" | "cancelled" | "refunded";
  deliveryType: string;
  items: Array<{ name: string; price: number; qty: number }>;
  tracking: string;
  address: string;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  razorpaySignature?: string;
  shiprocketOrderId?: string;
  shiprocketShipmentId?: string;
  shiprocketAwb?: string;
  shiprocketCourier?: string;
  shiprocketStatus?: 'Processing' | 'Packed' | 'Shipped' | 'In Transit' | 'Out For Delivery' | 'Delivered';
  shiprocketDispatchDate?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
}

export interface HamperBox {
  id: string;
  name: string;
  basePrice: number;
  maxItems: number;
  size: string;
  image: string;
  // Extended fields
  desc?: string;
  shortDescription?: string;
  category?: string;
  tags?: string[];
  costPrice?: number;
  originalPrice?: number;
  discountPercentage?: number;
  stock?: number;
  lowStockAlert?: number;
  weight?: string;
  dimensions?: string;
  includes?: string;
  features?: string;
  highlights?: string;
  material?: string;
  careInstructions?: string;
  deliveryInfo?: string;
  gallery?: string[];
  videoUrl?: string;
  status?: "draft" | "published" | "out-of-stock";
  availability?: "in-stock" | "out-of-stock" | "pre-order";
  metaTitle?: string;
  metaDesc?: string;
  metaKeywords?: string;
}

// ==========================================
// DYNAMIC CATEGORY SYSTEM
// Categories are derived from product data + any admin-created custom categories
// ==========================================

/**
 * Returns deduplicated, sorted list of all category strings used across all products.
 * This is the single source of truth for categories throughout the site.
 */
export const getProductCategories = (): string[] => {
  const fromProducts = Array.from(
    new Set(productsList.map((p) => p.category).filter(Boolean))
  );
  // Merge in any admin-created custom categories (may not yet have products)
  const customCats: string[] = (() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem("lovespy_custom_categories") || "[]");
    } catch {
      return [];
    }
  })();
  const merged = Array.from(new Set([...fromProducts, ...customCats]));
  return merged.sort((a, b) => a.localeCompare(b));
};

/**
 * Persist a new category name so it's available for future product assignments.
 * Once a product is assigned that category it will appear automatically.
 */
export const addCategory = (name: string): void => {
  if (!name.trim()) return;
  const existing: string[] = (() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem("lovespy_custom_categories") || "[]");
    } catch {
      return [];
    }
  })();
  if (!existing.includes(name.trim())) {
    const updated = [...existing, name.trim()];
    saveToStorage("lovespy_custom_categories", updated);
  }
};

/**
 * Replace the entire stored custom categories list.
 */
export const setCategories = (cats: string[]): void => {
  saveToStorage("lovespy_custom_categories", cats);
};

const defaultProducts: ProductType[] = [
  {
    id: "p1",
    name: "Symphony of Roses Hamper",
    slug: "symphony-roses-hamper",
    price: 2499,
    rating: 4.8,
    is_hamper_item: false,
    category: "luxury",
    image: "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    desc: "A luxury arrangement of crimson roses, premium milk chocolate pralines, and a mini rose-gold bracelet. The ultimate romantic anniversary package.",
    tags: ["Romantic", "Luxury", "Anniversary", "Trending"],
    stock: 15,
    trendingOrder: 1
  },
  {
    id: "p2",
    name: "Midnight Sweetheart Box",
    slug: "midnight-sweetheart-box",
    price: 1899,
    rating: 4.9,
    is_hamper_item: false,
    category: "luxury",
    image: "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    desc: "Crafted specifically for midnight surprises. Contains velvet rose petals, premium lavender bath salt, scented heart candle, and artisanal chocolates.",
    tags: ["Midnight", "Chocolates", "Anniversary", "Featured", "Trending"],
    stock: 24,
    trendingOrder: 2
  },
  {
    id: "p3",
    name: "BFF Birthday Goodie Tub",
    slug: "bff-birthday-goodie",
    price: 1299,
    rating: 4.7,
    is_hamper_item: false,
    category: "luxury",
    image: "https://images.unsplash.com/photo-1513201099705-a9746e1e201f?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    desc: "Fun-sized tub containing keychains, fuzzy socks, birthday mug, candy pops, and a cute desk succulent. High vibe Gen-Z friendship starter.",
    tags: ["Friendship", "Birthday", "Playful", "Best Seller", "Trending"],
    stock: 40,
    trendingOrder: 3
  },
  {
    id: "h1",
    name: "Artisanal Strawberry Truffles",
    slug: "strawberry-truffles",
    price: 349,
    rating: 4.5,
    is_hamper_item: true,
    category: "chocolates",
    image: "https://images.unsplash.com/photo-1548907040-4d42b52115ca?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    desc: "Box of 6 organic white chocolate truffles with real strawberry center.",
    tags: ["Sweet", "Gourmet"],
    stock: 120
  },
  {
    id: "h2",
    name: "Dark Velvet Hazelnut Bar",
    slug: "dark-hazelnut-bar",
    price: 199,
    rating: 4.6,
    is_hamper_item: true,
    category: "chocolates",
    image: "https://images.unsplash.com/photo-1549007994-cb92ca813bec?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    desc: "70% Single-origin dark chocolate bar sprinkled with roasted hazelnuts.",
    tags: ["Vegan", "Rich"],
    stock: 95
  },
  {
    id: "h3",
    name: "Minimalist Heart Silver Ring",
    slug: "silver-heart-ring",
    price: 599,
    rating: 4.9,
    is_hamper_item: true,
    category: "jewelry",
    image: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    desc: "925 sterling silver band featuring a dainty heart design. Adjustable size.",
    tags: ["Minimalist", "Silver"],
    stock: 35
  },
  {
    id: "h4",
    name: "Celestial Star Pendant Necklet",
    slug: "celestial-pendant",
    price: 799,
    rating: 4.8,
    is_hamper_item: true,
    category: "jewelry",
    image: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    desc: "A stunning golden astronomical necklet embedded with tiny cubic zirconia stars.",
    tags: ["Gold", "Modern"],
    stock: 18
  },
  {
    id: "h5",
    name: "Peach Blossom Tinted Balm",
    slug: "peach-lip-balm",
    price: 299,
    rating: 4.4,
    is_hamper_item: true,
    category: "cosmetics",
    image: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    desc: "Hydrating organic cherry lip stain that leaves a natural rosy tint.",
    tags: ["Organic", "Cruelty-free"],
    stock: 80
  },
  {
    id: "h6",
    name: "Glitter Glow Highlighter Stick",
    slug: "glow-highlighter",
    price: 449,
    rating: 4.5,
    is_hamper_item: true,
    category: "cosmetics",
    image: "https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    desc: "Strobe highlighter stick that provides a radiant, dew-finished glow.",
    tags: ["Highlight", "Sparkle"],
    stock: 45
  },
  {
    id: "h7",
    name: "Fluffy Pink Teddy Bear",
    slug: "pink-teddy-bear",
    price: 499,
    rating: 4.7,
    is_hamper_item: true,
    category: "plush-toys",
    image: "https://images.unsplash.com/photo-1559251606-c623743a6d76?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    desc: "Super soft, huggable pastel pink teddy holding a tiny plush red heart.",
    tags: ["Plush", "Cute"],
    stock: 65
  },
  {
    id: "h8",
    name: "Angry & Happy Octopus Plush",
    slug: "reversible-octopus",
    price: 349,
    rating: 4.8,
    is_hamper_item: true,
    category: "plush-toys",
    image: "https://images.unsplash.com/photo-1562040506-a9b32cb51b94?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    desc: "The trending double-sided reversible octopus plush toy showing your mood.",
    tags: ["Reversible", "Trending"],
    stock: 110
  },
  {
    id: "h9",
    name: "Luxe Satin Sleep Eye Mask",
    slug: "satin-eye-mask",
    price: 249,
    rating: 4.3,
    is_hamper_item: true,
    category: "accessories",
    image: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    desc: "Smooth luxury satin mask to ensure peaceful and stylish sleep cycles.",
    tags: ["Silk", "Sleep"],
    stock: 75
  },
  {
    id: "h10",
    name: "Polaroid Photo Frame Magnet",
    slug: "polaroid-magnet",
    price: 199,
    rating: 4.8,
    is_hamper_item: true,
    category: "personalized",
    image: "https://images.unsplash.com/photo-1542038784456-1ea8e935640e?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.0.3",
    desc: "A customized retro mini Polaroid frame printed with your uploaded image.",
    tags: ["Polaroid", "FridgeMagnet"],
    stock: 150
  }
];

export let HAMPER_COMPONENTS: Record<string, Array<{ id: string; qty: number }>> = {};

export function getEffectiveStock(productId: string, products: ProductType[]): number {
  const prod = products.find(p => p.id === productId);
  if (!prod) return 0;

  if (HAMPER_COMPONENTS[productId] && HAMPER_COMPONENTS[productId].length > 0) {
    let minStock = Infinity;
    for (const comp of HAMPER_COMPONENTS[productId]) {
      const compProd = products.find(p => p.id === comp.id);
      if (!compProd) {
        minStock = 0;
        break;
      }
      const possibleHampers = Math.floor(compProd.stock / comp.qty);
      if (possibleHampers < minStock) {
        minStock = possibleHampers;
      }
    }
    return minStock === Infinity ? 0 : minStock;
  }

  return prod.stock;
}

const defaultHamperBoxes: HamperBox[] = [
  { id: "box-sm", name: "Blossom Box (Small)", basePrice: 199, maxItems: 3, size: "15x15x10 cm", image: "https://images.unsplash.com/photo-1512909006721-3d6018887383?w=500" },
  { id: "box-md", name: "Lavender Box (Medium)", basePrice: 299, maxItems: 6, size: "22x22x12 cm", image: "https://images.unsplash.com/photo-1513201099705-a9746e1e201f?w=500" },
  { id: "box-lg", name: "Royal Pink Box (Large)", basePrice: 399, maxItems: 10, size: "30x30x15 cm", image: "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=500" },
  { id: "box-wood", name: "Premium Wooden Box", basePrice: 599, maxItems: 15, size: "35x35x18 cm", image: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=500" },
  { id: "box-ribbon", name: "Luxury Ribbon Box", basePrice: 799, maxItems: 20, size: "40x40x20 cm", image: "https://images.unsplash.com/photo-1512909006721-3d6018887383?w=500" }
];


// ==========================================
// MOCK SURPRISE PAGE ORDERS DATABASES
// ==========================================
export interface SurpriseOrderType {
  id: string;
  orderNumber: string;
  date: string;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  razorpaySignature?: string;
  paymentId?: string;
  senderName: string;
  receiverName: string;
  mobileNumber: string;
  whatsappNumber: string;
  email: string;
  photos: string[];
  videos: string[];
  audioFile?: string;
  voiceRecording?: string;
  theme: string;
  customThemeIdea?: string;
  songName?: string;
  songUrl?: string;
  instructions?: string;
  messages: {
    main?: string;
    loveLetter?: string;
    birthdayWish?: string;
    anniversaryWish?: string;
  };
  paymentStatus: 'paid' | 'pending';
  orderStatus: 'New Order' | 'In Progress' | 'Completed' | 'Delivered';
  price: number;
}


// ==========================================
// MOCK CMS AND DASHBOARD CONFIGURATIONS
// ==========================================
export interface OfferItem {
  id: string;
  text: string;
  textColor: string;
  bgColor: string;
  isEnabled: boolean;
  displayOrder: number;
}

export interface HeroCta {
  text: string;
  url: string;
  target: "_self" | "_blank";
  style: "primary" | "secondary";
}

export interface HeroSlide {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  desktopImage: string;
  mobileImage: string;
  video: string;
  ctas: HeroCta[];
  startDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endDate: string; // YYYY-MM-DD
  endTime: string; // HH:MM
  timezone: string;
  campaignType: string; // Valentines Day, Fathers Day, etc.
  priority: number;
  showDesktop: boolean;
  showMobile: boolean;
  showTablet: boolean;
  showForLoggedIn: boolean;
  showForGuests: boolean;
  overlayColor: string;
  overlayOpacity: number;
  textAlignment: "left" | "center" | "right";
  textColor: string;
  contentPosition: "left" | "center" | "right";
  status: "published" | "draft" | "publish-later";
  isEnabled: boolean;
  duration: number; // in seconds
  views: number;
  clicks: number;
  offerText?: string;
  badgeLabel?: string;
  backgroundType: "image" | "video" | "color";
  backgroundColor: string;
  rightImage?: string;
  rightImageMobile?: string;
  /** Size of the small photo box shown to the right of the text. */
  rightImageSize?: "small" | "medium" | "large";
}

export interface HeroSliderSettings {
  autoRotate: boolean;
  rotationSpeed: number; // in seconds
  infiniteLoop: boolean;
  showArrows: boolean;
  showDots: boolean;
}

export interface HeroSettings {
  title: string;
  subtitle: string;
  image: string;
  video: string;
  ctaText: string;
  ctaLink: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  userName: string;
  rating: number;
  comment: string;
  title?: string;
  userImage?: string;
  date?: string;
  status: "pending" | "approved" | "rejected";
  photos?: string[];
  reply?: string;
}

export interface SeasonalCampaign {
  id: string;
  name: string;
  slug: string;
  isEnabled: boolean;
  bannerImage: string;
  /** Short line shown under the name on the homepage card and collection page. */
  tagline?: string;
  /** Products picked by the admin for this collection. */
  productIds?: string[];
}

export interface ShowcaseMedia {
  id: string;
  title: string;
  type: 'image' | 'video';
  url: string;
  displayOrder: number;
}

export interface AddonItem {
  id: string;
  name: string;
  price: number;
  stock: number;
  isEnabled: boolean;
  image?: string;
  // Extended fields
  desc?: string;
  shortDescription?: string;
  category?: string;
  tags?: string[];
  costPrice?: number;
  originalPrice?: number;
  discountPercentage?: number;
  lowStockAlert?: number;
  weight?: string;
  dimensions?: string;
  includes?: string;
  features?: string;
  highlights?: string;
  material?: string;
  careInstructions?: string;
  deliveryInfo?: string;
  gallery?: string[];
  videoUrl?: string;
  status?: "draft" | "published" | "out-of-stock";
  availability?: "in-stock" | "out-of-stock" | "pre-order";
  metaTitle?: string;
  metaDesc?: string;
  metaKeywords?: string;
}

export interface CouponItem {
  code: string;
  type: 'percent' | 'flat';
  value: number;
  minOrder: number;
  desc: string;
}

export interface CustomerType {
  id: string;
  name: string;
  phone: string;
  email: string;
  registeredDate: string;
  lastLogin: string;
  totalOrders: number;
  totalAmountSpent: number;
  status: "Active" | "Inactive";
}

// Seed CMS state fallbacks
const defaultOffers: OfferItem[] = [
  { id: "o1", text: "10% OFF on Orders Above ₹1,999! Code: LOVESPY10", textColor: "#ffffff", bgColor: "#121212", isEnabled: true, displayOrder: 1 },
  { id: "o2", text: "Free Shipping on Orders Above ₹2,999!", textColor: "#DFBA6B", bgColor: "#121212", isEnabled: true, displayOrder: 2 },
  { id: "o3", text: "Next-day Delivery & Midnight Delivery Slots Available!", textColor: "#FFCCD5", bgColor: "#121212", isEnabled: true, displayOrder: 3 }
];

const defaultHeroSettings: HeroSettings = {
  title: "Make Every Gift Tell A Story",
  subtitle: "Build bespoke, high-quality gift baskets designed to evoke tears of joy. Add handwritten letters, polaroid magnet wraps, and custom voice greeting cards.",
  image: "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=800&auto=format&fit=crop&q=80",
  video: "",
  ctaText: "Design A Custom Hamper",
  ctaLink: "/hamper-builder"
};

const defaultSeasonalCampaigns: SeasonalCampaign[] = [
  { id: "sc-1", name: "Valentine's Week Special", slug: "valentines-day", isEnabled: true, bannerImage: "https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=500" },
  { id: "sc-2", name: "Friendship Day", slug: "friendship-day", isEnabled: false, bannerImage: "https://images.unsplash.com/photo-1513201099705-a9746e1e201f?w=500" },
  { id: "sc-3", name: "Mother's Day", slug: "mothers-day", isEnabled: false, bannerImage: "" },
  { id: "sc-4", name: "Father's Day", slug: "fathers-day", isEnabled: false, bannerImage: "" },
  { id: "sc-5", name: "New Year Celebration", slug: "new-year", isEnabled: false, bannerImage: "" },
  { id: "sc-6", name: "Christmas Gifting", slug: "christmas", isEnabled: false, bannerImage: "" }
];

const defaultShowcaseMedia: ShowcaseMedia[] = [
  { id: "sm-1", title: "Birthday Theme (Shinchan)", type: "image", url: "https://images.unsplash.com/photo-1513201099705-a9746e1e201f?w=600", displayOrder: 1 },
  { id: "sm-2", title: "Proposal Theme (Neon Lights)", type: "image", url: "https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=600", displayOrder: 2 },
  { id: "sm-3", title: "Anniversary Retro Cassette", type: "image", url: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=600", displayOrder: 3 },
  { id: "sm-4", title: "Shinchan Cute Animation Loop", type: "video", url: "https://assets.mixkit.co/videos/preview/mixkit-valentines-day-gift-box-opening-40092-large.mp4", displayOrder: 4 },
  { id: "sm-5", title: "Retro Tape Cassette Spindle Loop", type: "video", url: "https://assets.mixkit.co/videos/preview/mixkit-hand-holding-a-cassette-tape-41982-large.mp4", displayOrder: 5 }
];

const defaultAddons: AddonItem[] = [
  { id: "ad-1", name: "Fairy Lights Wrap", price: 99, stock: 120, isEnabled: true, image: "https://images.unsplash.com/photo-1517999144091-3d9dca6d1e43?w=500" },
  { id: "ad-2", name: "Pastel Baby Breaths Flowers", price: 149, stock: 85, isEnabled: true, image: "https://images.unsplash.com/photo-1561181286-d3fee7d55364?w=500" },
  { id: "ad-3", name: "Satin Red Ribbon Bow", price: 49, stock: 250, isEnabled: true, image: "https://images.unsplash.com/photo-1544816155-12df9643f363?w=500" },
  { id: "ad-4", name: "Custom Stickers Pack", price: 29, stock: 500, isEnabled: true, image: "https://images.unsplash.com/photo-1572375995301-40088b106337?w=500" },
  { id: "ad-5", name: "Premium Velvet Packaging Wrap", price: 199, stock: 60, isEnabled: true, image: "https://images.unsplash.com/photo-1607344645866-009c320b5ab8?w=500" }
];

const defaultCoupons: CouponItem[] = [
  { code: "LOVESPY10", type: "percent", value: 10, minOrder: 1999, desc: "10% off on orders above ₹1,999" },
  { code: "FREEGP", type: "flat", value: 150, minOrder: 1499, desc: "Flat ₹150 off on orders above ₹1,499" }
];


// LocalStorage helpers for Next.js browser execution
const isClient = typeof window !== "undefined";

// The browser only caches PUBLIC content (catalog, banners...) in localStorage.
// Orders, customers, coupons and settings are never stored in a visitor's browser.
let adminMode = false;
const collectionSnapshots: Record<string, Map<string, string>> = {};

const loadFromStorage = (key: string, fallback: any) => {
  if (isClient && isPublicKey(key)) {
    const data = localStorage.getItem(key);
    if (data) {
      try {
        return JSON.parse(data);
      } catch (e) {
        console.error("Error reading localStorage key: " + key, e);
      }
    }
  }
  return fallback;
};

const reportSaveError = (key: string, message: string) => {
  console.error(`[Save Error] Failed to save ${key}:`, message);
  if (isClient && window.location.pathname.startsWith("/admin")) {
    alert(`⚠️ Your change could not be saved to the database.\n\n${message}`);
  }
};

// ---- Save status (shown in the admin panel: "Saving…" / "Saved to live website") ----
export type SaveStatus = "idle" | "saving" | "saved" | "error";
let activeSaves = 0;
let lastSaveFailed = false;
const saveListeners = new Set<(s: SaveStatus) => void>();
const emitSaveStatus = () => {
  const status: SaveStatus = activeSaves > 0 ? "saving" : lastSaveFailed ? "error" : "saved";
  saveListeners.forEach((fn) => fn(status));
};
/** Subscribe to save progress. Returns an unsubscribe function. */
export const onSaveStatus = (fn: (s: SaveStatus) => void) => {
  saveListeners.add(fn);
  return () => {
    saveListeners.delete(fn);
  };
};

const postJson = (url: string, body: unknown, key: string): Promise<void> => {
  activeSaves++;
  lastSaveFailed = false;
  emitSaveStatus();
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(body),
  })
    .then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        lastSaveFailed = true;
        reportSaveError(key, data.error || `Server error (${res.status})`);
      }
    })
    .catch((err) => {
      lastSaveFailed = true;
      reportSaveError(key, err?.message || "Network error");
    })
    .finally(() => {
      activeSaves--;
      emitSaveStatus();
    });
};

// Whole-value saves are sent one at a time per key, and only the newest waiting value is
// sent next. This stops an older save from arriving last and overwriting a newer one
// (e.g. when typing quickly) and avoids flooding the server.
const savesInFlight: Record<string, boolean> = {};
const queuedSaves: Record<string, any> = {};
const postLatest = (key: string, body: any) => {
  const waiting = queuedSaves[key];
  if (waiting && waiting.stockBaseline && body.stockBaseline) {
    // Keep the oldest baseline so stock changes in skipped saves aren't lost.
    body = { ...body, stockBaseline: waiting.stockBaseline };
  }
  queuedSaves[key] = body;
  if (savesInFlight[key]) return;
  const runNext = () => {
    const next = queuedSaves[key];
    if (!next) {
      savesInFlight[key] = false;
      return;
    }
    delete queuedSaves[key];
    savesInFlight[key] = true;
    postJson("/api/db/sync", next, key).finally(runNext);
  };
  runNext();
};

const snapshotCollection = (key: string, list: any[]) => {
  collectionSnapshots[key] = new Map((list || []).map((item: any) => [String(item.id), JSON.stringify(item)]));
};

/** Send only what changed in an admin collection (orders, surprise orders, customers). */
const syncCollection = (key: string, list: any[]) => {
  const before = collectionSnapshots[key] || new Map<string, string>();
  const updates: any[] = [];
  const seen = new Set<string>();
  for (const item of list || []) {
    const id = String(item.id);
    seen.add(id);
    const json = JSON.stringify(item);
    if (before.get(id) !== json) updates.push(item);
  }
  const deletes = Array.from(before.keys()).filter((id) => !seen.has(id));
  snapshotCollection(key, list);
  if (!updates.length && !deletes.length) return;
  postJson("/api/admin/collection", { key, updates, deletes }, key);
};

const saveToStorage = (key: string, data: any) => {
  if (!isClient) return;
  if (isCollectionKey(key)) {
    if (adminMode) syncCollection(key, data);
    return;
  }
  if (isPublicKey(key)) localStorage.setItem(key, JSON.stringify(data));
  // Only a logged-in admin can change site content. Visitors' changes stay local.
  if (!adminMode) return;
  if (key === "lovespy_products") {
    // Send the stock numbers the admin was looking at, so the server can keep
    // any sales that happened meanwhile (it applies only the admin's change).
    const stockBaseline = productStockBaseline;
    productStockBaseline = stockMap(data);
    postLatest(key, { key, value: data, stockBaseline });
    return;
  }
  postLatest(key, { key, value: data });
};

const stockMap = (list: any[]): Record<string, number> =>
  Object.fromEntries((Array.isArray(list) ? list : []).map((p: any) => [String(p.id), Number(p.stock) || 0]));
let productStockBaseline: Record<string, number> = {};

let productsList: ProductType[] = loadFromStorage("lovespy_products", defaultProducts);
let hamperBoxesMock: HamperBox[] = loadFromStorage("lovespy_boxes", defaultHamperBoxes);
let ordersMock: Order[] = [];
let surpriseOrdersMock: SurpriseOrderType[] = [];
let offersMock: OfferItem[] = loadFromStorage("lovespy_offers", defaultOffers);
let heroSettingsMock: HeroSettings = loadFromStorage("lovespy_hero", defaultHeroSettings);

const defaultHeroSlides: HeroSlide[] = [
  {
    id: "slide-1",
    title: "Make Every Gift <br><span class='bg-gradient-to-r from-brand-pink to-brand-lavender bg-clip-text text-transparent'>Tell A Story</span>",
    subtitle: "Build bespoke, high-quality gift baskets designed to evoke tears of joy.",
    description: "Add handwritten letters, polaroid magnet wraps, and custom voice greeting cards.",
    desktopImage: "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=800&auto=format&fit=crop&q=80",
    mobileImage: "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=500&auto=format&fit=crop&q=80",
    video: "",
    ctas: [
      { text: "Design A Custom Hamper", url: "/hamper-builder", target: "_self", style: "primary" },
      { text: "Browse Readymade", url: "/shop?tab=hampers", target: "_self", style: "secondary" }
    ],
    startDate: "",
    startTime: "",
    endDate: "",
    endTime: "",
    timezone: "local",
    campaignType: "None",
    priority: 1,
    showDesktop: true,
    showMobile: true,
    showTablet: true,
    showForLoggedIn: true,
    showForGuests: true,
    overlayColor: "#000000",
    overlayOpacity: 0.3,
    textAlignment: "left",
    textColor: "#ffffff",
    contentPosition: "left",
    status: "published",
    isEnabled: true,
    duration: 5,
    views: 0,
    clicks: 0,
    offerText: "Bespoke Packaging Included",
    badgeLabel: "Featured",
    backgroundType: "image",
    backgroundColor: "#1e1e1e"
  },
  {
    id: "slide-2",
    title: "Valentine's Week Celebration",
    subtitle: "Express your love with premium red velvet hampers.",
    description: "Custom letterpress stationery, polaroid magnets, and chocolate bouquets.",
    desktopImage: "https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=800&auto=format&fit=crop&q=80",
    mobileImage: "https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=500&auto=format&fit=crop&q=80",
    video: "",
    ctas: [
      { text: "Shop Valentine Hampers", url: "/shop?tab=hampers", target: "_self", style: "primary" }
    ],
    startDate: "",
    startTime: "",
    endDate: "",
    endTime: "",
    timezone: "local",
    campaignType: "Valentines Day",
    priority: 2,
    showDesktop: true,
    showMobile: true,
    showTablet: true,
    showForLoggedIn: true,
    showForGuests: true,
    overlayColor: "#000000",
    overlayOpacity: 0.4,
    textAlignment: "left",
    textColor: "#ffffff",
    contentPosition: "left",
    status: "published",
    isEnabled: true,
    duration: 5,
    views: 0,
    clicks: 0,
    offerText: "Flat 10% OFF",
    badgeLabel: "Limited Time",
    backgroundType: "image",
    backgroundColor: "#2c0e12"
  }
];

const defaultSliderSettings: HeroSliderSettings = {
  autoRotate: true,
  rotationSpeed: 5,
  infiniteLoop: true,
  showArrows: true,
  showDots: true
};

const defaultReviews: ProductReview[] = [
  { id: "r1", productId: "p1", userName: "Ananya S.", rating: 5, comment: "Absolutely loved it! The roses were fresh and packaging was gorgeous.", title: "Wonderful anniversary gift!", date: "2026-06-15", status: "approved" },
  { id: "r2", productId: "p1", userName: "Rahul M.", rating: 4, comment: "Delivered on time for our anniversary. Highly recommended.", title: "Fresh roses and fast shipping", date: "2026-06-20", status: "approved" },
  { id: "r3", productId: "p2", userName: "Deepika R.", rating: 5, comment: "The midnight delivery was so exact! Best service ever.", title: "Perfect midnight surprise", date: "2026-06-22", status: "approved" }
];

let heroSlidesMock: HeroSlide[] = loadFromStorage("lovespy_hero_slides", defaultHeroSlides);
let reviewsMock: ProductReview[] = loadFromStorage("lovespy_reviews", defaultReviews);
let sliderSettingsMock: HeroSliderSettings = loadFromStorage("lovespy_slider_settings", defaultSliderSettings);
let seasonalCampaignsMock: SeasonalCampaign[] = loadFromStorage("lovespy_campaigns", defaultSeasonalCampaigns);
let showcaseMediaMock: ShowcaseMedia[] = loadFromStorage("lovespy_showcase", defaultShowcaseMedia);
let addonsMock: AddonItem[] = loadFromStorage("lovespy_addons", defaultAddons);
let couponsMock: CouponItem[] = [];
let customersMock: CustomerType[] = [];

const defaultHamperComponents = {
  p1: [
    { id: "h1", qty: 2 },
    { id: "h3", qty: 1 }
  ],
  p2: [
    { id: "h2", qty: 1 },
    { id: "h9", qty: 1 }
  ],
  p3: [
    { id: "h8", qty: 1 },
    { id: "h10", qty: 1 }
  ]
};

const loadedHamperComponents = loadFromStorage("lovespy_hamper_components", defaultHamperComponents);
Object.assign(HAMPER_COMPONENTS, loadedHamperComponents);

export const setHamperComponents = (newHamperComponents: Record<string, Array<{ id: string; qty: number }>>) => {
  Object.keys(HAMPER_COMPONENTS).forEach(k => delete HAMPER_COMPONENTS[k]);
  Object.assign(HAMPER_COMPONENTS, newHamperComponents);
  saveToStorage("lovespy_hamper_components", newHamperComponents);
};

// Export helpers
/**
 * Returns Category objects derived dynamically from current product data.
 * Any new product category or admin-added category automatically appears here.
 */
export const getCategories = (): Category[] => {
  const catStrings = getProductCategories();
  return catStrings.map((name, idx) => ({
    id: `cat-${name.toLowerCase().replace(/\s+/g, "-")}-${idx}`,
    name: name.charAt(0).toUpperCase() + name.slice(1),
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    icon: "tag",
  }));
};
export const getProducts = (): ProductType[] => productsList;
export const setProducts = (newProducts: ProductType[]) => {
  productsList = newProducts;
  saveToStorage("lovespy_products", newProducts);
};

export const getHamperBoxes = (): HamperBox[] => hamperBoxesMock;
export const setHamperBoxes = (newBoxes: HamperBox[]) => {
  hamperBoxesMock = newBoxes;
  saveToStorage("lovespy_boxes", newBoxes);
};

export const getOrders = (): Order[] => ordersMock;
export const setOrders = (newOrders: any[]) => {
  ordersMock = newOrders;
  saveToStorage("lovespy_orders", newOrders);
};

export const getSurpriseOrders = (): SurpriseOrderType[] => surpriseOrdersMock;
export const setSurpriseOrders = (newSurpriseOrders: SurpriseOrderType[]) => {
  surpriseOrdersMock = newSurpriseOrders;
  saveToStorage("lovespy_surprise_orders", newSurpriseOrders);
};

export const getOffers = (): OfferItem[] => offersMock;
export const setOffers = (newOffers: OfferItem[]) => {
  offersMock = newOffers;
  saveToStorage("lovespy_offers", newOffers);
};

export const getHeroBanner = (): HeroSettings => heroSettingsMock;
export const getHeroSlides = (): HeroSlide[] => heroSlidesMock;
export const setHeroSlides = (newSlides: HeroSlide[]) => {
  heroSlidesMock = newSlides;
  saveToStorage("lovespy_hero_slides", newSlides);
};

export const getHeroSliderSettings = (): HeroSliderSettings => sliderSettingsMock;

export const getReviews = (): ProductReview[] => reviewsMock;
export const setReviews = (newReviews: ProductReview[]) => {
  reviewsMock = newReviews;
  saveToStorage("lovespy_reviews", newReviews);
};
export const setHeroSliderSettings = (newSettings: HeroSliderSettings) => {
  sliderSettingsMock = newSettings;
  saveToStorage("lovespy_slider_settings", newSettings);
};

const trackHero = (slideId: string, type: "view" | "click") => {
  if (!isClient || adminMode) return;
  fetch("/api/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ slideId, type }),
    keepalive: true,
  }).catch(() => {});
};

export const trackHeroView = (slideId: string) => trackHero(slideId, "view");
export const trackHeroClick = (slideId: string) => trackHero(slideId, "click");

export const getActiveHeroSlides = (
  slides: HeroSlide[],
  isMobile: boolean,
  isTablet: boolean,
  isLoggedIn: boolean
): HeroSlide[] => {
  const now = new Date();

  return slides
    .filter(slide => {
      // 1. Is enabled & published
      if (!slide.isEnabled || slide.status !== "published") return false;

      // 2. Responsive display rules
      if (isMobile && !slide.showMobile) return false;
      if (!isMobile && isTablet && !slide.showTablet) return false;
      if (!isMobile && !isTablet && !slide.showDesktop) return false;

      // 3. Auth rules
      if (isLoggedIn && !slide.showForLoggedIn) return false;
      if (!isLoggedIn && !slide.showForGuests) return false;

      // 4. Scheduling checks
      if (slide.startDate) {
        const startString = `${slide.startDate}T${slide.startTime || "00:00"}:00`;
        const startDateTime = new Date(startString);
        if (now < startDateTime) return false;
      }
      if (slide.endDate) {
        const endString = `${slide.endDate}T${slide.endTime || "23:59"}:59`;
        const endDateTime = new Date(endString);
        if (now > endDateTime) return false;
      }

      return true;
    })
    .sort((a, b) => (b.priority || 0) - (a.priority || 0));
};
export const setHeroBanner = (newHero: HeroSettings) => {
  heroSettingsMock = newHero;
  saveToStorage("lovespy_hero", newHero);
};

export const getSeasonalCampaigns = (): SeasonalCampaign[] => seasonalCampaignsMock;
export const setSeasonalCampaigns = (newCampaigns: SeasonalCampaign[]) => {
  seasonalCampaignsMock = newCampaigns;
  saveToStorage("lovespy_campaigns", newCampaigns);
};

/** Products shown in a seasonal collection: the ones the admin picked, plus any tagged with its slug or name. */
export const getCampaignProducts = (campaign: SeasonalCampaign): Product[] => {
  const picked = new Set((campaign.productIds || []).map(String));
  const slug = (campaign.slug || "").toLowerCase();
  const name = (campaign.name || "").toLowerCase();
  return getProducts().filter((p) => {
    if (p.status === "draft") return false;
    if (picked.has(String(p.id))) return true;
    const tags = (p.tags || []).map((t) => String(t).toLowerCase());
    return (!!slug && tags.includes(slug)) || (!!name && tags.includes(name));
  });
};

export const getShowcaseMedia = (): ShowcaseMedia[] => showcaseMediaMock;
export const setShowcaseMedia = (newShowcase: ShowcaseMedia[]) => {
  showcaseMediaMock = newShowcase;
  saveToStorage("lovespy_showcase", newShowcase);
};

export const getAddons = (): AddonItem[] => addonsMock;
export const setAddons = (newAddons: AddonItem[]) => {
  addonsMock = newAddons;
  saveToStorage("lovespy_addons", newAddons);
};

export const getCoupons = (): CouponItem[] => couponsMock;
export const setCoupons = (newCoupons: CouponItem[]) => {
  couponsMock = newCoupons;
  saveToStorage("lovespy_coupons", newCoupons);
};

export const getCustomers = (): CustomerType[] => customersMock;
export const setCustomers = (newCustomers: CustomerType[]) => {
  customersMock = newCustomers;
  saveToStorage("lovespy_customers", newCustomers);
};

export interface StoreSettings {
  deliveryCharge: number;
  freeShippingThreshold: number;
  freeShippingEnabled: boolean;
  shiprocketEmail?: string;
  shiprocketPassword?: string;
  shiprocketToken?: string;
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioFromNumber?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  smtpFrom?: string;
}

export const defaultStoreSettings: StoreSettings = {
  deliveryCharge: 150,
  freeShippingThreshold: 2999,
  freeShippingEnabled: true,
  shiprocketEmail: "",
  shiprocketPassword: "",
  shiprocketToken: "",
  twilioAccountSid: "",
  twilioAuthToken: "",
  twilioFromNumber: "",
  smtpHost: "",
  smtpPort: 587,
  smtpUser: "",
  smtpPass: "",
  smtpFrom: ""
};

export let storeSettingsMock: StoreSettings = defaultStoreSettings;

export const getStoreSettings = async (): Promise<StoreSettings> => {
  return storeSettingsMock;
};

export const setStoreSettings = async (newSettings: StoreSettings): Promise<void> => {
  storeSettingsMock = newSettings;
};

export const updateOrderStatus = (id: string, status: string) => {
  const ord = ordersMock.find(o => o.id === id);
  if (ord) {
    ord.status = status as any;
    saveToStorage("lovespy_orders", ordersMock);
    return true;
  }
  return false;
};

export const updateOrderDetails = async (id: string, updates: Partial<Order>) => {
  const ord = ordersMock.find(o => o.id === id || o.orderNumber === id);
  if (ord) {
    Object.assign(ord, updates);
    saveToStorage("lovespy_orders", ordersMock);
  }

  return !!ord;
};


export const updateSurpriseOrderStatus = (id: string, status: any) => {
  const ord = surpriseOrdersMock.find(o => o.id === id);
  if (ord) {
    ord.orderStatus = status;
    saveToStorage("lovespy_surprise_orders", surpriseOrdersMock);
    return true;
  }
  return false;
};

// ==========================================
// WISH THEMES (Admin-managed, for Hamper Builder Step 4)
// ==========================================
export interface WishTheme {
  id: string;
  name: string;
  description: string;
  bgColor: string;          // CSS color or gradient, e.g. "linear-gradient(135deg, #f9c4d2, #fde8f0)"
  bgImage?: string;         // optional URL to a background image
  decorations?: string;     // emoji or short label, e.g. "🌹💕"
  previewColor?: string;    // short hex for the card accent, e.g. "#f472b6"
}

const defaultWishThemes: WishTheme[] = [
  {
    id: "romantic",
    name: "Romantic Rose",
    description: "Velvet roses, floating hearts",
    bgColor: "linear-gradient(135deg, #fce7f3, #fbcfe8)",
    decorations: "🌹💕",
    previewColor: "#ec4899"
  },
  {
    id: "cyberpunk",
    name: "Cyber Neon",
    description: "Glitch text, techno beats",
    bgColor: "linear-gradient(135deg, #1e1b4b, #4c1d95)",
    decorations: "⚡🎮",
    previewColor: "#a855f7"
  },
  {
    id: "retro",
    name: "Retro Polaroid",
    description: "Vintage journal, tape cassette",
    bgColor: "linear-gradient(135deg, #fef3c7, #fde68a)",
    decorations: "📷🎞️",
    previewColor: "#f59e0b"
  },
  {
    id: "disco",
    name: "Party Disco",
    description: "Sparkle lights, confetti drop",
    bgColor: "linear-gradient(135deg, #e0e7ff, #c7d2fe)",
    decorations: "🪩✨",
    previewColor: "#6366f1"
  }
];

let wishThemesMock: WishTheme[] = loadFromStorage("lovespy_wish_themes", defaultWishThemes);

export const getThemes = (): WishTheme[] => {
  wishThemesMock = loadFromStorage("lovespy_wish_themes", defaultWishThemes);
  return wishThemesMock;
};

export const setThemes = (themes: WishTheme[]) => {
  wishThemesMock = themes;
  saveToStorage("lovespy_wish_themes", themes);
};

export const addTheme = (theme: Omit<WishTheme, "id">) => {
  const newTheme: WishTheme = { ...theme, id: `theme-${Date.now()}` };
  wishThemesMock = [...wishThemesMock, newTheme];
  saveToStorage("lovespy_wish_themes", wishThemesMock);
  return newTheme;
};

export const updateTheme = (id: string, updates: Partial<WishTheme>) => {
  wishThemesMock = wishThemesMock.map(t => t.id === id ? { ...t, ...updates } : t);
  saveToStorage("lovespy_wish_themes", wishThemesMock);
};

export const deleteTheme = (id: string) => {
  wishThemesMock = wishThemesMock.filter(t => t.id !== id);
  saveToStorage("lovespy_wish_themes", wishThemesMock);
};

// ==========================================
// SEED DEFAULTS (used by the server when the database has no saved value yet)
// ==========================================
export const STORE_DEFAULTS: Record<string, any> = {
  lovespy_products: defaultProducts,
  lovespy_boxes: defaultHamperBoxes,
  lovespy_offers: defaultOffers,
  lovespy_hero: defaultHeroSettings,
  lovespy_hero_slides: defaultHeroSlides,
  lovespy_slider_settings: defaultSliderSettings,
  lovespy_reviews: defaultReviews,
  lovespy_campaigns: defaultSeasonalCampaigns,
  lovespy_showcase: defaultShowcaseMedia,
  lovespy_addons: defaultAddons,
  lovespy_hamper_components: defaultHamperComponents,
  lovespy_custom_categories: [],
  lovespy_wish_themes: defaultWishThemes,
  lovespy_coupons: defaultCoupons,
  lovespy_site_info: DEFAULT_SITE_INFO,
};

// ==========================================
// STORE INFO, CONTACT & POLICIES
// ==========================================
let siteInfoMock: SiteInfo = withSiteDefaults(loadFromStorage("lovespy_site_info", DEFAULT_SITE_INFO));
export const getSiteInfo = (): SiteInfo => siteInfoMock;
export const setSiteInfo = (info: SiteInfo) => {
  siteInfoMock = withSiteDefaults(info);
  saveToStorage("lovespy_site_info", siteInfoMock);
};

// ==========================================
// SERVER HYDRATION
// ==========================================
/**
 * Load fresh data from the server into memory (and the public part into the
 * localStorage cache). Called once on page load by DbSyncProvider.
 */
export const hydrateStore = (data: Record<string, any>, isAdmin: boolean) => {
  adminMode = isAdmin;
  if (isClient) {
    // Remove private data that older versions cached in visitors' browsers.
    LEGACY_PRIVATE_KEYS.forEach((k) => localStorage.removeItem(k));
    Object.keys(data).forEach((k) => {
      if (isPublicKey(k)) localStorage.setItem(k, JSON.stringify(data[k]));
    });
  }
  const has = (k: string) => Object.prototype.hasOwnProperty.call(data, k) && data[k] != null;
  if (has("lovespy_products")) productsList = data.lovespy_products;
  productStockBaseline = stockMap(productsList);
  if (has("lovespy_boxes")) hamperBoxesMock = data.lovespy_boxes;
  if (has("lovespy_offers")) offersMock = data.lovespy_offers;
  if (has("lovespy_hero")) heroSettingsMock = data.lovespy_hero;
  if (has("lovespy_hero_slides")) heroSlidesMock = data.lovespy_hero_slides;
  if (has("lovespy_slider_settings")) sliderSettingsMock = data.lovespy_slider_settings;
  if (has("lovespy_reviews")) reviewsMock = data.lovespy_reviews;
  if (has("lovespy_campaigns")) seasonalCampaignsMock = data.lovespy_campaigns;
  if (has("lovespy_showcase")) showcaseMediaMock = data.lovespy_showcase;
  if (has("lovespy_addons")) addonsMock = data.lovespy_addons;
  if (has("lovespy_wish_themes")) wishThemesMock = data.lovespy_wish_themes;
  if (has("lovespy_site_info")) siteInfoMock = withSiteDefaults(data.lovespy_site_info);
  if (has("lovespy_hamper_components")) {
    Object.keys(HAMPER_COMPONENTS).forEach((k) => delete HAMPER_COMPONENTS[k]);
    Object.assign(HAMPER_COMPONENTS, data.lovespy_hamper_components);
  }
  couponsMock = isAdmin && has("lovespy_coupons") ? data.lovespy_coupons : [];
  ordersMock = isAdmin && has("lovespy_orders") ? data.lovespy_orders : [];
  surpriseOrdersMock = isAdmin && has("lovespy_surprise_orders") ? data.lovespy_surprise_orders : [];
  customersMock = isAdmin && has("lovespy_customers") ? data.lovespy_customers : [];
  snapshotCollection("lovespy_orders", ordersMock);
  snapshotCollection("lovespy_surprise_orders", surpriseOrdersMock);
  snapshotCollection("lovespy_customers", customersMock);
};

export const isAdminMode = () => adminMode;

/** Submit a customer review. It is saved as "pending" until an admin approves it. */
export const submitReview = async (review: {
  productId: string;
  rating: number;
  title?: string;
  comment: string;
  userName?: string;
  photos?: string[];
}): Promise<{ success: boolean; error?: string }> => {
  try {
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(review),
    });
    const data = await res.json().catch(() => ({}));
    return res.ok && data.success ? { success: true } : { success: false, error: data.error || "Could not submit your review." };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
};
