import { getPublicStoreSettings, getMaskedStoreSettings, setStoreSettings } from "@/lib/dbServer";
import { handle, ok, readJson, assertSameOrigin } from "@/lib/server/http";
import { getAdminSession, requireAdmin } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** Shipping settings for everyone; admins also get integration settings (passwords masked). */
export const GET = handle(async () => {
  const admin = await getAdminSession();
  const settings = admin ? await getMaskedStoreSettings() : await getPublicStoreSettings();
  return ok({ settings });
});

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  await requireAdmin();
  await setStoreSettings(await readJson(request, 20_000));
  return ok({ message: "Settings updated successfully.", settings: await getMaskedStoreSettings() });
});
