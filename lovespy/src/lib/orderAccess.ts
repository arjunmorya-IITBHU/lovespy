// Remembers private order links on this device so customers can reopen their
// order confirmation and tracking pages.
const KEY = "lovespy_order_tokens";

export type OrderToken = { id: string; t: string };

export function getOrderTokens(): OrderToken[] {
  if (typeof window === "undefined") return [];
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list.filter((x) => x && x.id && x.t).slice(0, 50) : [];
  } catch {
    return [];
  }
}

export function rememberOrder(id: string, t: string) {
  if (typeof window === "undefined" || !id || !t) return;
  const list = [{ id, t }, ...getOrderTokens().filter((x) => x.id !== id)].slice(0, 50);
  localStorage.setItem(KEY, JSON.stringify(list));
}

export function tokenFor(id: string): string {
  return getOrderTokens().find((x) => x.id === id)?.t || "";
}

/** Fetch one order. Full details if this device/account placed it, otherwise tracking status only. */
export async function fetchOrder(idOrNumber: string, token?: string) {
  const t = token || tokenFor(idOrNumber);
  const res = await fetch(`/api/orders/${encodeURIComponent(idOrNumber)}${t ? `?t=${encodeURIComponent(t)}` : ""}`, {
    credentials: "same-origin",
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  return res.ok && data.success ? (data.order as any) : null;
}

/** Orders for the logged-in customer plus any placed from this device. */
export async function fetchMyOrders(): Promise<any[]> {
  const res = await fetch("/api/orders/mine", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ tokens: getOrderTokens() }),
  });
  const data = await res.json().catch(() => ({}));
  return res.ok && data.success ? data.orders || [] : [];
}
