import "server-only";
import type { ProductType, CouponItem } from "@/lib/db";
import { getCatalog, getStoreValue } from "./store";
import { withSiteDefaults } from "@/lib/siteInfo";
import { getPublicStoreSettings } from "@/lib/dbServer";
import { HttpError, clampStr } from "./http";

// All money is in whole rupees. Prices sent by the browser are NEVER trusted:
// every line is re-priced here from the catalog stored in the database.

const MAX_QTY_PER_LINE = 20;
const MAX_LINES = 30;
const MAX_PHOTOS = 10;

export interface PricedLine {
  id: string;
  name: string;
  price: number; // unit price (server computed)
  qty: number;
  type: "product" | "custom-hamper" | "custom-surprise-page";
  image: string;
  details?: any;
  productId?: string;
  /** product id -> units of stock this line consumes */
  stock: Record<string, number>;
}

export interface PricedCart {
  lines: PricedLine[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  coupon: CouponItem | null;
}

const isSellable = (p: ProductType | undefined): p is ProductType =>
  !!p && p.status !== "draft" && p.availability !== "out-of-stock";

const photoCount = (photos: unknown) =>
  Math.min(MAX_PHOTOS, Array.isArray(photos) ? photos.length : 0);

/** Keep only short strings / simple values from customer-entered details. */
function cleanDetails(d: any, depth = 0): any {
  if (depth > 3 || d == null) return undefined;
  if (typeof d === "string") return d.slice(0, 3000);
  if (typeof d === "number" || typeof d === "boolean") return d;
  if (Array.isArray(d)) return d.slice(0, 20).map((x) => cleanDetails(x, depth + 1));
  if (typeof d === "object") {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(d).slice(0, 40)) {
      if (k.startsWith("$") || k.includes(".")) continue;
      out[k] = cleanDetails(v, depth + 1);
    }
    return out;
  }
  return undefined;
}

export function couponDiscount(coupon: CouponItem | null, subtotal: number): number {
  if (!coupon || subtotal < (coupon.minOrder || 0)) return 0;
  const d = coupon.type === "percent" ? Math.round(subtotal * (coupon.value / 100)) : coupon.value;
  return Math.max(0, Math.min(subtotal, d));
}

export function findCoupon(coupons: CouponItem[], code: unknown): CouponItem | null {
  const c = clampStr(code, 40).toUpperCase();
  if (!c) return null;
  return coupons.find((x) => (x.code || "").toUpperCase() === c) || null;
}

