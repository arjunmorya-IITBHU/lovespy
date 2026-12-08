import crypto from "crypto";
import OrderModel from "@/models/Order";
import { handle, ok, fail, readJson, getClientIp, assertSameOrigin, clampStr } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { priceCart } from "@/lib/server/pricing";
import { cleanAddress, createPendingOrder } from "@/lib/server/orders";
import { getRazorpayConfig } from "@/lib/server/env";
import { getCurrentUser } from "@/lib/server/users";

const DELIVERY_TYPES = ["standard", "express", "midnight"];

/**
 * Start checkout: the server re-prices the cart from the database, saves a pending
 * order, and creates the Razorpay order for exactly that amount.
 */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  enforceRateLimit(`checkout:${getClientIp(request)}`, 20, 10 * 60 * 1000);

  const body = await readJson(request, 300_000);
  const address = cleanAddress(body.address);
  if (!address) return fail("Please add a complete delivery address (10-digit phone and 6-digit pincode).");

  const deliveryType = DELIVERY_TYPES.includes(body.deliveryType) ? body.deliveryType : "standard";
  const deliveryDate = /^\d{4}-\d{2}-\d{2}$/.test(body.deliveryDate || "") ? body.deliveryDate : new Date().toISOString().split("T")[0];
  // Allow one day of slack for customers in different time zones.
  const earliest = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  if (deliveryDate < earliest) return fail("Please choose a delivery date from today onwards.");

  const priced = await priceCart(body.cart, { couponCode: body.couponCode, deliveryType });
  if (body.couponCode && !priced.coupon) {
    return fail("This coupon code is invalid or your order doesn't meet its minimum amount.");
  }

  const rz = getRazorpayConfig();
  if (!rz.configured && !rz.mockAllowed) {
    return fail("Online payments are not set up yet. Please try again later.", 503);
  }

  const user = await getCurrentUser().catch(() => null);
  const email = clampStr(body.email, 200).toLowerCase() || user?.email || "";

  const order = await createPendingOrder({
    priced,
    address,
    userId: user ? String(user._id) : "",
    email,
    deliveryType,
    deliveryDate,
    deliverySlot: clampStr(body.deliverySlot, 80) || "Standard Delivery Slot",
    paymentMode: rz.configured ? "razorpay" : "test",
  });

  let razorpayOrderId: string;
  if (rz.configured) {
    let res: Response | null = null;
    try {
      res = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${Buffer.from(`${rz.keyId}:${rz.keySecret}`).toString("base64")}`,
        },
        body: JSON.stringify({
          amount: priced.total * 100,
          currency: "INR",
          receipt: order.orderNumber,
          notes: { lovespy_order_id: order.id },
        }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (e) {
      console.error("[razorpay] Could not reach Razorpay:", (e as Error).message);
    }
    if (!res || !res.ok) {
      if (res) console.error("[razorpay] Order create failed:", res.status, await res.text().catch(() => ""));
      await OrderModel.updateOne({ id: order.id }, { $set: { paymentStatus: "failed", status: "cancelled" } });
      return fail("We couldn't start the payment. Please try again in a minute.", 502);
    }
    razorpayOrderId = (await res.json()).id;
  } else {
    // Development only (no Razorpay keys): a test payment the checkout page can simulate.
    razorpayOrderId = `order_test_${crypto.randomBytes(8).toString("hex")}`;
  }

  await OrderModel.updateOne({ id: order.id }, { $set: { razorpayOrderId } });

  return ok({
    order_id: razorpayOrderId,
    amount: priced.total * 100,
    currency: "INR",
    key_id: rz.configured ? rz.keyId : "",
    is_mock: !rz.configured,
    lovespy_order_id: order.id,
    order_number: order.orderNumber,
    breakdown: {
      subtotal: priced.subtotal,
      shipping: priced.shipping,
      discount: priced.discount,
      total: priced.total,
    },
  });
});
