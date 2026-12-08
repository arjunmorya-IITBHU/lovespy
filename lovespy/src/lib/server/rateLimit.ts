import "server-only";
import { HttpError } from "./http";

// Simple in-memory fixed-window rate limiter. Good enough for a single server or
// as a first line of defence on serverless (each instance keeps its own counts).
// OTP and login attempts are additionally limited in the database.

type Bucket = { count: number; resetAt: number };
const buckets: Map<string, Bucket> = (globalThis as any).__lsRateBuckets || new Map();
(globalThis as any).__lsRateBuckets = buckets;

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 10_000) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    }
    return true;
  }
  b.count += 1;
  return b.count <= limit;
}

export function enforceRateLimit(key: string, limit: number, windowMs: number, message = "Too many requests. Please wait a moment and try again.") {
  if (!rateLimit(key, limit, windowMs)) throw new HttpError(429, message);
}
