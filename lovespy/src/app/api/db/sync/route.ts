import { handle, ok, fail, readJson, assertSameOrigin } from "@/lib/server/http";
import { getAdminSession, requireAdmin } from "@/lib/server/session";
import { getPublicStore, getAdminStore, setStoreValue, getStoreValue } from "@/lib/server/store";
import { listAdminOrders, listAdminSurpriseOrders, listAdminCustomers } from "@/lib/server/orders";
import { isWritableKey } from "@/lib/storeKeys";
import { withSiteDefaults, safeUrl } from "@/lib/siteInfo";

/** Keep store info to plain, length-limited text and safe links. */
function cleanSiteInfo(v: any) {
  const info: any = withSiteDefaults(v);
  for (const section of Object.keys(info)) {
    for (const [k, val] of Object.entries(info[section])) {
      if (typeof val === "boolean" || typeof val === "number") continue;
      info[section][k] = typeof val === "string" ? val.slice(0, section === "policies" ? 20000 : 1000) : "";
    }
  }
  for (const k of Object.keys(info.social)) info.social[k] = safeUrl(info.social[k]);
  info.contact.mapUrl = safeUrl(info.contact.mapUrl);
  return info;
}

export const dynamic = "force-dynamic";

/**
 * Site data for the browser.
 * - Everyone: the public catalog and site content (no unapproved reviews, no cost prices).
 * - Admins: also coupons, orders, surprise orders and customers.
 */
export const GET = handle(async () => {
  const admin = await getAdminSession();
  if (!admin) {
    return ok({ data: await getPublicStore(), admin: false });
  }
  const [store, orders, surpriseOrders, customers] = await Promise.all([
    getAdminStore(),
    listAdminOrders(),
    listAdminSurpriseOrders(),
    listAdminCustomers(),
  ]);
  return ok({
    admin: true,
    data: {
      ...store,
      lovespy_orders: orders,
      lovespy_surprise_orders: surpriseOrders,
      lovespy_customers: customers,
    },
  });
});

const MAX_VALUE_BYTES = 4_000_000; // Mongo documents are capped at 16MB; keep plenty of headroom.

/** Save one piece of site content. Admins only. */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  await requireAdmin();
  const { key, value: rawValue, stockBaseline } = await readJson(request, MAX_VALUE_BYTES);
  let value = rawValue;
  if (typeof key !== "string" || !isWritableKey(key)) return fail("This data can't be saved here.");
  if (value === undefined || value === null || typeof value !== "object") return fail("Invalid value.");
  if (key === "lovespy_products" && Array.isArray(value) && stockBaseline && typeof stockBaseline === "object") {
    // Merge stock: keep sales that happened while the admin was editing,
    // and apply only the change the admin made (new = current + (admin value - what admin saw)).
    const current = await getStoreValue<any[]>("lovespy_products");
    const currentStock = new Map((current || []).map((p: any) => [String(p.id), Number(p.stock) || 0]));
    value = value.map((p: any) => {
      const id = String(p.id);
      const base = Number(stockBaseline[id]);
      if (!currentStock.has(id) || !Number.isFinite(base)) return p;
      const delta = (Number(p.stock) || 0) - base;
      return { ...p, stock: Math.max(0, (currentStock.get(id) as number) + delta) };
    });
  }
  await setStoreValue(key, key === "lovespy_site_info" ? cleanSiteInfo(value) : value);
  return ok({ message: "Saved." });
});
