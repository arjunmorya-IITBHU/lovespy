import { handle, ok, fail, readJson, getClientIp, assertSameOrigin } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { getStoreValue } from "@/lib/server/store";
import { findCoupon } from "@/lib/server/pricing";
import type { CouponItem } from "@/lib/db";

/** Check a coupon code. The final discount is always recalculated at checkout. */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  enforceRateLimit(`coupon:${getClientIp(request)}`, 20, 10 * 60 * 1000, "Too many attempts. Please try again later.");
  const { code, subtotal } = await readJson(request, 1_000);
  const coupon = findCoupon(await getStoreValue<CouponItem[]>("lovespy_coupons"), code);
  if (!coupon) return fail("Invalid coupon code.");
  const amount = Number(subtotal) || 0;
  if (amount < (coupon.minOrder || 0)) {
    return fail(`This code needs a minimum order of ₹${coupon.minOrder}.`);
  }
  return ok({ coupon: { code: coupon.code, type: coupon.type, value: coupon.value, minOrder: coupon.minOrder, desc: coupon.desc } });
});
