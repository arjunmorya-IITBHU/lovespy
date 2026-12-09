import "server-only";
import crypto from "crypto";

export const isProduction = process.env.NODE_ENV === "production";

let devSecret: string | null = null;

/**
 * Secret used to sign login sessions. Required in production; in development a
 * random secret is generated per server start (sessions reset on restart).
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET || process.env.JWT_ACCESS_SECRET || "";
  if (secret && secret.length >= 32 && !secret.startsWith("your-")) return secret;
  if (isProduction) {
    throw new Error("JWT_SECRET is missing or shorter than 32 characters. Set it in your environment.");
  }
  if (!devSecret) {
    devSecret = crypto.randomBytes(48).toString("hex");
    console.warn("[auth] JWT_SECRET not set — using a temporary development secret.");
  }
  return devSecret;
}

const PLACEHOLDER_HINTS = ["yourKeyId", "yourRazorpayKeySecret", "LovespyKeyID", "your-", "placeholder"];

const isPlaceholder = (v: string) => !v || PLACEHOLDER_HINTS.some((h) => v.includes(h));

export function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
  const configured = !isPlaceholder(keyId) && !isPlaceholder(keySecret);
  return {
    keyId,
    keySecret,
    configured,
    /** Fake "test payments" are only ever allowed in development without real keys. */
    mockAllowed: !configured && !isProduction,
    webhookSecret: isPlaceholder(process.env.RAZORPAY_WEBHOOK_SECRET || "")
      ? ""
      : (process.env.RAZORPAY_WEBHOOK_SECRET as string),
  };
}

/** Clean a pasted value: spaces, surrounding quotes, and the \$ escapes used in .env files. */
const cleanEnv = (v: string | undefined) =>
  (v || "").trim().replace(/^["']+|["']+$/g, "").replace(/\\\$/g, "$").trim();

export function getAdminConfig() {
  const username = cleanEnv(process.env.ADMIN_USERNAME);
  const passwordHash = cleanEnv(process.env.ADMIN_PASSWORD_HASH);
  if (passwordHash && !/^\$2[aby]\$\d{2}\$.{53}$/.test(passwordHash)) {
    // Shown only in the server logs (Vercel → Logs), never to visitors.
    console.warn(`[admin] ADMIN_PASSWORD_HASH doesn't look like a bcrypt hash (length ${passwordHash.length}). Regenerate it with npm run hash-password.`);
  }
  return { username, passwordHash };
}
