import "server-only";
import mongoose from "mongoose";
import dns from "dns";
import SettingsModel from "@/models/Settings";
import { defaultStoreSettings, StoreSettings } from "./db";
import { HttpError } from "./server/http";

const MONGODB_URI = process.env.MONGODB_URI || "";

type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
const cached: Cache = (global as any).__lsMongoose || { conn: null, promise: null };
(global as any).__lsMongoose = cached;

export const isDbConfigured = () =>
  !!MONGODB_URI && !MONGODB_URI.includes("<db_password>") && !MONGODB_URI.includes("username:password");

/**
 * Connect to MongoDB. Throws a 503 if the database is not configured or unreachable,
 * so nothing silently "pretends" to save data.
 */
export async function dbConnect(): Promise<typeof mongoose> {
  if (cached.conn) return cached.conn;
  if (!isDbConfigured()) {
    throw new HttpError(503, "The store database is not configured yet (MONGODB_URI).");
  }
  const connect = () =>
    mongoose.connect(MONGODB_URI, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000,
    });
  if (!cached.promise) cached.promise = connect();
  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    const msg = (e as Error).message || "";
    // Some internet providers' DNS can't answer the lookup that "mongodb+srv://"
    // links need (querySrv ECONNREFUSED / ETIMEOUT). Retry once using public DNS.
    if (/querySrv|ENOTFOUND|ESERVFAIL|ETIMEOUT|ECONNREFUSED/.test(msg) && MONGODB_URI.startsWith("mongodb+srv://") && !(global as any).__lsDnsSwitched) {
      (global as any).__lsDnsSwitched = true;
      console.warn("[db] DNS lookup for MongoDB failed — retrying with Google/Cloudflare DNS.");
      dns.setServers(["8.8.8.8", "1.1.1.1", "8.8.4.4", ...dns.getServers()]);
      try {
        cached.promise = connect();
        cached.conn = await cached.promise;
        return cached.conn;
      } catch (e2) {
        cached.promise = null;
        console.error("[db] MongoDB connection failed:", (e2 as Error).message);
        throw new HttpError(503, "The store database is temporarily unavailable.");
      }
    }
    console.error("[db] MongoDB connection failed:", msg);
    throw new HttpError(503, "The store database is temporarily unavailable.");
  }
  return cached.conn;
}

/** Fields of the store settings that are passwords / tokens and must never reach a browser. */
export const SECRET_SETTING_FIELDS = ["shiprocketPassword", "shiprocketToken", "twilioAuthToken", "smtpPass"] as const;
export const SECRET_MASK = "••••••••";

export async function getStoreSettings(): Promise<StoreSettings> {
  await dbConnect();
  let settings = await SettingsModel.findOne().lean<any>();
  if (!settings) settings = (await SettingsModel.create(defaultStoreSettings)).toObject();
  const { _id, __v, createdAt, updatedAt, ...rest } = settings;
  return { ...defaultStoreSettings, ...rest };
}

/** Settings anyone may see (needed for showing delivery charges). */
export async function getPublicStoreSettings() {
  const s = await getStoreSettings().catch(() => defaultStoreSettings);
  return {
    deliveryCharge: s.deliveryCharge,
    freeShippingThreshold: s.freeShippingThreshold,
    freeShippingEnabled: s.freeShippingEnabled,
  };
}

/** Settings for the admin panel: secrets are replaced with a mask. */
export async function getMaskedStoreSettings() {
  const s: any = await getStoreSettings();
  for (const f of SECRET_SETTING_FIELDS) s[f] = s[f] ? SECRET_MASK : "";
  return s as StoreSettings;
}

const ALLOWED_SETTING_FIELDS: Record<string, "number" | "boolean" | "string"> = {
  deliveryCharge: "number",
  freeShippingThreshold: "number",
  freeShippingEnabled: "boolean",
  shiprocketEmail: "string",
  shiprocketPassword: "string",
  shiprocketToken: "string",
  twilioAccountSid: "string",
  twilioAuthToken: "string",
  twilioFromNumber: "string",
  smtpHost: "string",
  smtpPort: "number",
  smtpUser: "string",
  smtpPass: "string",
  smtpFrom: "string",
};

/** Save settings. A masked secret ("••••••••") means "keep the current value". */
export async function setStoreSettings(input: Partial<StoreSettings>): Promise<void> {
  await dbConnect();
  const update: Record<string, unknown> = {};
  for (const [field, type] of Object.entries(ALLOWED_SETTING_FIELDS)) {
    if (!(field in (input as any))) continue;
    const v = (input as any)[field];
    if (type === "number") {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) update[field] = n;
    } else if (type === "boolean") {
      update[field] = !!v;
    } else if (typeof v === "string") {
      if ((SECRET_SETTING_FIELDS as readonly string[]).includes(field) && v === SECRET_MASK) continue;
      update[field] = v.trim().slice(0, 500);
    }
  }
  await SettingsModel.findOneAndUpdate({}, { $set: update }, { upsert: true });
}
