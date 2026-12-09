import crypto from "crypto";
import { handle, ok, fail, readJson, getClientIp, assertSameOrigin } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { getAdminSession } from "@/lib/server/session";
import { cloudinaryConfig } from "@/lib/server/cloudinary";

export const dynamic = "force-dynamic";

const FORMATS = {
  image: "jpg,jpeg,png,webp,gif,heic,heif,avif",
  video: "mp4,mov,webm,mp3,m4a,wav,ogg,aac",
};

/**
 * Gives the browser a one-time signature to upload a file straight to Cloudinary
 * (only photo/audio/video formats are allowed by the signature).
 * If Cloudinary isn't set up, returns { mode: "local" } and uploads go to /api/uploads.
 */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const cfg = cloudinaryConfig();
  if (!cfg) return ok({ mode: "local" });

  const admin = await getAdminSession();
  if (!admin) enforceRateLimit(`upload:${getClientIp(request)}`, 40, 60 * 60 * 1000, "Too many uploads. Please try again later.");

  const { kind } = await readJson(request, 500);
  if (kind !== "image" && kind !== "video") return fail("Unsupported file type.");

  const params: Record<string, string> = {
    allowed_formats: FORMATS[kind as "image" | "video"],
    folder: admin ? "lovespy/catalog" : "lovespy/customer-uploads",
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
  const signature = crypto.createHash("sha1").update(toSign + cfg.apiSecret).digest("hex");

  return ok({
    mode: "cloudinary",
    uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${kind}/upload`,
    fields: { ...params, api_key: cfg.apiKey, signature },
  });
});