export async function priceCart(
  cart: unknown,
  opts: { couponCode?: unknown; deliveryType?: unknown }
): Promise<PricedCart> {
  if (!Array.isArray(cart) || cart.length === 0) throw new HttpError(400, "Your cart is empty.");
  if (cart.length > MAX_LINES) throw new HttpError(400, "Too many items in the cart.");

  const { products, boxes, addons, coupons, hamperComponents } = await getCatalog();
  const {
    photoPrice: PHOTO_PRICE,
    voiceQrPrice: VOICE_QR_PRICE,
    surprisePagePrice: SURPRISE_PAGE_PRICE,
    midnightCharge: MIDNIGHT_SURCHARGE,
  } = withSiteDefaults(await getStoreValue("lovespy_site_info")).pricing;
  const productById = new Map(products.map((p) => [p.id, p]));
  const lines: PricedLine[] = [];

  const addStock = (stock: Record<string, number>, productId: string, units: number) => {
    const comps = hamperComponents[productId];
    if (comps && comps.length) {
      for (const c of comps) stock[c.id] = (stock[c.id] || 0) + c.qty * units;
    } else {
      stock[productId] = (stock[productId] || 0) + units;
    }
  };

  for (const raw of cart as any[]) {
    const qty = Math.floor(Number(raw?.qty));
    if (!Number.isFinite(qty) || qty < 1 || qty > MAX_QTY_PER_LINE) {
      throw new HttpError(400, "Invalid quantity in cart.");
    }
    const type = raw?.type;
    const lineId = clampStr(raw?.id, 80) || `line-${lines.length}`;

    if (type === "custom-surprise-page") {
      lines.push({
        id: lineId,
        name: clampStr(raw?.name, 150) || "Custom Surprise Page",
        price: SURPRISE_PAGE_PRICE,
        qty,
        type,
        image: clampStr(raw?.image, 500),
        details: cleanDetails(raw?.details),
        stock: {},
      });
      continue;
    }

    if (type === "custom-hamper") {
      const d = raw?.details || {};
      const box = boxes.find((b) => b.id === d?.box?.id);
      if (!box || box.status === "draft") throw new HttpError(400, "A hamper box in your cart is no longer available.");
      const items: any[] = Array.isArray(d.items) ? d.items : [];
      const itemCount = items.reduce((a, i) => a + Math.max(0, Math.floor(Number(i?.qty) || 0)), 0);
      if (itemCount === 0) throw new HttpError(400, "Your custom hamper is empty.");
      if (box.maxItems && itemCount > box.maxItems) throw new HttpError(400, `${box.name} holds at most ${box.maxItems} items.`);

      const stock: Record<string, number> = {};
      let unit = box.basePrice;
      const pricedItems = items.map((i) => {
        const p = productById.get(i?.id);
        const iq = Math.max(1, Math.floor(Number(i?.qty) || 1));
        if (!isSellable(p)) throw new HttpError(400, `An item in your hamper is no longer available.`);
        unit += p.price * iq;
        addStock(stock, p.id, iq * qty);
        return { id: p.id, name: p.name, price: p.price, qty: iq };
      });
      const pers = d.personalization || {};
      const photos = Array.isArray(pers.photos) ? pers.photos : pers.photoName ? [pers.photoName] : [];
      unit += photoCount(photos) * PHOTO_PRICE;
      if (pers.voiceQrAttached) unit += VOICE_QR_PRICE;
      const decorations = pers.decorations && typeof pers.decorations === "object" ? pers.decorations : {};
      for (const ad of addons) {
        if (decorations[ad.id] && ad.isEnabled !== false) unit += ad.price;
      }

      lines.push({
        id: lineId,
        name: `Bespoke Custom Box (${box.name})`,
        price: unit,
        qty,
        type,
        image: box.image,
        details: cleanDetails({ ...d, box: { id: box.id, name: box.name, basePrice: box.basePrice, maxItems: box.maxItems, size: box.size, image: box.image }, items: pricedItems }),
        stock,
      });
      continue;
    }

    // Standard product or a personalised ready-made hamper
    const productId = clampStr(raw?.details?.productId, 80) || clampStr(raw?.id, 80);
    const p = productById.get(productId);
    if (!isSellable(p)) throw new HttpError(400, `"${clampStr(raw?.name, 80) || "An item"}" is no longer available.`);
    let unit = p.price;
    if (!p.is_hamper_item && raw?.details) {
      unit += photoCount(raw.details.photos) * PHOTO_PRICE;
      if (raw.details.voiceQrAttached) unit += VOICE_QR_PRICE;
    }
    const stock: Record<string, number> = {};
    addStock(stock, p.id, qty);
    lines.push({
      id: lineId,
      productId: p.id,
      name: p.name,
      price: unit,
      qty,
      type: "product",
      image: p.image,
      details: raw?.details ? cleanDetails({ ...raw.details, productId: p.id }) : undefined,
      stock,
    });
  }

  // Stock check (combined across lines)
  const need: Record<string, number> = {};
  for (const l of lines) for (const [pid, n] of Object.entries(l.stock)) need[pid] = (need[pid] || 0) + n;
  for (const [pid, n] of Object.entries(need)) {
    const p = productById.get(pid);
    if (p && typeof p.stock === "number" && p.stock < n) {
      throw new HttpError(409, `Sorry, only ${Math.max(0, p.stock)} left of "${p.name}". Please update your cart.`);
    }
  }

  const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);
  const settings = await getPublicStoreSettings();
  let shipping = settings.freeShippingEnabled && subtotal >= settings.freeShippingThreshold ? 0 : settings.deliveryCharge;
  if (opts.deliveryType === "midnight") shipping += MIDNIGHT_SURCHARGE;

  const coupon = findCoupon(coupons, opts.couponCode);
  const discount = couponDiscount(coupon, subtotal);
  const total = Math.max(0, subtotal + shipping - discount);
  if (total < 1) throw new HttpError(400, "Order total must be at least ₹1.");

  return { lines, subtotal, shipping, discount, total, coupon: discount > 0 ? coupon : null };
}
