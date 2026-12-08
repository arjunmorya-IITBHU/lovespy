import mongoose from "mongoose";
import ContactMessageModel from "@/models/ContactMessage";
import SubscriberModel from "@/models/Subscriber";
import { dbConnect } from "@/lib/dbServer";
import { handle, ok, fail, readJson, assertSameOrigin, clampStr } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** Contact messages and newsletter subscribers — admins only. */
export const GET = handle(async () => {
  await requireAdmin();
  await dbConnect();
  const [messages, subscribers] = await Promise.all([
    ContactMessageModel.find({}).sort({ createdAt: -1 }).limit(1000).lean<any[]>(),
    SubscriberModel.find({}).sort({ createdAt: -1 }).limit(10000).lean<any[]>(),
  ]);
  return ok({
    messages: messages.map(({ _id, __v, ...m }) => ({ id: String(_id), ...m })),
    subscribers: subscribers.map((s) => ({ id: String(s._id), email: s.email, createdAt: s.createdAt })),
  });
});

/** Body: { action: "read" | "unread" | "delete" | "deleteSubscriber", id } */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  await requireAdmin();
  const { action, id: rawId } = await readJson(request, 1_000);
  const id = clampStr(rawId, 40);
  if (!mongoose.Types.ObjectId.isValid(id)) return fail("Invalid id.");
  await dbConnect();
  if (action === "read" || action === "unread") {
    await ContactMessageModel.updateOne({ _id: id }, { $set: { isRead: action === "read" } });
  } else if (action === "delete") {
    await ContactMessageModel.deleteOne({ _id: id });
  } else if (action === "deleteSubscriber") {
    await SubscriberModel.deleteOne({ _id: id });
  } else {
    return fail("Unknown action.");
  }
  return ok({});
});
