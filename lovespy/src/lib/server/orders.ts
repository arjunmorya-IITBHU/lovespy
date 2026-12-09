import "server-only";
import crypto from "crypto";
import OrderModel from "@/models/Order";
import SurpriseOrderModel from "@/models/SurpriseOrder";
import UserModel from "@/models/User";
import KeyValueStoreModel from "@/models/KeyValueStore";
import { dbConnect } from "@/lib/dbServer";
import { STORE_DEFAULTS } from "@/lib/db";
import type { PricedCart } from "./pricing";
import { clampStr } from "./http";

const rand = (bytes: number) => crypto.randomBytes(bytes).toString("hex");
const ALNUM = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const code = (n: number) => Array.from(crypto.randomBytes(n), (b) => ALNUM[b % ALNUM.length]).join("");

export const newOrderNumber = (prefix = "LS") => `${prefix}-${new Date().getFullYear()}-${code(8)}`;

export interface CheckoutAddress {
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  country?: string;
  label?: string;
}

export function cleanAddress(a: any): CheckoutAddress | null {
  const addr = {
    label: clampStr(a?.label, 30) || "Home",
    name: clampStr(a?.name, 100),
    phone: clampStr(a?.phone, 15).replace(/\D/g, ""),
    line1: clampStr(a?.line1, 200),
    line2: clampStr(a?.line2, 200),
    city: clampStr(a?.city, 80),
    state: clampStr(a?.state, 80),
    pincode: clampStr(a?.pincode, 10).replace(/\D/g, ""),
    country: clampStr(a?.country, 60) || "India",
  };
  if (!addr.name || !addr.line1 || !addr.city || !addr.state) return null;
  if (addr.phone.length !== 10 || addr.pincode.length !== 6) return null;
  return addr;
}

export async function createPendingOrder(input: {
  priced: PricedCart;
  address: CheckoutAddress;
  userId: string;
  email: string;
  deliveryType: string;
  deliveryDate: string;
  deliverySlot: string;
  paymentMode: "razorpay" | "test";
}) {
  await dbConnect();
  const { priced, address } = input;
  const addressStr = [address.label, address.name, address.phone, address.line1, address.line2, address.city, address.state, address.pincode]
    .filter(Boolean)
    .join(", ");
  const doc = await OrderModel.create({
    id: `ord-${rand(8)}`,
    orderNumber: newOrderNumber(),
    accessToken: rand(24),
    userId: input.userId,
    date: new Date().toISOString().split("T")[0],
    status: "pending",
    paymentStatus: "pending",
    paymentMode: input.paymentMode,
    total: priced.total,
    subtotal: priced.subtotal,
    shipping_charge: priced.shipping,
    discount_amount: priced.discount,
    total_amount: priced.total,
    coupon_code: priced.coupon?.code || "",
    items: priced.lines.map(({ stock, ...l }) => l),
    stockNeeded: Object.fromEntries(
      Object.entries(
        priced.lines.reduce<Record<string, number>>((acc, l) => {
          for (const [k, v] of Object.entries(l.stock)) acc[k] = (acc[k] || 0) + v;
          return acc;
        }, {})
      )
    ),
    deliveryType: input.deliveryType,
    delivery_type: input.deliveryType,
    deliveryDate: input.deliveryDate,
    delivery_date: input.deliveryDate,
    delivery_slot: input.deliverySlot,
    tracking: "",
    address: addressStr,
    // Both naming styles are kept: pages use snake_case, Shiprocket helpers use camelCase.
    delivery_name: address.name,
    delivery_phone: address.phone,
    delivery_line1: address.line1,
    delivery_line2: address.line2 || "",
    delivery_city: address.city,
    delivery_state: address.state,
    delivery_pincode: address.pincode,
    deliveryName: address.name,
    deliveryPhone: address.phone,
    deliveryLine1: address.line1,
    deliveryLine2: address.line2 || "",
    deliveryCity: address.city,
    deliveryState: address.state,
    deliveryPincode: address.pincode,
    deliveryEmail: input.email,
    shiprocketStatus: "",
    shiprocketAwb: "",
    shiprocketCourier: "",
    shiprocketOrderId: "",
    shiprocketShipmentId: "",
    shiprocketDispatchDate: "",
  });
  return doc.toObject();
}

