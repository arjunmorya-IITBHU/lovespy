import UserModel from "@/models/User";
import { dbConnect } from "@/lib/dbServer";
import { handle, ok, fail, readJson, getClientIp, assertSameOrigin, clampStr } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { setCustomerSession } from "@/lib/server/session";
import { publicUser } from "@/lib/server/users";
import { getStoreValue } from "@/lib/server/store";
import { withSiteDefaults } from "@/lib/siteInfo";

/**
 * Quick login with name + mobile number, no code (Admin → Store Info → Customer Login).
 * The session is marked unverified: it can shop and see orders placed from this
 * device, but not the account's full order history.
 */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  enforceRateLimit(`quick-login:${getClientIp(request)}`, 20, 60 * 60 * 1000, "Too many attempts. Please try again later.");

  const info = withSiteDefaults(await getStoreValue("lovespy_site_info"));
  if (info.login.mode !== "simple") return fail("Please log in with a verification code.", 403);

  const body = await readJson(request, 2_000);
  const name = clampStr(body.name, 80);
  const phone = clampStr(body.phone, 15).replace(/\D/g, "");
  if (!name) return fail("Please enter your name.");
  if (!/^[6-9]\d{9}$/.test(phone)) return fail("Please enter a valid 10-digit Indian mobile number.");

  await dbConnect();
  let user = await UserModel.findOne({ phone });
  if (!user) {
    user = await UserModel.create({
      name,
      phone,
      authProvider: "otp",
      isVerified: false,
      isActive: true,
      rewardPoints: 0,
      role: "customer",
      lastLoginAt: new Date(),
    });
  } else {
    if (user.isActive === false) return fail("This account has been deactivated. Please contact support.", 403);
    if (!user.name) user.name = name;
    user.lastLoginAt = new Date();
    await user.save();
  }

  await setCustomerSession(String(user._id), false, name);
  // Show the name they typed in this browser, without changing the saved account name.
  return ok({ user: { ...publicUser(user), name } });
});
