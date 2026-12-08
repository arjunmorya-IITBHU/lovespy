import { Schema, model, models } from "mongoose";

// Orders keep the same shape the admin panel and pages already use
// (id, orderNumber, total, status, items, address, delivery_* ...), plus
// indexed fields for lookups. `strict: false` lets Shiprocket fields be added.
const OrderSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    orderNumber: { type: String, required: true, unique: true },
    accessToken: { type: String, required: true },
    userId: { type: String, index: true, default: "" },
    status: { type: String, default: "pending", index: true },
    paymentStatus: { type: String, default: "pending", index: true }, // pending | paid | failed
    paymentMode: { type: String, default: "razorpay" }, // razorpay | test
    razorpayOrderId: { type: String, index: true, sparse: true },
    razorpayPaymentId: { type: String },
    total: { type: Number, required: true },
    items: { type: [Schema.Types.Mixed], default: [] },
    stockApplied: { type: Boolean, default: false },
  },
  { timestamps: true, strict: false, minimize: false }
);

export default models.Order || model("Order", OrderSchema);
