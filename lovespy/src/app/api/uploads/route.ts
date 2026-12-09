import crypto from "crypto";
import mongoose from "mongoose";
import { dbConnect } from "@/lib/dbServer";
import { handle, ok, fail, getClientIp, assertSameOrigin } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { getAdminSession } from "@/lib/server/session";

// Hosting platforms like Vercel cap request bodies at ~4.5MB.
const MAX_BYTES = 4 * 1024 * 1024;

/** Detect the real file type from its first bytes (the browser-provided type is not trusted). */
function sniff(buf: Buffer): string | null {
  const hex = buf.subarray(0, 12).toString("hex");
  const ascii = buf.subarray(0, 12).toString("latin1");
  if (hex.startsWith("ffd8ff")) return "image/jpeg";
  if (hex.startsWith("89504e470d0a1a0a")) return "image/png";
  if (ascii.startsWith("GIF87a") || ascii.startsWith("GIF89a")) return "image/gif";
  if (ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP") return "image/webp";
  if (ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WAVE") return "audio/wav";
  if (ascii.startsWith("ID3") || hex.startsWith("fffb") || hex.startsWith("fff3") || hex.startsWith("fff2")) return "audio/mpeg";
  if (ascii.startsWith("OggS")) return "audio/ogg";
  if (hex.startsWith("1a45dfa3")) return "video/webm";
  if (ascii.slice(4, 8) === "ftyp") {
    const brand = ascii.slice(8, 12);
    if (brand.startsWith("M4A")) return "audio/mp4";
    if (brand === "qt  ") return "video/quicktime";
    return "video/mp4";
  }
  return null;
}

/** Upload a photo, voice note or short video. Returns a URL like /api/uploads/<id>. */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const admin = await getAdminSession();
  if (!admin) enforceRateLimit(`upload:${getClientIp(request)}`, 40, 60 * 60 * 1000, "Too many uploads. Please try again later.");

  const len = Number(request.headers.get("content-length") || 0);
  if (len > MAX_BYTES + 100_000) return fail("File is too large. Maximum size is 4 MB.", 413);

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") return fail("No file received.");
  if (file.size > MAX_BYTES) return fail("File is too large. Maximum size is 4 MB.", 413);

  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniff(buf);
  if (!type) return fail("Only photos (JPG, PNG, WEBP, GIF), audio (MP3, WAV, M4A, OGG) or videos (MP4, MOV, WEBM) are allowed.", 415);

  const conn = await dbConnect();
  const bucket = new mongoose.mongo.GridFSBucket(conn.connection.db!, { bucketName: "uploads" });
  const id = crypto.randomBytes(16).toString("hex");
  await new Promise<void>((resolve, reject) => {
    const stream = bucket.openUploadStream(id, {
      metadata: { contentType: type, originalName: String(file.name || "").slice(0, 120), byAdmin: !!admin },
    });
    stream.on("finish", () => resolve());
    stream.on("error", reject);
    stream.end(buf);
  });

  return ok({ url: `/api/uploads/${id}`, type });
});
