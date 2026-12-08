import crypto from "crypto";
import OrderModel from "@/models/Order";
import { dbConnect } from "@/lib/dbServer";
import { handle, ok, fail, readJson, getClientIp, assertSameOrigin, clampStr } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { getRazorpayConfig } from "@/lib/server/env";
import { markOrderPaid, orderView } from "@/lib/server/orders";
import { safeEqual } from "@/lib/server/otp";

/** Confirm a payment. The Razorpay signature is always checked on the server. */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  enforceRateLimit(`verify:${getClientIp(request)}`, 30, 10 * 60 * 1000);

  const body = await readJson(request, 5_000);
  const razorpayOrderId = clampStr(body.razorpay_order_id, 100);
  const paymentId = clampStr(body.razorpay_payment_id, 100);
  const signature = clampStr(body.razorpay_signature, 200);
  if (!razorpayOrderId || !paymentId) return fail("Missing payment details.");

  await dbConnect();
  const order = await OrderModel.findOne({ razorpayOrderId }).lean<any>();
  if (!order) return fail("Order not found.", 404);

  const rz = getRazorpayConfig();
  if (order.paymentMode === "test") {
    // Test payments exist only in development without real Razorpay keys.
    if (!rz.mockAllowed) return fail("Test payments are disabled.", 403);
  } else {
    if (!rz.configured) return fail("Payments are not configured.", 503);
    const expected = crypto.createHmac("sha256", rz.keySecret).update(`${razorpayOrderId}|${paymentId}`).digest("hex");
    if (!signature || !safeEqual(expected, signature)) {
      return fail("Payment verification failed. If money was deducted, it will be refunded automatically.", 400);
    }
  }

  const paid = await markOrderPaid(razorpayOrderId, paymentId, signature);
  return ok({
    message: "Payment verified.",
    order: orderView(paid),
    access_token: order.accessToken,
  });
});
