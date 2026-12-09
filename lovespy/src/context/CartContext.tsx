"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { getAddons, getProducts, getEffectiveStock, getSiteInfo } from "@/lib/db";

export interface CartItem {
  id: string;
  name: string;
  price: number;
  qty: number;
  type: "product" | "custom-hamper" | "custom-surprise-page";
  image: string;
  details?: any;
}

export interface CustomHamper {
  box: { id: string; name: string; basePrice: number; maxItems: number; size: string; image: string } | null;
  items: Array<{ id: string; name: string; price: number; qty: number }>;
  personalization: {
    letter: string;
    card: string;
    photoName: string;
    photos?: string[];
    voiceQrAttached: boolean;
    nameTag: string;
    decorations: Record<string, boolean>;
  };
}

interface CartContextType {
  cart: CartItem[];
  wishlist: string[];
  customHamper: CustomHamper;
  appliedCoupon: { code: string; type: string; value: number; minOrder: number } | null;
  useRewardPoints: boolean;
  /** Adds the item; returns false if nothing could be added (out of stock). */
  addToCart: (item: CartItem) => boolean;
  /** Fix quantities that are now above the available stock. Returns messages describing changes. */
  reconcileCart: () => string[];
  removeFromCart: (id: string) => void;
  updateQty: (id: string, qty: number) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  setHamperBox: (box: any) => void;
  addHamperItem: (product: any) => void;
  removeHamperItem: (productId: string) => void;
  updateHamperPersonalization: (field: string, value: any) => void;
  toggleHamperDecoration: (key: string) => void;
  commitCustomHamperToCart: () => void;
  applyCoupon: (code: string) => Promise<boolean>;
  removeCoupon: () => void;
  setUseRewardPoints: (use: boolean) => void;
  calculateSubtotal: () => number;
  calculateDetailedBreakdown: () => {
    productsTotal: number;
    boxPrice: number;
    fairyLights: number;
    flowers: number;
    ribbon: number;
    stickers: number;
    velvet: number;
    photoUpload: number;
    voiceQr: number;
  };
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<any | null>(null);
  const [useRewardPoints, setUseRewardPoints] = useState<boolean>(false);
  const [customHamper, setCustomHamper] = useState<CustomHamper>({
    box: null,
    items: [],
    personalization: {
      letter: "",
      card: "",
      photoName: "",
      photos: [],
      voiceQrAttached: false,
      nameTag: "",
      decorations: {},
    },
  });

  useEffect(() => {
    const savedCart = localStorage.getItem("lovespy_cart");
    const savedWish = localStorage.getItem("lovespy_wishlist");
    if (savedCart) setCart(JSON.parse(savedCart));
    if (savedWish) setWishlist(JSON.parse(savedWish));
  }, []);

  const saveCartToStorage = (newCart: CartItem[]) => {
    setCart(newCart);
    localStorage.setItem("lovespy_cart", JSON.stringify(newCart));
  };

  // ---- Stock limits: the cart can never hold more units than are in stock ----
  const productIdOf = (item: CartItem): string | null =>
    item.type === "product" ? item.details?.productId || item.id : null;

  /** Units of a product already in the cart (including inside custom hampers). */
  const unitsInCart = (list: CartItem[], productId: string, excludeLineId?: string) =>
    list.reduce((sum, line) => {
      if (line.id === excludeLineId) return sum;
      if (productIdOf(line) === productId) return sum + line.qty;
      if (line.type === "custom-hamper" && Array.isArray(line.details?.items)) {
        const it = line.details.items.find((x: any) => x.id === productId);
        if (it) return sum + (it.qty || 0) * line.qty;
      }
      return sum;
    }, 0);

  const stockOf = (productId: string): number => {
    const products = getProducts();
    if (!products.some((p) => p.id === productId)) return Infinity;
    return Math.max(0, getEffectiveStock(productId, products));
  };

  const productName = (productId: string, fallback: string) =>
    getProducts().find((p) => p.id === productId)?.name || fallback;

  const addToCart = (item: CartItem): boolean => {
    let qty = item.qty;
    const pid = productIdOf(item);
    if (pid) {
      const available = stockOf(pid) - unitsInCart(cart, pid);
      if (available <= 0) {
        alert(
          stockOf(pid) <= 0
            ? `Sorry, "${productName(pid, item.name)}" is out of stock.`
            : `You already have all ${stockOf(pid)} available units of "${productName(pid, item.name)}" in your bag.`
        );
        return false;
      }
      if (qty > available) {
        alert(`Only ${available} more of "${productName(pid, item.name)}" available — added ${available}.`);
        qty = available;
      }
    }
    const existing = cart.find((i) => i.id === item.id && i.type === item.type);
    if (existing) {
      saveCartToStorage(cart.map((i) => (i === existing ? { ...i, qty: i.qty + qty } : i)));
    } else {
      saveCartToStorage([...cart, { ...item, qty }]);
    }
    return true;
  };

