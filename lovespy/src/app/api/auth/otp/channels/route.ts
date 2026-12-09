import { handle, ok } from "@/lib/server/http";
import { getOtpChannels } from "@/lib/server/otp";

export const dynamic = "force-dynamic";

/** Tells the login popup whether codes can be sent by SMS, email, or both. */
export const GET = handle(async () => ok({ channels: await getOtpChannels() }));
