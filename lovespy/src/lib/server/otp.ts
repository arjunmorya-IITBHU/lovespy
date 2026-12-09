import "server-only";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { getJwtSecret, isProduction } from "./env";
import { getStoreSettings } from "@/lib/dbServer";
import { HttpError } from "./http";

export const hashOtp = (identifier: string, code: string) =>
  crypto.createHmac("sha256", getJwtSecret()).update(`${identifier}:${code}`).digest("hex");

export const safeEqual = (a: string, b: string) => {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
};

/** Send the OTP by SMS (Twilio) or email (SMTP). In development without a provider it is printed to the server console. */
export async function deliverOtp(target: { phone?: string; email?: string }, code: string): Promise<"sms" | "email" | "console"> {
  const settings = await getStoreSettings();
  const text = `Your Lovespy verification code is ${code}. It is valid for 5 minutes. Do not share it with anyone.`;

  if (target.phone) {
    const sid = process.env.TWILIO_ACCOUNT_SID || settings.twilioAccountSid;
    const token = process.env.TWILIO_AUTH_TOKEN || settings.twilioAuthToken;
    const from = process.env.TWILIO_FROM_NUMBER || settings.twilioFromNumber;
    if (sid && token && from) {
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ From: from, To: `+91${target.phone}`, Body: text }),
      });
      if (!res.ok) {
        console.error("[otp] Twilio error:", res.status, await res.text().catch(() => ""));
        throw new HttpError(502, "We couldn't send the SMS right now. Please try again shortly.");
      }
      return "sms";
    }
  } else if (target.email) {
    const host = process.env.SMTP_HOST || settings.smtpHost;
    const user = process.env.SMTP_USER || settings.smtpUser;
    const pass = process.env.SMTP_PASS || settings.smtpPass;
    const port = Number(process.env.SMTP_PORT || settings.smtpPort || 587);
    // Gmail only sends "from" your own Gmail address, so default to the login user.
    const from = process.env.SMTP_FROM || settings.smtpFrom || user;
    if (host && user && pass) {
      const transporter = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
      await transporter.sendMail({
        from: `"Lovespy Gifting" <${from}>`,
        to: target.email,
        subject: "Your Lovespy verification code",
        text,
        html: `<div style="font-family:sans-serif;padding:20px;border:1px solid #eee;border-radius:10px;max-width:500px">
          <h2 style="color:#FF4E88;margin-top:0">Lovespy</h2><p>Your one-time verification code is:</p>
          <div style="background:#FDF2F8;border:1px dashed #FF4E88;font-size:24px;font-weight:bold;text-align:center;padding:12px;margin:15px 0;color:#FF4E88;letter-spacing:4px">${code}</div>
          <p style="font-size:11px;color:#666">This code expires in 5 minutes. Never share it with anyone.</p></div>`,
      }).catch((e) => {
        console.error("[otp] SMTP error:", e?.message);
        throw new HttpError(502, "We couldn't send the email right now. Please try again shortly.");
      });
      return "email";
    }
  }

  if (isProduction) {
    throw new HttpError(503, "Login codes can't be sent yet: the SMS/email provider is not set up.");
  }
  console.log(`\n[OTP — development only] ${target.phone || target.email}: ${code}\n`);
  return "console";
}

/** Which ways of sending login codes are set up. In development both work (codes print in the terminal). */
export async function getOtpChannels(): Promise<{ sms: boolean; email: boolean }> {
  const s: any = await getStoreSettings().catch(() => ({}));
  const sms = !!((process.env.TWILIO_ACCOUNT_SID || s.twilioAccountSid) &&
    (process.env.TWILIO_AUTH_TOKEN || s.twilioAuthToken) &&
    (process.env.TWILIO_FROM_NUMBER || s.twilioFromNumber));
  const email = !!((process.env.SMTP_HOST || s.smtpHost) &&
    (process.env.SMTP_USER || s.smtpUser) &&
    (process.env.SMTP_PASS || s.smtpPass));
  if (!isProduction) return { sms: true, email: true };
  return { sms, email };
}
