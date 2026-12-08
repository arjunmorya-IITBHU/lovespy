import SubscriberModel from "@/models/Subscriber";
import { dbConnect } from "@/lib/dbServer";
import { handle, ok, fail, readJson, getClientIp, assertSameOrigin, clampStr } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rateLimit";

/** Newsletter sign-up from the footer. */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  enforceRateLimit(`subscribe:${getClientIp(request)}`, 10, 60 * 60 * 1000);
  const { email: raw } = await readJson(request, 1_000);
  const email = clampStr(raw, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail("Please enter a valid email address.");
  await dbConnect();
  await SubscriberModel.updateOne({ email }, { $setOnInsert: { email } }, { upsert: true });
  return ok({ message: "You're subscribed! 💖" });
});
