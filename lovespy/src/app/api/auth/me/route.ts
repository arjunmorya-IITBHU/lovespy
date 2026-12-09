import UserModel from "@/models/User";
import { handle, ok, fail, readJson, assertSameOrigin, clampStr } from "@/lib/server/http";
import { getAdminSession, clearCustomerSession, getCustomerSession, setCustomerSession } from "@/lib/server/session";
import { getCurrentUser, publicUser } from "@/lib/server/users";
import { isDbConfigured } from "@/lib/dbServer";

export const dynamic = "force-dynamic";

/** Who is logged in: the customer (if any) and whether an admin session is active. */
export const GET = handle(async () => {
  const admin = await getAdminSession();
  const user = isDbConfigured() ? await getCurrentUser().catch(() => null) : null;
  const session = await getCustomerSession();
  const pub = publicUser(user);
  // Quick logins show the name typed in this browser.
  if (pub && session?.v === false && session.n) pub.name = session.n;
  return ok({ user: pub, isAdmin: !!admin, adminName: admin?.username || null, verified: session?.v !== false });
});

/** Update your own profile (name and email). Phone numbers are verified by OTP and can't be changed here. */
export const PATCH = handle(async (request: Request) => {
  assertSameOrigin(request);
  const user = await getCurrentUser();
  if (!user) return fail("Please log in to continue.", 401);
  const body = await readJson(request, 2_000);
  // Quick (unverified) logins can't change the saved account: the new name is kept in this browser only.
  const session = await getCustomerSession();
  if (session?.v === false) {
    const name = clampStr(body.name, 80);
    if (!name) return fail("Please enter your name.");
    await setCustomerSession(session.uid, false, name);
    return ok({ user: { ...publicUser(user), name } });
  }
  const update: Record<string, string> = {};
  if (typeof body.name === "string") {
    const name = clampStr(body.name, 80);
    if (!name) return fail("Please enter your name.");
    update.name = name;
  }
  if (typeof body.email === "string") {
    const email = clampStr(body.email, 200).toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail("Please enter a valid email address.");
    if (email && email !== user.email) {
      const taken = await UserModel.exists({ email, _id: { $ne: user._id } });
      if (taken) return fail("That email is already used by another account.");
    }
    update.email = email;
  }
  const updated = await UserModel.findByIdAndUpdate(
    user._id,
    update.email === "" ? { $set: { name: update.name ?? user.name }, $unset: { email: 1 } } : { $set: update },
    { new: true }
  ).lean();
  return ok({ user: publicUser(updated) });
});

/** Log out the customer. */
export const DELETE = handle(async (request: Request) => {
  assertSameOrigin(request);
  await clearCustomerSession();
  return ok({ message: "Logged out." });
});
