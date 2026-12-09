import { handle, ok, fail, getClientIp } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { getAdminSession, getCustomerSession } from "@/lib/server/session";
import { getOrderById, orderView, trackingView } from "@/lib/server/orders";
import { safeEqual } from "@/lib/server/otp";

export const dynamic = "force-dynamic";

/**
 * Look up one order by id or order number.
 * Full details only for the person who placed it (session or ?t= access token) or an admin;
 * anyone else with the order number sees tracking status without address or phone.
 */
export const GET = handle(async (request: Request, ctx: { params: Promise<{ id: string }> }) => {
  enforceRateLimit(`order-lookup:${getClientIp(request)}`, 60, 10 * 60 * 1000);
  const { id } = await ctx.params;
  const order = await getOrderById(decodeURIComponent(id));
  if (!order || order.paymentStatus !== "paid") return fail("No order found with that ID or order number.", 404);

  const token = new URL(request.url).searchParams.get("t") || "";
  const session = await getCustomerSession();
  const admin = await getAdminSession();
  const isOwner =
    (token && safeEqual(token, order.accessToken)) || (session && session.v !== false && order.userId && session.uid === order.userId) || !!admin;

  return ok({ order: isOwner ? orderView(order) : trackingView(order), full: !!isOwner });
});
