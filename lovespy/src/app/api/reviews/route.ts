import crypto from "crypto";
import { handle, ok, fail, readJson, getClientIp, assertSameOrigin, clampStr } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { getStoreValue, setStoreValue } from "@/lib/server/store";
import { getCurrentUser } from "@/lib/server/users";
import type { ProductReview, ProductType } from "@/lib/db";

/** Submit a product review. Reviews stay hidden ("pending") until an admin approves them. */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  enforceRateLimit(`review:${getClientIp(request)}`, 5, 60 * 60 * 1000, "You've submitted several reviews recently. Please try again later.");
  const body = await readJson(request, 10_000);

  const productId = clampStr(body.productId, 80);
  const comment = clampStr(body.comment, 2000);
  const rating = Math.round(Number(body.rating));
  if (!comment) return fail("Please write a comment.");
  if (!(rating >= 1 && rating <= 5)) return fail("Please choose a rating from 1 to 5.");

  const products = await getStoreValue<ProductType[]>("lovespy_products");
  if (!products.some((p) => p.id === productId)) return fail("Product not found.", 404);

  const user = await getCurrentUser().catch(() => null);
  const photos = (Array.isArray(body.photos) ? body.photos : [])
    .map((p: unknown) => clampStr(p, 500))
    .filter((p: string) => p.startsWith("/api/uploads/") || p.startsWith("https://"))
    .slice(0, 5);

  const review: ProductReview = {
    id: `rev-${crypto.randomBytes(6).toString("hex")}`,
    productId,
    userName: clampStr(user?.name, 60) || clampStr(body.userName, 60) || "Verified Customer",
    rating,
    title: clampStr(body.title, 120) || "Great Product",
    comment,
    date: new Date().toISOString().split("T")[0],
    status: "pending",
    photos,
    userImage: "",
  };

  const reviews = await getStoreValue<ProductReview[]>("lovespy_reviews");
  await setStoreValue("lovespy_reviews", [review, ...(reviews || [])].slice(0, 5000));
  return ok({ message: "Thank you! Your review will appear after approval." });
});
