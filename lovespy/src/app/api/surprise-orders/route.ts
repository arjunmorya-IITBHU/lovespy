import { handle, ok } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/session";
import { listAdminSurpriseOrders } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

/** Surprise page orders — admins only. They are created automatically when a paid order contains one. */
export const GET = handle(async () => {
  await requireAdmin();
  return ok({ orders: await listAdminSurpriseOrders() });
});
