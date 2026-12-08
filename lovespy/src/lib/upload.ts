// Browser helper: upload a file and get back a permanent URL.
export async function uploadFile(file: File): Promise<string> {
  if (file.size > 4 * 1024 * 1024) {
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
