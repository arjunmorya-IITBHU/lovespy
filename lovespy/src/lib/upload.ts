// Browser helper: upload a file and get back a permanent URL.
// Uses Cloudinary when it's set up (CLOUDINARY_* keys), otherwise the site's own database.

const MB = 1024 * 1024;

const isVideoOrAudio = (file: File) =>
  file.type.startsWith("video/") || file.type.startsWith("audio/") || /\.(mp4|mov|webm|mp3|m4a|wav|ogg|aac)$/i.test(file.name);

/** Serve images in the best format and size for each device (smaller, faster). */
const optimise = (url: string, kind: "image" | "video") =>
  kind === "image" ? url.replace("/image/upload/", "/image/upload/f_auto,q_auto,c_limit,w_2000/") : url;

async function uploadToCloudinary(file: File, kind: "image" | "video", sign: any): Promise<string> {
  const limit = kind === "image" ? 10 * MB : 50 * MB;
  if (file.size > limit) {
    throw new Error(`"${file.name}" is larger than ${limit / MB} MB. Please choose a smaller file.`);
  }
  const form = new FormData();
  Object.entries(sign.fields as Record<string, string>).forEach(([k, v]) => form.append(k, v));
  form.append("file", file);
  const res = await fetch(sign.uploadUrl, { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) {
    const msg = data?.error?.message || "";
    throw new Error(/format/i.test(msg) ? `"${file.name}" isn't a supported photo, audio or video file.` : "Upload failed. Please try again.");
  }
  return optimise(data.secure_url, kind);
}

export async function uploadFile(file: File): Promise<string> {
  const kind = isVideoOrAudio(file) ? "video" : "image";
  const signRes = await fetch("/api/uploads/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ kind }),
  });
  const sign = await signRes.json().catch(() => ({}));
  if (!signRes.ok || !sign.success) throw new Error(sign.error || "Upload failed. Please try again.");
  if (sign.mode === "cloudinary") return uploadToCloudinary(file, kind, sign);

  // Fallback: store in the site's own database (4 MB limit).
  if (file.size > 4 * MB) {
    throw new Error(`"${file.name}" is larger than 4 MB. Please choose a smaller file.`);
  }
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/uploads", { method: "POST", body: form, credentials: "same-origin" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || "Upload failed. Please try again.");
  return data.url as string;
}

/** Upload several files; shows an alert for any that fail and returns the URLs that succeeded. */
export async function uploadFiles(files: FileList | File[]): Promise<string[]> {
  const urls: string[] = [];
  for (const f of Array.from(files)) {
    try {
      urls.push(await uploadFile(f));
    } catch (e: any) {
      alert(e?.message || "Upload failed.");
    }
  }
  return urls;
}

/**
 * Drop-in replacement for FileReader used by the admin panel: instead of turning
 * images into huge base64 strings saved in the catalog, it uploads the file and
 * hands back its URL through the same onload / onloadend callbacks.
 */
export class UploadingReader {
  result: string | null = null;
  onload: ((event: any) => void) | null = null;
  onloadend: ((event: any) => void) | null = null;
  onerror: ((event: any) => void) | null = null;

  readAsDataURL(file: File) {
    uploadFile(file)
      .then((url) => {
        this.result = url;
        const event = { target: this };
        this.onload?.(event);
        this.onloadend?.(event);
      })
      .catch((err) => {
        alert(err?.message || "Upload failed.");
        this.onerror?.({ target: this });
      });
  }
}
