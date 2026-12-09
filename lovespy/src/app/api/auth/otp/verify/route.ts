import { dbConnect } from "@/lib/dbServer";
import OtpModel from "@/models/Otp";
import UserModel from "@/models/User";
import { handle, ok, fail, readJson, getClientIp, assertSameOrigin, clampStr } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { hashOtp, safeEqual } from "@/lib/server/otp";
import { setCustomerSession } from "@/lib/server/session";
import { publicUser } from "@/lib/server/users";

const MAX_ATTEMPTS = 5;

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  enforceRateLimit(`otp-verify-ip:${getClientIp(request)}`, 30, 15 * 60 * 1000);

  const body = await readJson(request, 2_000);
  const phone = clampStr(body.phone, 15).replace(/\D/g, "");
  const email = clampStr(body.email, 200).toLowerCase();
  const otp = clampStr(body.otp, 10).replace(/\D/g, "");
  const name = clampStr(body.name, 80);
  const identifier = phone || email;

  if (!identifier || otp.length !== 6) return fail("Please enter the 6-digit code.");

  await dbConnect();
  const record = await OtpModel.findOne({ identifier });
  if (!record || record.expiresAt.getTime() < Date.now()) {
    if (record) await OtpModel.deleteOne({ _id: record._id });
    return fail("This code has expired. Please request a new one.", 401);
  }

  record.attempts += 1;
  if (record.attempts > MAX_ATTEMPTS) {
    await OtpModel.deleteOne({ _id: record._id });
    return fail("Too many wrong attempts. Please request a new code.", 401);
  }
  await record.save();

  if (!safeEqual(record.code, hashOtp(identifier, otp))) {
    const left = MAX_ATTEMPTS - record.attempts;
    return fail(left > 0 ? `Incorrect code. ${left} attempt(s) left.` : "Incorrect code. Please request a new one.", 401);
  }
  await OtpModel.deleteOne({ _id: record._id });

  const query = phone ? { phone } : { email };
  let user = await UserModel.findOne(query);
  if (!user) {
    user = await UserModel.create({
      name,
      ...query,
      authProvider: phone ? "otp" : "email",
      isVerified: true,
      isActive: true,
      rewardPoints: 0,
      role: "customer",
      lastLoginAt: new Date(),
    });
  } else {
    if (user.isActive === false) return fail("This account has been deactivated. Please contact support.", 403);
    if (!user.name && name) user.name = name;
    user.isVerified = true;
    user.lastLoginAt = new Date();
    await user.save();
  }

  await setCustomerSession(String(user._id), true);
  return ok({ message: "Logged in successfully.", user: publicUser(user) });
});
