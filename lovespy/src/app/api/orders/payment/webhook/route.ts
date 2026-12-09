import crypto from "crypto";
import OrderModel from "@/models/Order";
import { dbConnect } from "@/lib/dbServer";
import { handle, ok, fail } from "@/lib/server/http";
import { getRazorpayConfig } from "@/lib/server/env";
import { markOrderPaid } from "@/lib/server/orders";
import { safeEqual } from "@/lib/server/otp";

/**
 * Razorpay webhook (set it up in the Razorpay dashboard for payment.captured,
 * order.paid and payment.failed). Confirms orders even if the customer closes
 * the browser before returning to the site.
 */
export const POST = handle(async (request: Request) => {
  const { webhookSecret } = getRazorpayConfig();
  if (!webhookSecret) return fail("Webhook not configured.", 503);

  const rawBody = await request.text();
  if (rawBody.length > 1_000_000) return fail("Payload too large.", 413);
  const signature = request.headers.get("x-razorpay-signature") || "";
  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  if (!signature || !safeEqual(expected, signature)) return fail("Invalid signature.", 400);

  const payload = JSON.parse(rawBody);
  const payment = payload?.payload?.payment?.entity;
  const orderId: string | undefined = payment?.order_id || payload?.payload?.order?.entity?.id;
  if (!orderId) return ok({ ignored: true });

  await dbConnect();
  const order = await OrderModel.findOne({ razorpayOrderId: orderId }).lean<any>();
  if (!order) return ok({ ignored: true });

  if (payload.event === "payment.captured" || payload.event === "order.paid") {
    if (payment?.amount && payment.amount !== order.total * 100) {
      console.error(`[webhook] Amount mismatch for ${order.orderNumber}: paid ${payment.amount}, expected ${order.total * 100}`);
      await OrderModel.updateOne({ _id: order._id }, { $set: { paymentIssue: "amount_mismatch" } });
      return ok({ flagged: true });
    }
    await markOrderPaid(orderId, payment?.id || "");
  } else if (payload.event === "payment.failed" && order.paymentStatus === "pending") {
    await OrderModel.updateOne({ _id: order._id }, { $set: { lastPaymentError: payment?.error_description || "Payment failed" } });
  }
  return ok({});
});
