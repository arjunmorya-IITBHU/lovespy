import mongoose from "mongoose";
import { dbConnect } from "@/lib/dbServer";

/** Serve an uploaded file. File ids are long random strings that can't be guessed. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[a-f0-9]{32}$/.test(id)) return new Response("Not found", { status: 404 });
  try {
    const conn = await dbConnect();
    const bucket = new mongoose.mongo.GridFSBucket(conn.connection.db!, { bucketName: "uploads" });
    const files = await bucket.find({ filename: id }).limit(1).toArray();
    if (!files.length) return new Response("Not found", { status: 404 });
    const chunks: Buffer[] = [];
    for await (const chunk of bucket.openDownloadStreamByName(id)) chunks.push(chunk as Buffer);
    const body = Buffer.concat(chunks);
    return new Response(body, {
      headers: {
        "Content-Type": (files[0].metadata as any)?.contentType || "application/octet-stream",
        "Content-Length": String(body.length),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'",
        "Content-Disposition": "inline",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
