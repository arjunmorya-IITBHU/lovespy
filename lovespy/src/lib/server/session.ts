import "server-only";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { getJwtSecret, isProduction } from "./env";
import { HttpError } from "./http";

export const CUSTOMER_COOKIE = "lovespy_session";
export const ADMIN_COOKIE = "lovespy_admin";

const CUSTOMER_MAX_AGE = 30 * 24 * 60 * 60; // 30 days
const ADMIN_MAX_AGE = 8 * 60 * 60; // 8 hours

export interface CustomerSession {
  kind: "customer";
  uid: string;
  /** true when the customer proved the number/email with a code; false for quick name + number login. */
  v?: boolean;
  /** Name typed at quick login (shown in this browser only). */
  n?: string;
}

export interface AdminSession {
  kind: "admin";
  username: string;
}

const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: isProduction,
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

function sign(payload: object, maxAge: number) {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: maxAge, algorithm: "HS256" });
}

function verify<T>(token: string | undefined, kind: string): T | null {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] }) as any;
    return decoded && decoded.kind === kind ? (decoded as T) : null;
  } catch {
    return null;
  }
}

export async function setCustomerSession(uid: string, verified = true, name = "") {
  const store = await cookies();
  const payload = verified ? { kind: "customer", uid, v: true } : { kind: "customer", uid, v: false, n: name.slice(0, 80) };
  store.set(CUSTOMER_COOKIE, sign(payload, CUSTOMER_MAX_AGE), cookieOptions(CUSTOMER_MAX_AGE));
}

export async function setAdminSession(username: string) {
  const store = await cookies();
  store.set(ADMIN_COOKIE, sign({ kind: "admin", username }, ADMIN_MAX_AGE), {
    ...cookieOptions(ADMIN_MAX_AGE),
    sameSite: "strict",
  });
}

export async function clearCustomerSession() {
  (await cookies()).delete(CUSTOMER_COOKIE);
}

export async function clearAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

export async function getCustomerSession(): Promise<CustomerSession | null> {
  return verify<CustomerSession>((await cookies()).get(CUSTOMER_COOKIE)?.value, "customer");
}

export async function getAdminSession(): Promise<AdminSession | null> {
  return verify<AdminSession>((await cookies()).get(ADMIN_COOKIE)?.value, "admin");
}

export async function requireAdmin(): Promise<AdminSession> {
  const s = await getAdminSession();
  if (!s) throw new HttpError(401, "Admin login required.");
  return s;
}

export async function requireCustomer(): Promise<CustomerSession> {
  const s = await getCustomerSession();
  if (!s) throw new HttpError(401, "Please log in to continue.");
  return s;
}