/** Deduct stock for a paid order from the catalog (once). */
async function applyStock(stockNeeded: Record<string, number>) {
  if (!stockNeeded || !Object.keys(stockNeeded).length) return;
  const doc = await KeyValueStoreModel.findOne({ key: "lovespy_products" }).lean<{ value: any[] }>();
  const products: any[] = doc ? doc.value : JSON.parse(JSON.stringify(STORE_DEFAULTS.lovespy_products));
  for (const p of products) {
    if (stockNeeded[p.id]) p.stock = Math.max(0, (Number(p.stock) || 0) - stockNeeded[p.id]);
  }
  await KeyValueStoreModel.findOneAndUpdate({ key: "lovespy_products" }, { $set: { value: products } }, { upsert: true });
}

/**
 * Mark an order as paid. Safe to call more than once (from the browser and from the
 * Razorpay webhook): only the first call applies stock and creates surprise orders.
 */
export async function markOrderPaid(razorpayOrderId: string, paymentId: string, signature = "") {
  await dbConnect();
  const order = await OrderModel.findOneAndUpdate(
    { razorpayOrderId, paymentStatus: "pending" },
    {
      $set: {
        paymentStatus: "paid",
        status: "confirmed",
        razorpayPaymentId: paymentId,
        razorpaySignature: signature,
        paidAt: new Date(),
      },
    },
    { new: true }
  ).lean<any>();

  if (!order) {
    // Already processed (or unknown) — return the current state.
    return OrderModel.findOne({ razorpayOrderId }).lean<any>();
  }

  try {
    await applyStock(order.stockNeeded);
    await OrderModel.updateOne({ _id: order._id }, { $set: { stockApplied: true } });
  } catch (e) {
    console.error("[orders] Stock update failed for", order.orderNumber, e);
  }

  for (const item of order.items || []) {
    if (item.type !== "custom-surprise-page") continue;
    const d = item.details || {};
    await SurpriseOrderModel.create({
      ...d,
      id: `sp-${rand(8)}`,
      orderNumber: newOrderNumber("SP"),
      parentOrderId: order.id,
      userId: order.userId,
      date: order.date,
      razorpayOrderId,
      razorpayPaymentId: paymentId,
      paymentStatus: "paid",
      orderStatus: "New Order",
      price: item.price,
      photos: Array.isArray(d.photos) ? d.photos : [],
      videos: Array.isArray(d.videos) ? d.videos : [],
      messages: d.messages || {},
    }).catch((e) => console.error("[orders] Surprise order create failed:", e));
  }

  if (order.userId) {
    await UserModel.updateOne(
      { _id: order.userId },
      { $inc: { totalOrders: 1, totalAmountSpent: order.total } }
    ).catch(() => {});
  }
  return { ...order };
}

const PRIVATE_ORDER_FIELDS = ["_id", "__v", "accessToken", "razorpaySignature", "stockNeeded", "stockApplied", "userId"];

/** Full order view for the customer who placed it (or the admin). */
export function orderView(o: any) {
  if (!o) return null;
  const out: any = { ...o };
  for (const f of PRIVATE_ORDER_FIELDS) delete out[f];
  return out;
}

