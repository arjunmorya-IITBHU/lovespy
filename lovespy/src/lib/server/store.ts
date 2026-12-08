import "server-only";
import KeyValueStoreModel from "@/models/KeyValueStore";
import { dbConnect } from "@/lib/dbServer";
import { STORE_DEFAULTS } from "@/lib/db";
import type { ProductType, HamperBox, AddonItem, CouponItem, ProductReview } from "@/lib/db";
import { PUBLIC_STORE_KEYS, ADMIN_STORE_KEYS, StoreKey } from "@/lib/storeKeys";

const clone = <T,>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

/** Read one store key, falling back to the seed default. */
export async function getStoreValue<T = any>(key: StoreKey): Promise<T> {
  await dbConnect();
  const doc = await KeyValueStoreModel.findOne({ key }).lean<{ value: T }>();
  return doc ? doc.value : clone(STORE_DEFAULTS[key]);
}

export async function setStoreValue(key: StoreKey, value: unknown): Promise<void> {
  await dbConnect();
  await KeyValueStoreModel.findOneAndUpdate({ key }, { $set: { value } }, { upsert: true });
}

/** Read many keys in one query. */
export async function getStoreValues(keys: readonly StoreKey[]): Promise<Record<string, any>> {
  await dbConnect();
  const docs = await KeyValueStoreModel.find({ key: { $in: keys } }).lean<{ key: string; value: any }[]>();
  const out: Record<string, any> = {};
  for (const k of keys) out[k] = clone(STORE_DEFAULTS[k]);
  for (const d of docs) out[d.key] = d.value;
  return out;
}

/** Public catalog/content for every visitor. Unapproved reviews and internal costs are removed. */
export async function getPublicStore(): Promise<Record<string, any>> {
  const data = await getStoreValues(PUBLIC_STORE_KEYS);
  data.lovespy_reviews = ((data.lovespy_reviews || []) as ProductReview[]).filter(
    (r) => !r.status || r.status === "approved"
  );
  const stripCost = (list: any[]) =>
    Array.isArray(list) ? list.map(({ costPrice, ...rest }) => rest) : list;
  data.lovespy_products = stripCost(data.lovespy_products);
  data.lovespy_boxes = stripCost(data.lovespy_boxes);
  data.lovespy_addons = stripCost(data.lovespy_addons);
  return data;
}

/** Everything the admin panel edits as plain content. */
export async function getAdminStore(): Promise<Record<string, any>> {
  return getStoreValues([...PUBLIC_STORE_KEYS, ...ADMIN_STORE_KEYS]);
}

export async function getCatalog() {
  const v = await getStoreValues([
    "lovespy_products",
    "lovespy_boxes",
    "lovespy_addons",
    "lovespy_coupons",
    "lovespy_hamper_components",
  ]);
  return {
    products: (v.lovespy_products || []) as ProductType[],
    boxes: (v.lovespy_boxes || []) as HamperBox[],
    addons: (v.lovespy_addons || []) as AddonItem[],
    coupons: (v.lovespy_coupons || []) as CouponItem[],
    hamperComponents: (v.lovespy_hamper_components || {}) as Record<string, Array<{ id: string; qty: number }>>,
  };
}
