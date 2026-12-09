// Store details, contact info, social links and policy pages — all editable
// in Admin → "Store Info & Contact". Shared by the browser and the server.

export interface SiteInfo {
  announcement: { enabled: boolean; text: string };
  contact: {
    phone: string;
    whatsapp: string;
    email: string;
    address: string;
    hours: string;
    mapUrl: string;
  };
  social: {
    instagram: string;
    facebook: string;
    linkedin: string;
    youtube: string;
    twitter: string;
  };
  business: {
    legalName: string;
    gstin: string;
    address: string;
  };
  footer: { about: string; copyright: string };
  policies: Record<PolicySlug, string>;
  /** "simple" = name + mobile number, no code. "otp" = a 6-digit code is required. */
  login: { mode: "simple" | "otp" };
  /** Extra charges, in rupees. Used by the site and by the server when it prices orders. */
  pricing: {
    photoPrice: number;
    voiceQrPrice: number;
    surprisePagePrice: number;
    midnightCharge: number;
  };
}

export const POLICY_PAGES = [
  { slug: "delivery", title: "Delivery Timelines" },
  { slug: "refunds", title: "Refunds & Cancellation" },
  { slug: "bulk-gifting", title: "Bulk Gifting Enquiries" },
  { slug: "terms", title: "Terms of Service" },
  { slug: "privacy", title: "Privacy Policy" },
] as const;

export type PolicySlug = (typeof POLICY_PAGES)[number]["slug"];

export const DEFAULT_SITE_INFO: SiteInfo = {
  announcement: { enabled: true, text: "💖 10% OFF on Orders Above ₹1,999! Code: LOVESPY10 💖" },
  contact: { phone: "", whatsapp: "", email: "", address: "", hours: "Mon – Sat, 10:00 AM – 7:00 PM", mapUrl: "" },
  social: { instagram: "", facebook: "", linkedin: "", youtube: "", twitter: "" },
  business: { legalName: "Lovespy", gstin: "", address: "" },
  footer: {
    about:
      "A premium, Gen-Z personalized gifting storefront designed to capture emotion. Design your custom boxes, personalize letters, print audio QR codes, and ship love worldwide.",
    copyright: "© 2026 LOVESPY Gifting. Designed for Gen-Z, built with emotion. Made in India.",
  },
  login: { mode: "simple" },
  pricing: { photoPrice: 15, voiceQrPrice: 25, surprisePagePrice: 299, midnightCharge: 100 },
  policies: {
    delivery:
      "Standard delivery: 3–5 working days across India.\nExpress delivery: 1–2 working days in selected cities.\nMidnight delivery: available in selected cities for an extra charge, delivered between 11 PM and 12:30 AM.\n\nPersonalised and custom hampers may need 1–2 extra days to prepare. You will get tracking details as soon as your order ships.",
    refunds:
      "Orders can be cancelled before they are packed. Once packed or shipped, personalised items cannot be cancelled.\n\nIf your order arrives damaged or wrong, contact us within 48 hours of delivery with photos and we will replace it or refund you.\n\nApproved refunds are sent to the original payment method within 5–7 working days.",
    "bulk-gifting":
      "Planning gifts for a team, wedding or event? We create custom hampers in bulk with your branding, notes and packaging.\n\nShare your quantity, budget per gift and delivery date through our Contact page and we will send you a quote.",
    terms:
      "By using this website and placing an order you agree to these terms.\n\nPrices are in Indian Rupees and include applicable taxes unless stated otherwise. We may change prices and product availability at any time.\n\nYou are responsible for giving accurate delivery details. Content you upload for personalisation (photos, messages, voice notes) must be yours to use and must not be offensive or illegal.",
    privacy:
      "We collect the details needed to deliver your order: your name, phone number, email, delivery address and any personalisation content you upload.\n\nWe use them only to process and deliver orders, provide support and, if you subscribe, send offers. We never sell your data.\n\nPayments are processed securely by Razorpay; we never see or store your card details.\n\nTo update or delete your data, contact us using the details on our Contact page.",
  },
};

/** Merge saved values over the defaults so new fields always exist. */
export function withSiteDefaults(v: any): SiteInfo {
  const d = DEFAULT_SITE_INFO;
  const o = v && typeof v === "object" ? v : {};
  return {
    announcement: { ...d.announcement, ...(o.announcement || {}) },
    contact: { ...d.contact, ...(o.contact || {}) },
    social: { ...d.social, ...(o.social || {}) },
    business: { ...d.business, ...(o.business || {}) },
    footer: { ...d.footer, ...(o.footer || {}) },
    policies: { ...d.policies, ...(o.policies || {}) },
    login: { mode: o.login?.mode === "otp" ? "otp" : "simple" },
    pricing: Object.fromEntries(
      Object.entries(d.pricing).map(([k, def]) => {
        const n = Number(o.pricing?.[k]);
        return [k, Number.isFinite(n) && n >= 0 ? Math.round(n) : def];
      })
    ) as SiteInfo["pricing"],
  };
}

/** Make a safe external link (adds https:// and blocks javascript: links). */
export function safeUrl(url: string): string {
  const u = (url || "").trim();
  if (!u) return "";
  if (/^https?:\/\//i.test(u)) return u;
  if (/^[a-z]+:/i.test(u)) return ""; // javascript:, data: etc.
  return `https://${u}`;
}

export const telLink = (phone: string) => `tel:${(phone || "").replace(/[^\d+]/g, "")}`;

export const whatsappLink = (num: string) => {
  let d = (num || "").replace(/\D/g, "");
  if (d.length === 10) d = `91${d}`;
  return d ? `https://wa.me/${d}` : "";
};