/** Limited view for tracking by order number only: no address or phone. */
export function trackingView(o: any) {
  if (!o) return null;
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    date: o.date,
    status: o.status,
    paymentStatus: o.paymentStatus,
    deliveryType: o.deliveryType,
    deliveryDate: o.deliveryDate,
    total: o.total,
    items: (o.items || []).map((i: any) => ({ name: i.name, qty: i.qty, price: i.price, image: i.image, type: i.type })),
    tracking: o.tracking,
    address: o.delivery_city ? `${o.delivery_city}, ${o.delivery_state}` : "",
    shiprocketStatus: o.shiprocketStatus,
    shiprocketAwb: o.shiprocketAwb,
    shiprocketCourier: o.shiprocketCourier,
    shiprocketDispatchDate: o.shiprocketDispatchDate,
  };
}

export function adminOrderView(o: any) {
  const out: any = { ...o };
  for (const f of ["_id", "__v", "accessToken", "stockNeeded"]) delete out[f];
  return out;
}

export async function getOrderById(idOrNumber: string) {
  await dbConnect();
  const v = clampStr(idOrNumber, 80);
  if (!v) return null;
  return OrderModel.findOne({ $or: [{ id: v }, { orderNumber: v.toUpperCase() }, { orderNumber: v }] }).lean<any>();
}

/** Fields the admin panel / Shiprocket integration may change on an order. */
const ADMIN_EDITABLE_ORDER_FIELDS = [
  "status",
  "tracking",
  "notes",
  "adminNotes",
  "deliveryDate",
  "delivery_date",
  "delivery_slot",
  "shiprocketOrderId",
  "shiprocketShipmentId",
  "shiprocketAwb",
  "shiprocketCourier",
  "shiprocketStatus",
  "shiprocketDispatchDate",
  "shiprocketReturnOrderId",
  "shiprocketReturnShipmentId",
  "shiprocketLabelUrl",
  "shiprocketInvoiceUrl",
  "returnStatus",
];

export const ORDER_STATUSES = ["pending", "confirmed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled", "refunded"];

export function pickOrderUpdates(updates: any) {
  const out: Record<string, unknown> = {};
  if (!updates || typeof updates !== "object") return out;
  for (const f of ADMIN_EDITABLE_ORDER_FIELDS) {
    if (!(f in updates)) continue;
    const v = updates[f];
    if (f === "status" && !ORDER_STATUSES.includes(v)) continue;
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean" || v === null) {
      out[f] = typeof v === "string" ? v.slice(0, 1000) : v;
    }
  }
  return out;
}

export async function updateOrder(idOrNumber: string, updates: any) {
  await dbConnect();
  const set = pickOrderUpdates(updates);
  if (!Object.keys(set).length) return false;
  const res = await OrderModel.updateOne({ $or: [{ id: idOrNumber }, { orderNumber: idOrNumber }] }, { $set: set });
  return res.matchedCount > 0;
}

export async function listAdminOrders() {
  await dbConnect();
  // Only paid orders: abandoned or failed checkouts are not shown in the queue.
  const docs = await OrderModel.find({ paymentStatus: "paid" }).sort({ createdAt: -1 }).limit(2000).lean<any[]>();
  return docs.map(adminOrderView);
}

export async function listAdminSurpriseOrders() {
  await dbConnect();
  const docs = await SurpriseOrderModel.find({}).sort({ createdAt: -1 }).limit(2000).lean<any[]>();
  return docs.map(({ _id, __v, ...rest }) => rest);
}

const fmtDateTime = (d?: Date) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) +
      " " +
      new Date(d).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" })
    : "";

export function customerView(u: any) {
  return {
    id: String(u._id),
    name: u.name || "",
    phone: u.phone || "",
    email: u.email || "",
    registeredDate: u.createdAt ? new Date(u.createdAt).toISOString().split("T")[0] : "",
    lastLogin: fmtDateTime(u.lastLoginAt),
    totalOrders: u.totalOrders || 0,
    totalAmountSpent: u.totalAmountSpent || 0,
    status: u.isActive === false ? "Inactive" : "Active",
  };
}

export async function listAdminCustomers() {
  await dbConnect();
  const users = await UserModel.find({}).sort({ createdAt: -1 }).limit(5000).lean<any[]>();
  return users.map(customerView);
}
