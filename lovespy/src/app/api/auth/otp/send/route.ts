import crypto from "crypto";
import { dbConnect } from "@/lib/dbServer";
import OtpModel from "@/models/Otp";
import { handle, ok, fail, readJson, getClientIp, assertSameOrigin, clampStr } from "@/lib/server/http";
import { enforceRateLimit } from "@/lib/server/rateLimit";
import { deliverOtp, hashOtp } from "@/lib/server/otp";
import { isProduction } from "@/lib/server/env";

const RESEND_WAIT_MS = 30_000;

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const ip = getClientIp(request);
  enforceRateLimit(`otp-send-ip:${ip}`, 15, 60 * 60 * 1000, "Too many code requests. Please try again later.");

  const body = await readJson(request, 2_000);
  const phone = clampStr(body.phone, 15).replace(/\D/g, "");
  const email = clampStr(body.email, 200).toLowerCase();

  if (!phone && !email) return fail("Please enter your mobile number.");
  if (phone && !/^[6-9]\d{9}$/.test(phone)) return fail("Please enter a valid 10-digit Indian mobile number.");
  if (!phone && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail("Please enter a valid email address.");

  const identifier = phone || email;
  enforceRateLimit(`otp-send-id:${identifier}`, 5, 60 * 60 * 1000, "Too many codes sent to this number. Please try again in an hour.");

  await dbConnect();
  const existing = await OtpModel.findOne({ identifier }).lean<any>();
  if (existing && Date.now() - new Date(existing.createdAt).getTime() < RESEND_WAIT_MS) {
    return fail("Please wait 30 seconds before requesting a new code.", 429);
  }

  const code = crypto.randomInt(100000, 1000000).toString();
  await OtpModel.deleteMany({ identifier });
  await OtpModel.create({
    identifier,
    code: hashOtp(identifier, code),
    attempts: 0,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000),
  });

  let via: string;
  try {
    via = await deliverOtp(phone ? { phone } : { email }, code);
  } catch (e) {
    await OtpModel.deleteMany({ identifier });
    throw e;
  }

  return ok({
    message: phone ? "We've sent a 6-digit code to your mobile number." : "We've sent a 6-digit code to your email.",
    ...(via === "console" && !isProduction ? { devHint: "Development mode: the code is printed in the server terminal." } : {}),
  });
});
