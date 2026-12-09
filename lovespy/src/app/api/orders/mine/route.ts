import OrderModel from "@/models/Order";
import { dbConnect } from "@/lib/dbServer";
import { handle, ok, readJson, assertSameOrigin, clampStr } from "@/lib/server/http";
import { getCustomerSession } from "@/lib/server/session";
import { orderView } from "@/lib/server/orders";

/**
 * Orders for the current visitor: everything placed while logged in, plus any
 * guest orders this browser holds a private access token for.
 * Body: { tokens: [{ id, t }] }
 */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const body = await readJson(request, 20_000);
  const tokens: Array<{ id: string; t: string }> = (Array.isArray(body.tokens) ? body.tokens : [])
    .slice(0, 50)
    .map((x: any) => ({ id: clampStr(x?.id, 80), t: clampStr(x?.t, 100) }))
    .filter((x: { id: string; t: string }) => x.id && x.t);

  const session = await getCustomerSession();
  const or: any[] = tokens.map((x) => ({ id: x.id, accessToken: x.t }));
  // Account-wide order history only for verified logins. Quick (unverified) logins
  // see only orders placed from this device, so typing someone else's number shows nothing.
  if (session && session.v !== false) or.push({ userId: session.uid });
  if (!or.length) return ok({ orders: [] });

  await dbConnect();
  const docs = await OrderModel.find({ $or: or, paymentStatus: "paid" }).sort({ createdAt: -1 }).limit(100).lean<any[]>();
  return ok({ orders: docs.map(orderView) });
});
