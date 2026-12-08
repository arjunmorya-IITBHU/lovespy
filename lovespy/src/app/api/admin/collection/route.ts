import OrderModel from "@/models/Order";
import SurpriseOrderModel from "@/models/SurpriseOrder";
import UserModel from "@/models/User";
import { dbConnect } from "@/lib/dbServer";
import { handle, ok, fail, readJson, assertSameOrigin, clampStr } from "@/lib/server/http";
import { requireAdmin } from "@/lib/server/session";
import { pickOrderUpdates } from "@/lib/server/orders";
import { isCollectionKey } from "@/lib/storeKeys";
import mongoose from "mongoose";

const SURPRISE_STATUSES = ["New Order", "In Progress", "Completed", "Delivered"];

/**
 * Apply admin changes to orders, surprise orders or customers.
 * Body: { key, updates: [{ id, ...changedFields }], deletes: [id] }
 * Only whitelisted fields can be changed; prices, items and payment data are read-only.
 */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  await requireAdmin();
  const body = await readJson(request, 500_000);
  const key = body.key;
  if (typeof key !== "string" || !isCollectionKey(key)) return fail("Unknown collection.");
  const updates: any[] = Array.isArray(body.updates) ? body.updates.slice(0, 500) : [];
  const deletes: string[] = Array.isArray(body.deletes) ? body.deletes.slice(0, 500).map((d: unknown) => clampStr(d, 80)).filter(Boolean) : [];

  await dbConnect();
  let changed = 0;

  if (key === "lovespy_orders") {
    for (const u of updates) {
      const set = pickOrderUpdates(u);
      if (!u?.id || !Object.keys(set).length) continue;
      const r = await OrderModel.updateOne({ id: clampStr(u.id, 80) }, { $set: set });
      changed += r.modifiedCount;
    }
    if (deletes.length) changed += (await OrderModel.deleteMany({ id: { $in: deletes } })).deletedCount;
  }

  if (key === "lovespy_surprise_orders") {
    for (const u of updates) {
      if (!u?.id) continue;
      const set: Record<string, unknown> = {};
      if (SURPRISE_STATUSES.includes(u.orderStatus)) set.orderStatus = u.orderStatus;
      if (typeof u.adminNotes === "string") set.adminNotes = u.adminNotes.slice(0, 2000);
      if (typeof u.deliveredUrl === "string") set.deliveredUrl = u.deliveredUrl.slice(0, 500);
      if (!Object.keys(set).length) continue;
      const r = await SurpriseOrderModel.updateOne({ id: clampStr(u.id, 80) }, { $set: set });
      changed += r.modifiedCount;
    }
    if (deletes.length) changed += (await SurpriseOrderModel.deleteMany({ id: { $in: deletes } })).deletedCount;
  }

  if (key === "lovespy_customers") {
    const validId = (id: string) => mongoose.Types.ObjectId.isValid(id);
    for (const u of updates) {
      const id = clampStr(u?.id, 40);
      if (!validId(id)) continue;
      const set: Record<string, unknown> = {};
      if (typeof u.name === "string") set.name = clampStr(u.name, 80);
      if (u.status === "Active" || u.status === "Inactive") set.isActive = u.status === "Active";
      if (!Object.keys(set).length) continue;
      const r = await UserModel.updateOne({ _id: id }, { $set: set });
      changed += r.modifiedCount;
    }
    const ids = deletes.filter(validId);
    if (ids.length) changed += (await UserModel.deleteMany({ _id: { $in: ids } })).deletedCount;
  }

  return ok({ changed });
});
