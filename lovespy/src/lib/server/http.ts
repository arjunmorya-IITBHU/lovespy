import "server-only";
import { NextResponse } from "next/server";

export const ok = (data: Record<string, unknown> = {}, init?: ResponseInit) =>
  NextResponse.json({ success: true, ...data }, init);

export const fail = (error: string, status = 400, extra: Record<string, unknown> = {}) =>
  NextResponse.json({ success: false, error, ...extra }, { status });

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Client IP (works behind Vercel / most proxies). */
export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

/** Parse a JSON body, rejecting anything larger than `maxBytes`. */
export async function readJson<T = any>(req: Request, maxBytes = 200_000): Promise<T> {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > maxBytes) throw new HttpError(413, "Request is too large.");
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, "Request is too large.");
  try {
    return JSON.parse(text || "{}");
  } catch {
    throw new HttpError(400, "Invalid JSON body.");
  }
}

/** Wrap a route handler so thrown errors become clean JSON responses (no stack traces leak). */
export function handle<A extends any[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err: any) {
      if (err instanceof HttpError) return fail(err.message, err.status);
      console.error("[api] Unhandled error:", err);
      return fail("Something went wrong. Please try again.", 500);
    }
  };
}

/** Same-origin check for state-changing requests made with cookies (CSRF defence). */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser clients / same-origin navigations
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try {
    if (new URL(origin).host !== host) throw new HttpError(403, "Cross-site request blocked.");
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(403, "Cross-site request blocked.");
  }
}

export const clampStr = (v: unknown, max = 500): string =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
