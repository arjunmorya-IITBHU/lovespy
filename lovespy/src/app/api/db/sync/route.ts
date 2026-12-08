import { handle, ok, fail, readJson, assertSameOrigin } from "@/lib/server/http";
import { getAdminSession, requireAdmin } from "@/lib/server/session";
import { getPublicStore, getAdminStore, setStoreValue } from "@/lib/server/store";
import { listAdminOrders, listAdminSurpriseOrders, listAdminCustomers } from "@/lib/server/orders";
import { isWritableKey } from "@/lib/storeKeys";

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
  const { key, value } = await readJson(request, MAX_VALUE_BYTES);
  if (typeof key !== "string" || !isWritableKey(key)) return fail("This data can't be saved here.");
  if (value === undefined || value === null || typeof value !== "object") return fail("Invalid value.");
  await setStoreValue(key, value);
  return ok({ message: "Saved." });
});
