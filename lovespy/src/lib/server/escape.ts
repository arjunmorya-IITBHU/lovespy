import "server-only";

const MAP: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => MAP[c]);

/** Copy of an object with every string HTML-escaped (for printing labels/invoices safely). */
export function escapeHtmlDeep<T>(v: T): T {
  if (typeof v === "string") return escapeHtml(v) as any;
  if (Array.isArray(v)) return v.map(escapeHtmlDeep) as any;
  if (v && typeof v === "object" && !(v instanceof Date)) {
    const out: any = {};
    for (const [k, val] of Object.entries(v)) out[k] = escapeHtmlDeep(val);
    return out;
  }
  return v;
}
