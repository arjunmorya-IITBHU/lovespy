import ContactMessageModel from "@/models/ContactMessage";
import { dbConnect } from "@/lib/dbServer";
import { handle, ok, fail, readJson, getClientIp, assertSameOrigin, clampStr } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rateLimit";

const TOPICS = ["General", "Order Help", "Bulk Gifting", "Custom Request", "Feedback"];

/** Contact form. Messages appear in Admin → Messages & Subscribers. */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  enforceRateLimit(`contact:${getClientIp(request)}`, 5, 60 * 60 * 1000, "You've sent several messages recently. Please try again later.");
  const body = await readJson(request, 10_000);
  if (clampStr(body.website, 100)) return ok({ message: "Thanks! We'll get back to you soon." }); // bot trap

  const name = clampStr(body.name, 80);
  const email = clampStr(body.email, 200).toLowerCase();
  const phone = clampStr(body.phone, 15).replace(/\D/g, "");
  const message = clampStr(body.message, 3000);
  const topic = TOPICS.includes(body.topic) ? body.topic : "General";

  if (!name) return fail("Please enter your name.");
  if (!message || message.length < 5) return fail("Please write your message.");
  if (!email && !phone) return fail("Please give an email or phone number so we can reply.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail("Please enter a valid email address.");
  if (phone && phone.length !== 10) return fail("Please enter a valid 10-digit phone number.");

  await dbConnect();
  await ContactMessageModel.create({ name, email, phone, topic, message });
  return ok({ message: "Thanks! We'll get back to you soon." });
});
