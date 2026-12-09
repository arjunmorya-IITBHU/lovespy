import { handle, ok } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/session";
import { listAdminOrders } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

/** All orders — admins only. Orders are created through /api/orders/payment/initiate. */
export const GET = handle(async () => {
  await requireAdmin();
  return ok({ orders: await listAdminOrders() });
});
