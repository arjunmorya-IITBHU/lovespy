import KeyValueStoreModel from "@/models/KeyValueStore";
import { dbConnect } from "@/lib/dbServer";
import { handle, ok, readJson, getClientIp, clampStr } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rateLimit";

/** Count hero banner views/clicks (anonymous, rate limited). */
export const POST = handle(async (request: Request) => {
  const { slideId, type } = await readJson(request, 500);
  const id = clampStr(slideId, 80);
  if (!id || (type !== "view" && type !== "click")) return ok({});
  if (!rateLimit(`track:${getClientIp(request)}:${id}:${type}`, 3, 60 * 60 * 1000)) return ok({});

  await dbConnect();
  const field = type === "view" ? "views" : "clicks";
  // Atomic increment inside the stored slides array.
  await KeyValueStoreModel.updateOne(
    { key: "lovespy_hero_slides", "value.id": id },
    { $inc: { [`value.$.${field}`]: 1 } }
  ).catch(() => {});
  return ok({});
});
