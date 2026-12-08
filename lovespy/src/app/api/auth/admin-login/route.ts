import bcrypt from "bcryptjs";
import { handle, ok, fail, readJson, getClientIp, assertSameOrigin, clampStr } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { getAdminConfig } from "@/lib/server/env";
import { setAdminSession, clearAdminSession } from "@/lib/server/session";
import { safeEqual } from "@/lib/server/otp";

// A real bcrypt hash used when no admin is configured, so response timing
// doesn't reveal whether the username exists.
const DUMMY_HASH = "$2a$12$H.XU0i.32qsXVrQrYNIaBujYaA9EcYNmHeKxdwS/o.qK32eACMrfi";

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const ip = getClientIp(request);
  enforceRateLimit(`admin-login:${ip}`, 5, 15 * 60 * 1000, "Too many login attempts. Please wait 15 minutes.");

  const body = await readJson(request, 2_000);
  const username = clampStr(body.username, 100);
  const password = typeof body.password === "string" ? body.password.slice(0, 200) : "";
  if (!username || !password) return fail("Please enter your admin username and password.");

  const admin = getAdminConfig();
  if (!admin.username || !admin.passwordHash) {
    await bcrypt.compare(password, DUMMY_HASH);
    return fail("Admin login is not set up yet. Add ADMIN_USERNAME and ADMIN_PASSWORD_HASH to the server environment.", 503);
  }

  const userOk = safeEqual(username.toLowerCase(), admin.username.toLowerCase());
  const passOk = await bcrypt.compare(password, admin.passwordHash);
  if (!userOk || !passOk) {
    console.warn(`[admin] Failed login from ${ip}`);
    return fail("Incorrect username or password.", 401);
  }

  await setAdminSession(admin.username);
  return ok({ message: "Welcome back!", adminName: admin.username });
});

export const DELETE = handle(async (request: Request) => {
  assertSameOrigin(request);
  await clearAdminSession();
  return ok({ message: "Logged out." });
});
