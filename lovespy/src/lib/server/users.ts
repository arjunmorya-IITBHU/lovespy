import "server-only";
import UserModel from "@/models/User";
import { dbConnect } from "@/lib/dbServer";
import { getCustomerSession } from "./session";

export function publicUser(u: any) {
  if (!u) return null;
  return {
    id: String(u._id),
    name: u.name || "",
    phone: u.phone || "",
    email: u.email || "",
    points: u.rewardPoints || 0,
    role: "customer",
  };
}

/** The logged-in customer (or null). Deactivated accounts count as logged out. */
export async function getCurrentUser() {
  const session = await getCustomerSession();
  if (!session) return null;
  await dbConnect();
  const u = await UserModel.findById(session.uid).lean<any>().catch(() => null);
  if (!u || u.isActive === false) return null;
  return u;
}
