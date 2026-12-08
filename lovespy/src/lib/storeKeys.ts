// Shared list of the store "keys" (catalog + site content) that the browser
// caches. Used by both the client data layer (src/lib/db.ts) and the server.

/** Content anyone can read (catalog, banners, themes...). Only admins can change it. */
export const PUBLIC_STORE_KEYS = [
  "lovespy_products",
  "lovespy_boxes",
  "lovespy_offers",
  "lovespy_hero",
  "lovespy_hero_slides",
  "lovespy_slider_settings",
  "lovespy_reviews",
  "lovespy_campaigns",
  "lovespy_showcase",
  "lovespy_addons",
  "lovespy_hamper_components",
  "lovespy_custom_categories",
  "lovespy_wish_themes",
  "lovespy_site_info",
] as const;

/** Content only admins can read and change. */
export const ADMIN_STORE_KEYS = ["lovespy_coupons"] as const;

/**
 * Admin-only collections that live in their own database tables. The admin panel
 * still sees them under these keys, but changes are sent as diffs, never as a
 * whole-array overwrite.
 */
export const ADMIN_COLLECTION_KEYS = [
  "lovespy_orders",
  "lovespy_surprise_orders",
  "lovespy_customers",
] as const;

export type PublicStoreKey = (typeof PUBLIC_STORE_KEYS)[number];
export type AdminStoreKey = (typeof ADMIN_STORE_KEYS)[number];
export type StoreKey = PublicStoreKey | AdminStoreKey;
export type AdminCollectionKey = (typeof ADMIN_COLLECTION_KEYS)[number];

export const WRITABLE_STORE_KEYS: readonly string[] = [...PUBLIC_STORE_KEYS, ...ADMIN_STORE_KEYS];

/** Keys that older versions of the site cached in every visitor's browser. */
export const LEGACY_PRIVATE_KEYS = [
  "lovespy_orders",
  "lovespy_surprise_orders",
  "lovespy_customers",
  "lovespy_coupons",
  "lovespy_store_settings",
  "lovespy_token",
];

export const isPublicKey = (k: string): k is PublicStoreKey =>
  (PUBLIC_STORE_KEYS as readonly string[]).includes(k);
export const isWritableKey = (k: string): k is StoreKey => WRITABLE_STORE_KEYS.includes(k);
export const isCollectionKey = (k: string): k is AdminCollectionKey =>
  (ADMIN_COLLECTION_KEYS as readonly string[]).includes(k);