  const removeFromCart = (id: string) => {
    saveCartToStorage(cart.filter((i) => i.id !== id));
  };

  const updateQty = (id: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(id);
      return;
    }
    const line = cart.find((i) => i.id === id);
    const pid = line ? productIdOf(line) : null;
    if (line && pid) {
      const max = stockOf(pid) - unitsInCart(cart, pid, id);
      if (qty > max) {
        alert(max > 0 ? `Only ${max} of "${productName(pid, line.name)}" available.` : `Sorry, "${productName(pid, line.name)}" is out of stock.`);
        qty = Math.max(0, max);
        if (qty === 0) {
          removeFromCart(id);
          return;
        }
      }
    }
    const updated = cart.map((i) => (i.id === id ? { ...i, qty } : i));
    saveCartToStorage(updated);
  };

  const reconcileCart = (): string[] => {
    const messages: string[] = [];
    const next: CartItem[] = [];
    for (const line of cart) {
      const pid = productIdOf(line);
      if (!pid) {
        next.push(line);
        continue;
      }
      const products = getProducts();
      const product = products.find((p) => p.id === pid);
      if (!product || product.status === "draft") {
        messages.push(`"${line.name}" is no longer available and was removed.`);
        continue;
      }
      const max = stockOf(pid) - unitsInCart(next, pid);
      if (max <= 0) {
        messages.push(`"${product.name}" is out of stock and was removed.`);
        continue;
      }
      if (line.qty > max) {
        messages.push(`Only ${max} of "${product.name}" left — quantity updated.`);
        next.push({ ...line, qty: max });
      } else {
        next.push(line);
      }
    }
    if (messages.length) saveCartToStorage(next);
    return messages;
  };

  const clearCart = () => {
    saveCartToStorage([]);
    setAppliedCoupon(null);
    setUseRewardPoints(false);
    setCustomHamper({
      box: null,
      items: [],
      personalization: {
        letter: "",
        card: "",
        photoName: "",
        photos: [],
        voiceQrAttached: false,
        nameTag: "",
        decorations: {},
      },
    });
  };

  const toggleWishlist = (productId: string) => {
    let updated;
    if (wishlist.includes(productId)) {
      updated = wishlist.filter((id) => id !== productId);
    } else {
      updated = [...wishlist, productId];
    }
    setWishlist(updated);
    localStorage.setItem("lovespy_wishlist", JSON.stringify(updated));
  };

  const setHamperBox = (box: any) => {
    setCustomHamper({ ...customHamper, box, items: [] });
  };

  const addHamperItem = (product: any) => {
    if (!customHamper.box) return;
    const currentQty = customHamper.items.reduce((acc, i) => acc + i.qty, 0);
    if (currentQty >= customHamper.box.maxItems) return;

    const inThisHamper = customHamper.items.find((i) => i.id === product.id)?.qty || 0;
    const available = stockOf(product.id) - unitsInCart(cart, product.id) - inThisHamper;
    if (available <= 0) {
      alert(`Sorry, no more "${product.name}" in stock.`);
      return;
    }

    const existing = customHamper.items.find((i) => i.id === product.id);
    if (existing) {
      setCustomHamper({
        ...customHamper,
        items: customHamper.items.map((i) => (i.id === product.id ? { ...i, qty: i.qty + 1 } : i)),
      });
    } else {
      setCustomHamper({
        ...customHamper,
        items: [...customHamper.items, { id: product.id, name: product.name, price: product.price, qty: 1 }],
      });
    }
  };

  const removeHamperItem = (productId: string) => {
    const existing = customHamper.items.find((i) => i.id === productId);
    if (!existing) return;
    existing.qty -= 1;
    let newItems = [...customHamper.items];
    if (existing.qty <= 0) {
      newItems = newItems.filter((i) => i.id !== productId);
    }
    setCustomHamper({ ...customHamper, items: newItems });
  };

  // Functional updates so several changes in a row don't overwrite each other.
  const updateHamperPersonalization = (field: string, value: any) => {
    setCustomHamper((prev) => ({
      ...prev,
      personalization: { ...prev.personalization, [field]: value },
    }));
  };

  const toggleHamperDecoration = (key: string) => {
    setCustomHamper((prev) => {
      const decors = (prev.personalization.decorations || {}) as any;
      return {
        ...prev,
        personalization: {
          ...prev.personalization,
          decorations: { ...decors, [key]: !decors[key] },
        },
      };
    });
  };

  const calculateCustomHamperTotal = (hamper: CustomHamper) => {
    if (!hamper.box) return 0;
    let total = hamper.box.basePrice;
    total += hamper.items.reduce((acc, item) => acc + item.price * item.qty, 0);
    const pers = hamper.personalization;
    const photoCount = (pers.photos || (pers.photoName ? [pers.photoName] : [])).length;
    const { photoPrice, voiceQrPrice } = getSiteInfo().pricing;
    total += photoCount * photoPrice;
    if (pers.voiceQrAttached) total += voiceQrPrice;
    
    // Dynamic addon calculation
    const addons = getAddons();
    addons.forEach((ad: any) => {
      if (pers.decorations && pers.decorations[ad.id]) {
        total += ad.price;
      }
    });
    return total;
  };

  const commitCustomHamperToCart = () => {
    if (!customHamper.box) return;
    const finalPrice = calculateCustomHamperTotal(customHamper);
    const boxName = customHamper.box.name;
    const cartId = `hmp-${Date.now()}`;

    addToCart({
      id: cartId,
      name: `Bespoke Custom Box (${boxName})`,
      price: finalPrice,
      qty: 1,
      type: "custom-hamper",
      image: customHamper.box.image,
      details: { ...customHamper },
    });

    setCustomHamper({
      box: null,
      items: [],
      personalization: {
        letter: "",
        card: "",
        photoName: "",
        photos: [],
        voiceQrAttached: false,
        nameTag: "",
        decorations: {},
      },
    });
  };

  // Coupons are checked by the server (codes are managed in the admin panel).
  const applyCoupon = async (code: string): Promise<boolean> => {
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal: calculateSubtotal() }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.coupon) {
        setAppliedCoupon(data.coupon);
        return true;
      }
    } catch (err) {
      console.error("Coupon check failed:", err);
    }
    return false;
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
  };

  const calculateSubtotal = () => {
    return cart.reduce((acc, item) => acc + item.price * item.qty, 0);
  };

  const calculateDetailedBreakdown = () => {
    let productsTotal = 0;
    let boxPrice = 0;
    let fairyLights = 0;
    let flowers = 0;
    let ribbon = 0;
    let stickers = 0;
    let velvet = 0;
    let photoUpload = 0;
    let voiceQr = 0;

    cart.forEach(item => {
      if (item.type === 'custom-hamper') {
        const details = item.details;
        if (details?.box) {
          boxPrice += details.box.basePrice * item.qty;
        }
        if (details?.items) {
          details.items.forEach((it: any) => {
            productsTotal += it.price * it.qty * item.qty;
          });
        }
        const pers = details?.personalization;
        if (pers) {
          const photoCount = (pers.photos || (pers.photoName ? [pers.photoName] : [])).length;
          photoUpload += photoCount * getSiteInfo().pricing.photoPrice * item.qty;
          if (pers.voiceQrAttached) voiceQr += getSiteInfo().pricing.voiceQrPrice * item.qty;
          if (pers.decorations) {
            if (pers.decorations['ad-1']) fairyLights += 99 * item.qty;
            if (pers.decorations['ad-2']) flowers += 149 * item.qty;
            if (pers.decorations['ad-3']) ribbon += 49 * item.qty;
            if (pers.decorations['ad-4']) stickers += 29 * item.qty;
            if (pers.decorations['ad-5']) velvet += 199 * item.qty;
          }
        }
      } else {
        productsTotal += item.price * item.qty;
      }
    });

    return {
      productsTotal,
      boxPrice,
      fairyLights,
      flowers,
      ribbon,
      stickers,
      velvet,
      photoUpload,
      voiceQr
    };
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        wishlist,
        customHamper,
        appliedCoupon,
        useRewardPoints,
        addToCart,
        reconcileCart,
        removeFromCart,
        updateQty,
        clearCart,
        toggleWishlist,
        setHamperBox,
        addHamperItem,
        removeHamperItem,
        updateHamperPersonalization,
        toggleHamperDecoration,
        commitCustomHamperToCart,
        applyCoupon,
        removeCoupon,
        setUseRewardPoints,
        calculateSubtotal,
        calculateDetailedBreakdown,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within a CartProvider");
  return context;
};
